#![cfg(test)]

extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Ledger},
    token::{StellarAssetClient, TokenClient},
    Address, Env, String,
};

const START: u64 = 1_800_000_000;
const MONTH: u64 = 30 * 24 * 60 * 60;
const PRICE: i128 = 10_0000000; // 10 units of a 7-decimal token

fn err(e: Error) -> soroban_sdk::Error {
    soroban_sdk::Error::from_contract_error(e as u32)
}

struct T<'a> {
    env: Env,
    billing: BillingClient<'a>,
    token: TokenClient<'a>,
    token_admin: StellarAssetClient<'a>,
    merchant: Address,
    payout: Address,
}

impl<'a> T<'a> {
    fn new() -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().with_mut(|l| l.timestamp = START);
        let billing = BillingClient::new(&env, &env.register(Billing, ()));
        let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
        T {
            token: TokenClient::new(&env, &sac.address()),
            token_admin: StellarAssetClient::new(&env, &sac.address()),
            merchant: Address::generate(&env),
            payout: Address::generate(&env),
            billing,
            env,
        }
    }

    fn plan(&self, period: u64) -> u64 {
        self.billing.create_plan(
            &self.merchant,
            &self.payout,
            &self.token.address,
            &PRICE,
            &period,
            &String::from_str(&self.env, "Pro monthly"),
        )
    }

    fn customer(&self, balance: i128) -> Address {
        let a = Address::generate(&self.env);
        if balance > 0 {
            self.token_admin.mint(&a, &balance);
        }
        a
    }

    /// What a client passes as the allowance expiry: the network maximum.
    fn live_until(&self) -> u32 {
        self.env.ledger().max_live_until_ledger()
    }

    fn advance(&self, seconds: u64) {
        self.env.ledger().with_mut(|l| l.timestamp += seconds);
    }

    fn now(&self) -> u64 {
        self.env.ledger().timestamp()
    }

    fn sub(&self, id: u64) -> Subscription {
        self.billing.subscription(&id).unwrap()
    }
}

// ---------------------------------------------------------------- plans

#[test]
fn create_plan_stores_terms_and_counts_ids() {
    let t = T::new();
    assert_eq!(t.plan(MONTH), 1);
    assert_eq!(t.env.auths()[0].0, t.merchant);
    assert_eq!(t.plan(MONTH), 2);
    assert_eq!(t.billing.plan_count(), 2);

    let p = t.billing.plan(&1).unwrap();
    assert_eq!(p.merchant, t.merchant);
    assert_eq!(p.payout, t.payout);
    assert_eq!(p.amount, PRICE);
    assert_eq!(p.period, MONTH);
    assert!(p.active);
    assert_eq!(t.billing.plan(&3), None);
}

#[test]
fn create_plan_validates_input() {
    let t = T::new();
    let name = String::from_str(&t.env, "x");
    let tok = &t.token.address;
    let c = |amount: i128, period: u64, name: &String| {
        t.billing
            .try_create_plan(&t.merchant, &t.payout, tok, &amount, &period, name)
    };
    assert_eq!(c(0, MONTH, &name), Err(Ok(err(Error::InvalidAmount))));
    assert_eq!(c(-1, MONTH, &name), Err(Ok(err(Error::InvalidAmount))));
    assert_eq!(
        c(1, MIN_PERIOD - 1, &name),
        Err(Ok(err(Error::InvalidPeriod)))
    );
    assert_eq!(
        c(1, MAX_PERIOD + 1, &name),
        Err(Ok(err(Error::InvalidPeriod)))
    );
    let long = String::from_str(&t.env, &"n".repeat(MAX_NAME_LEN as usize + 1));
    assert_eq!(c(1, MONTH, &long), Err(Ok(err(Error::NameTooLong))));
    assert_eq!(t.billing.plan_count(), 0);
}

#[test]
#[should_panic]
fn create_plan_needs_merchant_signature() {
    let env = Env::default();
    let billing = BillingClient::new(&env, &env.register(Billing, ()));
    let a = Address::generate(&env);
    billing.create_plan(&a, &a, &a, &1, &MONTH, &String::from_str(&env, ""));
}

// ---------------------------------------------------------------- subscribe

#[test]
fn subscribe_pays_first_period_and_sets_capped_allowance() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(100 * PRICE);

    let id = t.billing.subscribe(&alice, &plan, &12, &t.live_until());
    assert_eq!(t.env.auths()[0].0, alice);
    assert_eq!(id, 1);

    assert_eq!(t.token.balance(&t.payout), PRICE);
    assert_eq!(t.token.balance(&alice), 99 * PRICE);
    assert_eq!(t.token.balance(&t.billing.address), 0);
    // 12 cycles authorized, 1 used.
    assert_eq!(t.token.allowance(&alice, &t.billing.address), 11 * PRICE);

    let s = t.sub(id);
    assert_eq!(s.status, Status::Active);
    assert_eq!(s.periods_paid, 1);
    assert_eq!(s.started_at, START);
    assert_eq!(s.next_charge_at, START + MONTH);
    assert!(!t.billing.is_due(&id));
}

#[test]
fn subscribe_rejects_bad_input() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(10 * PRICE);
    assert_eq!(
        t.billing.try_subscribe(&alice, &9, &1, &t.live_until()),
        Err(Ok(err(Error::PlanNotFound)))
    );
    assert_eq!(
        t.billing.try_subscribe(&alice, &plan, &0, &t.live_until()),
        Err(Ok(err(Error::InvalidCycles)))
    );
    assert_eq!(
        t.billing
            .try_subscribe(&alice, &plan, &(MAX_CYCLES + 1), &t.live_until()),
        Err(Ok(err(Error::InvalidCycles)))
    );
    // Can't afford the first period: the whole subscribe call reverts.
    let broke = t.customer(PRICE - 1);
    assert!(t
        .billing
        .try_subscribe(&broke, &plan, &1, &t.live_until())
        .is_err());
    assert_eq!(t.billing.subscription_count(), 0);
}

#[test]
fn archived_plan_takes_no_new_subscribers_but_keeps_billing_old_ones() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(10 * PRICE);
    let id = t.billing.subscribe(&alice, &plan, &3, &t.live_until());

    t.billing.archive_plan(&plan);
    assert_eq!(t.env.auths()[0].0, t.merchant);
    assert!(!t.billing.plan(&plan).unwrap().active);
    let bob = t.customer(10 * PRICE);
    assert_eq!(
        t.billing.try_subscribe(&bob, &plan, &1, &t.live_until()),
        Err(Ok(err(Error::PlanInactive)))
    );

    t.advance(MONTH);
    assert!(t.billing.charge(&id));
}

// ---------------------------------------------------------------- charge

#[test]
fn charge_pulls_exactly_one_period_when_due() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(100 * PRICE);
    let id = t.billing.subscribe(&alice, &plan, &12, &t.live_until());

    assert_eq!(t.billing.try_charge(&id), Err(Ok(err(Error::NotDue))));
    t.advance(MONTH - 1);
    assert_eq!(t.billing.try_charge(&id), Err(Ok(err(Error::NotDue))));

    t.advance(1);
    assert!(t.billing.is_due(&id));
    assert!(t.billing.charge(&id));
    assert_eq!(t.token.balance(&t.payout), 2 * PRICE);
    assert_eq!(t.token.balance(&t.billing.address), 0);

    let s = t.sub(id);
    assert_eq!(s.periods_paid, 2);
    assert_eq!(s.next_charge_at, START + 2 * MONTH);
    assert_eq!(t.billing.try_charge(&id), Err(Ok(err(Error::NotDue))));
}

#[test]
fn missed_periods_are_skipped_not_charged_in_bulk() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(100 * PRICE);
    let id = t.billing.subscribe(&alice, &plan, &12, &t.live_until());

    t.advance(5 * MONTH);
    assert!(t.billing.charge(&id));
    // Only one period was charged, and the next one starts from now.
    assert_eq!(t.token.balance(&t.payout), 2 * PRICE);
    assert_eq!(t.sub(id).next_charge_at, t.now() + MONTH);
    assert_eq!(t.billing.try_charge(&id), Err(Ok(err(Error::NotDue))));
}

#[test]
fn revoked_allowance_marks_past_due_and_rate_limits_retries() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(100 * PRICE);
    let id = t.billing.subscribe(&alice, &plan, &12, &t.live_until());

    t.advance(MONTH);
    assert!(t.billing.charge(&id)); // period 2
    // the subscriber revokes the allowance in their wallet, outside this contract
    t.token.approve(&alice, &t.billing.address, &0, &0);
    t.advance(MONTH);
    assert!(!t.billing.charge(&id));

    let s = t.sub(id);
    assert_eq!(s.status, Status::PastDue);
    assert_eq!(s.failed_attempts, 1);
    assert_eq!(s.last_failed_at, t.now());
    assert_eq!(t.token.balance(&t.payout), 2 * PRICE);

    assert_eq!(t.billing.try_charge(&id), Err(Ok(err(Error::RetryTooSoon))));
    t.advance(retry_interval(MONTH));
    assert!(!t.billing.charge(&id));
    assert_eq!(t.sub(id).failed_attempts, 2);
}

#[test]
fn low_balance_fails_then_recovers_after_top_up() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(PRICE); // enough for the first period only
    let id = t.billing.subscribe(&alice, &plan, &12, &t.live_until());

    t.advance(MONTH);
    assert!(!t.billing.charge(&id));
    assert_eq!(t.sub(id).status, Status::PastDue);

    t.token_admin.mint(&alice, &PRICE);
    t.advance(retry_interval(MONTH));
    assert!(t.billing.charge(&id));

    let s = t.sub(id);
    assert_eq!(s.status, Status::Active);
    assert_eq!(s.failed_attempts, 0);
    assert_eq!(s.periods_paid, 2);
    assert_eq!(t.token.balance(&t.payout), 2 * PRICE);
}

// ---------------------------------------------------------------- cancel

#[test]
fn subscriber_cancel_revokes_allowance_and_stops_charges() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(100 * PRICE);
    let id = t.billing.subscribe(&alice, &plan, &12, &t.live_until());

    t.billing.cancel(&alice, &id, &t.live_until());
    assert_eq!(t.env.auths()[0].0, alice);
    assert_eq!(t.sub(id).status, Status::Cancelled);
    assert_eq!(t.token.allowance(&alice, &t.billing.address), 0);

    t.advance(MONTH);
    assert!(!t.billing.is_due(&id));
    assert_eq!(
        t.billing.try_charge(&id),
        Err(Ok(err(Error::SubscriptionCancelled)))
    );
    assert_eq!(
        t.billing.try_cancel(&alice, &id, &t.live_until()),
        Err(Ok(err(Error::SubscriptionCancelled)))
    );
}

#[test]
fn merchant_can_cancel_but_strangers_cannot() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(100 * PRICE);
    let id = t.billing.subscribe(&alice, &plan, &12, &t.live_until());

    let mallory = t.customer(0);
    assert_eq!(
        t.billing.try_cancel(&mallory, &id, &t.live_until()),
        Err(Ok(err(Error::NotAllowed)))
    );
    t.billing.cancel(&t.merchant, &id, &t.live_until());
    assert_eq!(t.sub(id).status, Status::Cancelled);
}

// ---------------------------------------------------------------- credit

#[test]
fn merchant_credit_pushes_next_charge_forward() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(PRICE);
    let id = t.billing.subscribe(&alice, &plan, &12, &t.live_until());

    t.advance(MONTH);
    assert!(!t.billing.charge(&id)); // past due
    t.billing.credit_period(&id); // customer paid manually
    assert_eq!(t.env.auths()[0].0, t.merchant);

    let s = t.sub(id);
    assert_eq!(s.status, Status::Active);
    assert_eq!(s.periods_paid, 2);
    assert_eq!(s.next_charge_at, START + 2 * MONTH);
    assert_eq!(t.billing.try_charge(&id), Err(Ok(err(Error::NotDue))));

    t.billing.cancel(&alice, &id, &t.live_until());
    assert_eq!(
        t.billing.try_credit_period(&id),
        Err(Ok(err(Error::SubscriptionCancelled)))
    );
}

// ---------------------------------------------------------------- invariant

/// Whatever sequence of time jumps and charge attempts happens, the merchant
/// never receives more than one price per period started, nor more than the
/// pre-authorized cycles, and the contract never holds funds.
#[test]
fn never_charges_more_than_one_period_per_period() {
    let t = T::new();
    let period = 3_600;
    let plan = t.plan(period);
    let alice = t.customer(1_000 * PRICE);
    let cycles = 40;
    let id = t.billing.subscribe(&alice, &plan, &cycles, &t.live_until());

    // Deterministic pseudo-random jumps between 0 and 3 periods.
    let mut seed: u64 = 0x9e37_79b9_7f4a_7c15;
    for _ in 0..400 {
        seed ^= seed << 13;
        seed ^= seed >> 7;
        seed ^= seed << 17;
        t.advance(seed % (3 * period));
        let _ = t.billing.try_charge(&id);

        let paid = t.token.balance(&t.payout);
        let periods_started = (t.now() - START) / period + 1;
        assert!(paid <= PRICE * periods_started as i128);
        assert!(paid <= PRICE * cycles as i128);
        assert_eq!(paid, PRICE * t.sub(id).periods_paid as i128);
        assert_eq!(t.token.balance(&t.billing.address), 0);
    }
}

#[test]
fn two_subscriptions_share_one_allowance_without_clobbering() {
    // A token allowance is one number per (subscriber, spender). Each subscription adds its own cap
    // and a cancel removes only what that subscription could still take.
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(100 * PRICE);
    let a = t.billing.subscribe(&alice, &plan, &12, &t.live_until());
    let b = t.billing.subscribe(&alice, &plan, &3, &t.live_until());
    assert_eq!(t.token.allowance(&alice, &t.billing.address), (11 + 2) * PRICE);

    t.billing.cancel(&alice, &b, &t.live_until());
    assert_eq!(t.token.allowance(&alice, &t.billing.address), 11 * PRICE);

    t.advance(MONTH);
    assert!(t.billing.charge(&a));
    assert_eq!(t.sub(a).periods_paid, 2);
    assert_eq!(t.token.allowance(&alice, &t.billing.address), 10 * PRICE);

    t.billing.cancel(&alice, &a, &t.live_until());
    assert_eq!(t.token.allowance(&alice, &t.billing.address), 0);
}

#[test]
fn a_finished_subscription_cannot_spend_another_subscriptions_allowance() {
    // The allowance is shared, so the token alone no longer stops a subscription that has used all its
    // periods: the contract must refuse a charge past `cycles`.
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(100 * PRICE);
    let short = t.billing.subscribe(&alice, &plan, &1, &t.live_until());
    let long = t.billing.subscribe(&alice, &plan, &12, &t.live_until());
    assert_eq!(t.token.allowance(&alice, &t.billing.address), 11 * PRICE);

    t.advance(MONTH);
    assert!(!t.billing.is_due(&short));
    assert_eq!(t.billing.try_charge(&short), Err(Ok(err(Error::SubscriptionComplete))));
    assert_eq!(t.token.allowance(&alice, &t.billing.address), 11 * PRICE);
    assert!(t.billing.charge(&long));
}

#[test]
fn credited_periods_count_toward_the_cap() {
    let t = T::new();
    let plan = t.plan(MONTH);
    let alice = t.customer(100 * PRICE);
    let id = t.billing.subscribe(&alice, &plan, &2, &t.live_until());
    t.billing.credit_period(&id);
    t.advance(3 * MONTH);
    assert_eq!(t.billing.try_charge(&id), Err(Ok(err(Error::SubscriptionComplete))));
}
