//! # Standing — recurring stablecoin billing on Stellar
//!
//! A merchant publishes a **plan**: a token, an amount and a billing period.
//! A customer **subscribes** with one signature. That signature authorizes
//! two things at once:
//!
//! 1. a SEP-41 allowance from the customer to this contract, capped at
//!    `amount × cycles`, and
//! 2. the first charge.
//!
//! After that, **anyone** may call [`Billing::charge`] once a period is due.
//! The contract pulls exactly one period's amount with `transfer_from`,
//! straight from the customer to the merchant's payout address.
//!
//! ## Guarantees enforced on-chain
//! * **Non-custodial.** Funds move customer → merchant payout in one call.
//!   This contract never holds a balance.
//! * **At most one period per period.** A charge requires `now >=
//!   next_charge_at`, and `next_charge_at` always advances by at least one
//!   period. Missed periods are skipped, never charged in bulk.
//! * **Fixed price.** A plan's amount and period are immutable. A price
//!   change means a new plan, which the customer must opt into.
//! * **Bounded exposure.** A subscription is charged at most `cycles`
//!   periods: the contract refuses a charge past that, and the token
//!   allowance (shared by the subscriber's subscriptions in that token)
//!   caps the total across them.
//! * **Cancel any time.** The subscriber (or the merchant) can cancel.
//!   A subscriber's cancel also removes what that subscription could
//!   still take from the allowance, in the same call.
//! * **Failures are recorded, not hidden.** A failed pull (low balance,
//!   expired allowance) marks the subscription `PastDue` and emits
//!   `charge_failed`. Retries are rate-limited so a third party cannot spam
//!   failures.
//!
//! ## Manual payments
//! Customers who cannot sign allowances (e.g. paying from an exchange) can
//! pay to the merchant's muxed address `(payout, subscription id)`. The
//! merchant, after seeing that transfer, calls [`Billing::credit_period`],
//! which only ever benefits the subscriber (it pushes `next_charge_at` out).

#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    Address, Env, String,
};

/// Ledgers in one day at 5 s per ledger. Used only to size storage TTLs.
const DAY_IN_LEDGERS: u32 = 17_280;
const BUMP_TO: u32 = 120 * DAY_IN_LEDGERS;
const BUMP_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;

/// Shortest allowed billing period, in seconds. Short periods make live
/// testnet demos possible; production plans use days or months.
pub const MIN_PERIOD: u64 = 60;
/// Longest allowed billing period: about 400 days.
pub const MAX_PERIOD: u64 = 400 * 24 * 60 * 60;
/// Most billing cycles a single subscription can pre-authorize.
pub const MAX_CYCLES: u32 = 120;
/// Maximum plan name length, in bytes.
pub const MAX_NAME_LEN: u32 = 64;
/// Longest wait between retries of a failed charge, in seconds (one day).
pub const MAX_RETRY_INTERVAL: u64 = 24 * 60 * 60;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    PlanNotFound = 1,
    PlanInactive = 2,
    SubscriptionNotFound = 3,
    /// The subscription was cancelled.
    SubscriptionCancelled = 4,
    /// The next period has not started yet.
    NotDue = 5,
    /// A failed charge is waiting for its retry window.
    RetryTooSoon = 6,
    /// Amounts must be strictly positive.
    InvalidAmount = 7,
    /// The period is outside `MIN_PERIOD..=MAX_PERIOD`.
    InvalidPeriod = 8,
    /// `cycles` is outside `1..=MAX_CYCLES`.
    InvalidCycles = 9,
    /// The plan name is longer than `MAX_NAME_LEN`.
    NameTooLong = 10,
    /// The caller is neither the subscriber nor the plan's merchant.
    NotAllowed = 11,
    /// `amount × cycles` does not fit in an i128.
    Overflow = 12,
    /// Every period the subscriber allowed has been paid.
    SubscriptionComplete = 13,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Plan {
    /// Account that manages the plan and may cancel or credit subscriptions.
    pub merchant: Address,
    /// Where charges are paid to (an account or a contract).
    pub payout: Address,
    /// SEP-41 token charged, normally a Stellar Asset Contract like USDC.
    pub token: Address,
    /// Price per period, in the token's base units.
    pub amount: i128,
    /// Billing period in seconds.
    pub period: u64,
    pub name: String,
    /// Archived plans accept no new subscriptions; existing ones continue.
    pub active: bool,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum Status {
    /// Paid up; the next charge happens at `next_charge_at`.
    Active,
    /// The last charge attempt failed; retries continue.
    PastDue,
    Cancelled,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Subscription {
    pub plan_id: u64,
    pub subscriber: Address,
    pub status: Status,
    /// Ledger timestamp (s) when the subscription started.
    pub started_at: u64,
    /// Ledger timestamp (s) from which the next period may be charged.
    pub next_charge_at: u64,
    /// Periods paid so far, by pull or manual credit.
    pub periods_paid: u32,
    /// Cycles the subscriber pre-authorized.
    pub cycles: u32,
    /// Consecutive failed charge attempts.
    pub failed_attempts: u32,
    /// Ledger timestamp (s) of the last failed attempt, 0 if none.
    pub last_failed_at: u64,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    PlanCount,
    SubscriptionCount,
    Plan(u64),
    Subscription(u64),
}

// ---------------------------------------------------------------- events

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PlanCreated {
    #[topic]
    pub plan_id: u64,
    #[topic]
    pub merchant: Address,
    pub payout: Address,
    pub token: Address,
    pub amount: i128,
    pub period: u64,
    pub name: String,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PlanArchived {
    #[topic]
    pub plan_id: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Subscribed {
    #[topic]
    pub subscription_id: u64,
    #[topic]
    pub plan_id: u64,
    #[topic]
    pub subscriber: Address,
    pub cycles: u32,
    pub allowance: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Charged {
    #[topic]
    pub subscription_id: u64,
    pub amount: i128,
    /// 1-based index of the period this charge paid for.
    pub period: u32,
    pub next_charge_at: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct ChargeFailed {
    #[topic]
    pub subscription_id: u64,
    pub attempt: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Credited {
    #[topic]
    pub subscription_id: u64,
    pub period: u32,
    pub next_charge_at: u64,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SubscriptionCancelled {
    #[topic]
    pub subscription_id: u64,
    pub by: Address,
}

// ---------------------------------------------------------------- contract

#[contract]
pub struct Billing;

#[contractimpl]
impl Billing {
    // ---------------------------------------------------------- views

    pub fn plan(env: Env, plan_id: u64) -> Option<Plan> {
        env.storage().persistent().get(&DataKey::Plan(plan_id))
    }

    pub fn subscription(env: Env, subscription_id: u64) -> Option<Subscription> {
        env.storage()
            .persistent()
            .get(&DataKey::Subscription(subscription_id))
    }

    pub fn plan_count(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&DataKey::PlanCount)
            .unwrap_or(0)
    }

    pub fn subscription_count(env: Env) -> u64 {
        env.storage()
            .instance()
            .get(&DataKey::SubscriptionCount)
            .unwrap_or(0)
    }

    /// True when [`Billing::charge`] would attempt a pull right now.
    pub fn is_due(env: Env, subscription_id: u64) -> bool {
        match Self::subscription(env.clone(), subscription_id) {
            Some(sub) => check_due(&env, &sub, period_of(&env, &sub)).is_ok(),
            None => false,
        }
    }

    // ---------------------------------------------------------- merchants

    /// Publishes a plan. Its price and period can never change.
    pub fn create_plan(
        env: Env,
        merchant: Address,
        payout: Address,
        token: Address,
        amount: i128,
        period: u64,
        name: String,
    ) -> u64 {
        merchant.require_auth();
        if amount <= 0 {
            panic_with_error!(&env, Error::InvalidAmount);
        }
        if !(MIN_PERIOD..=MAX_PERIOD).contains(&period) {
            panic_with_error!(&env, Error::InvalidPeriod);
        }
        if name.len() > MAX_NAME_LEN {
            panic_with_error!(&env, Error::NameTooLong);
        }

        let plan_id = Self::plan_count(env.clone()) + 1;
        env.storage().instance().set(&DataKey::PlanCount, &plan_id);
        bump_instance(&env);

        let plan = Plan {
            merchant: merchant.clone(),
            payout: payout.clone(),
            token: token.clone(),
            amount,
            period,
            name: name.clone(),
            active: true,
        };
        write_plan(&env, plan_id, &plan);

        PlanCreated {
            plan_id,
            merchant,
            payout,
            token,
            amount,
            period,
            name,
        }
        .publish(&env);
        plan_id
    }

    /// Stops new subscriptions to a plan. Existing subscriptions continue.
    pub fn archive_plan(env: Env, plan_id: u64) {
        let mut plan = load_plan(&env, plan_id);
        plan.merchant.require_auth();
        plan.active = false;
        write_plan(&env, plan_id, &plan);
        PlanArchived { plan_id }.publish(&env);
    }

    /// Records a period paid outside the allowance (for example to the
    /// merchant's muxed address). Only pushes `next_charge_at` forward.
    pub fn credit_period(env: Env, subscription_id: u64) {
        let mut sub = load_subscription(&env, subscription_id);
        let plan = load_plan(&env, sub.plan_id);
        plan.merchant.require_auth();
        if sub.status == Status::Cancelled {
            panic_with_error!(&env, Error::SubscriptionCancelled);
        }
        if sub.periods_paid >= sub.cycles {
            panic_with_error!(&env, Error::SubscriptionComplete);
        }
        mark_paid(&env, &mut sub, plan.period);
        write_subscription(&env, subscription_id, &sub);
        Credited {
            subscription_id,
            period: sub.periods_paid,
            next_charge_at: sub.next_charge_at,
        }
        .publish(&env);
    }

    // ---------------------------------------------------------- subscribers

    /// Subscribes `subscriber` to `plan_id`, pre-authorizing `cycles`
    /// periods and paying the first period.
    ///
    /// A token allowance is a single number per (subscriber, spender), shared
    /// by all of the subscriber's subscriptions in that token. Subscribing
    /// therefore adds `amount × cycles` to the current allowance instead of
    /// replacing it, so an earlier subscription keeps what it may still take.
    ///
    /// `live_until_ledger` is when the allowance expires. The caller chooses
    /// it (usually the network maximum at signing time) because the
    /// subscriber's signature covers every argument of the nested `approve`
    /// call: a value derived from the current ledger inside the contract
    /// would differ between simulation and execution and break the signature.
    pub fn subscribe(
        env: Env,
        subscriber: Address,
        plan_id: u64,
        cycles: u32,
        live_until_ledger: u32,
    ) -> u64 {
        subscriber.require_auth();
        let plan = load_plan(&env, plan_id);
        if !plan.active {
            panic_with_error!(&env, Error::PlanInactive);
        }
        if cycles == 0 || cycles > MAX_CYCLES {
            panic_with_error!(&env, Error::InvalidCycles);
        }
        let allowance = plan
            .amount
            .checked_mul(cycles as i128)
            .unwrap_or_else(|| panic_with_error!(&env, Error::Overflow));

        let this = env.current_contract_address();
        let token = token::TokenClient::new(&env, &plan.token);
        let total = token
            .allowance(&subscriber, &this)
            .checked_add(allowance)
            .unwrap_or_else(|| panic_with_error!(&env, Error::Overflow));
        // The token contract rejects an expiry in the past or beyond the
        // network maximum. The amount is what bounds the subscriber's exposure;
        // the expiry applies to the whole shared allowance, so clients pass
        // the network maximum.
        token.approve(&subscriber, &this, &total, &live_until_ledger);
        token.transfer_from(&this, &subscriber, &plan.payout, &plan.amount);

        let subscription_id = Self::subscription_count(env.clone()) + 1;
        env.storage()
            .instance()
            .set(&DataKey::SubscriptionCount, &subscription_id);
        bump_instance(&env);

        let now = env.ledger().timestamp();
        let sub = Subscription {
            plan_id,
            subscriber: subscriber.clone(),
            status: Status::Active,
            started_at: now,
            next_charge_at: now + plan.period,
            periods_paid: 1,
            cycles,
            failed_attempts: 0,
            last_failed_at: 0,
        };
        write_subscription(&env, subscription_id, &sub);

        Subscribed {
            subscription_id,
            plan_id,
            subscriber,
            cycles,
            allowance,
        }
        .publish(&env);
        Charged {
            subscription_id,
            amount: plan.amount,
            period: 1,
            next_charge_at: sub.next_charge_at,
        }
        .publish(&env);
        subscription_id
    }

    /// Cancels a subscription. Callable by the subscriber or the merchant.
    ///
    /// When the subscriber cancels, the shared allowance drops in the same
    /// call by what this subscription could still take
    /// (`amount × (cycles − periods_paid)`), and to zero when nothing else
    /// remains. `live_until_ledger` is the expiry for an allowance that stays
    /// above zero (other live subscriptions); it is ignored otherwise and when
    /// the merchant cancels, since only the subscriber can change their
    /// allowance.
    pub fn cancel(env: Env, caller: Address, subscription_id: u64, live_until_ledger: u32) {
        caller.require_auth();
        let mut sub = load_subscription(&env, subscription_id);
        let plan = load_plan(&env, sub.plan_id);
        if caller != sub.subscriber && caller != plan.merchant {
            panic_with_error!(&env, Error::NotAllowed);
        }
        if sub.status == Status::Cancelled {
            panic_with_error!(&env, Error::SubscriptionCancelled);
        }
        if caller == sub.subscriber {
            let this = env.current_contract_address();
            let token = token::TokenClient::new(&env, &plan.token);
            let unpaid = sub.cycles.saturating_sub(sub.periods_paid) as i128;
            let remaining = plan.amount.saturating_mul(unpaid);
            let left = (token.allowance(&sub.subscriber, &this) - remaining).max(0);
            // A zero allowance needs no expiry; a constant keeps the signed
            // arguments identical between simulation and execution.
            let until = if left == 0 { 0 } else { live_until_ledger };
            token.approve(&sub.subscriber, &this, &left, &until);
        }
        sub.status = Status::Cancelled;
        write_subscription(&env, subscription_id, &sub);
        SubscriptionCancelled {
            subscription_id,
            by: caller,
        }
        .publish(&env);
    }

    // ---------------------------------------------------------- anyone

    /// Pulls one period's payment if it is due. Anyone may call this (a
    /// keeper, the merchant, the subscriber). Returns `true` on success and
    /// `false` when the pull failed and the subscription is now past due.
    pub fn charge(env: Env, subscription_id: u64) -> bool {
        let mut sub = load_subscription(&env, subscription_id);
        let plan = load_plan(&env, sub.plan_id);
        if let Err(e) = check_due(&env, &sub, plan.period) {
            panic_with_error!(&env, e);
        }

        let this = env.current_contract_address();
        let pulled = token::TokenClient::new(&env, &plan.token).try_transfer_from(
            &this,
            &sub.subscriber,
            &plan.payout,
            &plan.amount,
        );

        if matches!(pulled, Ok(Ok(()))) {
            mark_paid(&env, &mut sub, plan.period);
            write_subscription(&env, subscription_id, &sub);
            Charged {
                subscription_id,
                amount: plan.amount,
                period: sub.periods_paid,
                next_charge_at: sub.next_charge_at,
            }
            .publish(&env);
            true
        } else {
            sub.status = Status::PastDue;
            sub.failed_attempts += 1;
            sub.last_failed_at = env.ledger().timestamp();
            write_subscription(&env, subscription_id, &sub);
            ChargeFailed {
                subscription_id,
                attempt: sub.failed_attempts,
            }
            .publish(&env);
            false
        }
    }
}

// ---------------------------------------------------------------- helpers

/// Wait between retries of a failed charge: a quarter period, at most a day.
pub fn retry_interval(period: u64) -> u64 {
    (period / 4).min(MAX_RETRY_INTERVAL)
}

fn check_due(env: &Env, sub: &Subscription, period: u64) -> Result<(), Error> {
    let now = env.ledger().timestamp();
    match sub.status {
        Status::Cancelled => Err(Error::SubscriptionCancelled),
        // The allowance is shared by all of a subscriber's subscriptions in a token, so the token cannot
        // stop one subscription from taking more than its own cap. This check does.
        _ if sub.periods_paid >= sub.cycles => Err(Error::SubscriptionComplete),
        _ if now < sub.next_charge_at => Err(Error::NotDue),
        Status::PastDue if now < sub.last_failed_at + retry_interval(period) => {
            Err(Error::RetryTooSoon)
        }
        _ => Ok(()),
    }
}

/// Advances a subscription after a period was paid. `next_charge_at` moves
/// forward by one period, but never stays in the past: missed periods are
/// skipped rather than charged later in bulk.
fn mark_paid(env: &Env, sub: &mut Subscription, period: u64) {
    let now = env.ledger().timestamp();
    let next = sub.next_charge_at + period;
    sub.next_charge_at = if next <= now { now + period } else { next };
    sub.periods_paid += 1;
    sub.status = Status::Active;
    sub.failed_attempts = 0;
    sub.last_failed_at = 0;
}

fn period_of(env: &Env, sub: &Subscription) -> u64 {
    load_plan(env, sub.plan_id).period
}

fn load_plan(env: &Env, plan_id: u64) -> Plan {
    env.storage()
        .persistent()
        .get(&DataKey::Plan(plan_id))
        .unwrap_or_else(|| panic_with_error!(env, Error::PlanNotFound))
}

fn load_subscription(env: &Env, subscription_id: u64) -> Subscription {
    env.storage()
        .persistent()
        .get(&DataKey::Subscription(subscription_id))
        .unwrap_or_else(|| panic_with_error!(env, Error::SubscriptionNotFound))
}

fn write_plan(env: &Env, plan_id: u64, plan: &Plan) {
    let key = DataKey::Plan(plan_id);
    env.storage().persistent().set(&key, plan);
    env.storage()
        .persistent()
        .extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
}

fn write_subscription(env: &Env, subscription_id: u64, sub: &Subscription) {
    let key = DataKey::Subscription(subscription_id);
    env.storage().persistent().set(&key, sub);
    env.storage()
        .persistent()
        .extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
}

fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(BUMP_THRESHOLD, BUMP_TO);
}

#[cfg(test)]
mod test;
