//! # Pigeonhole Vault
//!
//! A merchant treasury that receives stablecoin payments on **per-invoice
//! muxed contract addresses** (CAP-84, Protocol 30).
//!
//! Every invoice `id` (a `u64`) maps to its own deposit address
//! `W… = (this contract, id)`. A payer — any wallet, exchange withdrawal,
//! script, smart account or AI agent — simply calls the token's SAC
//! `transfer(from, W…, amount)`. The Stellar Asset Contract credits this
//! contract's balance and emits a `transfer` event whose data carries
//! `to_muxed_id = id`. No memo is needed.
//!
//! ## What lives on-chain
//! * **Custody**: funds sit in this contract, controlled by its `owner`.
//! * **Invoice terms**: `open_invoice` anchors token, amount, expiry and a
//!   merchant reference on-chain, so the terms a payer sees cannot be changed
//!   afterwards. Settlement can be recomputed by anyone from public events.
//! * **Optional receipt path**: wallets that can call contracts may use
//!   [`Vault::pay`], which transfers and emits an explicit `invoice_paid`
//!   event in the same transaction.
//!
//! ## What does not (by protocol design)
//! The SAC does not call this contract when it receives a muxed transfer, so
//! the contract cannot see `to_muxed_id`. Attribution of muxed deposits to
//! invoices is done off-chain from public `transfer` events and is
//! independently verifiable (see `packages/core` and the verifier CLI).

#![no_std]

use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error, token,
    Address, Env, String,
};

/// Ledgers in one day at 5 s per ledger. Used only to size storage TTLs.
const DAY_IN_LEDGERS: u32 = 17_280;
/// Persistent and instance entries are extended to about 90 days on write...
const BUMP_TO: u32 = 90 * DAY_IN_LEDGERS;
/// ...whenever their remaining TTL drops below about 30 days.
const BUMP_THRESHOLD: u32 = 30 * DAY_IN_LEDGERS;
/// Maximum length, in bytes, of an invoice's merchant reference.
pub const MAX_REFERENCE_LEN: u32 = 64;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// An invoice with this id was already opened.
    InvoiceExists = 1,
    /// No invoice with this id exists.
    InvoiceNotFound = 2,
    /// Amounts must be strictly positive.
    InvalidAmount = 3,
    /// `expires_at` must be in the future.
    InvalidExpiry = 4,
    /// The invoice was cancelled.
    InvoiceNotOpen = 5,
    /// The invoice expired before this call.
    InvoiceExpired = 6,
    /// `accept_owner` was called with no pending ownership transfer.
    NoPendingOwner = 7,
    /// Invoice id `0` is reserved for unattributed deposits.
    InvalidId = 8,
    /// The merchant reference is longer than [`MAX_REFERENCE_LEN`] bytes.
    ReferenceTooLong = 9,
}

#[contracttype]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub enum InvoiceStatus {
    Open,
    Cancelled,
}

/// Invoice terms anchored on-chain. Payment progress is derived from events.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Invoice {
    /// The SEP-41 token (normally a Stellar Asset Contract) to be paid in.
    pub token: Address,
    /// Amount due, in the token's base units.
    pub amount: i128,
    /// Ledger timestamp (seconds) after which the invoice is expired.
    pub expires_at: u64,
    /// Ledger timestamp (seconds) when the invoice was opened.
    pub created_at: u64,
    /// Merchant reference, e.g. an order number.
    pub reference: String,
    pub status: InvoiceStatus,
}

#[contracttype]
#[derive(Clone)]
enum DataKey {
    Owner,
    PendingOwner,
    Invoice(u64),
}

// ---------------------------------------------------------------- events

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceOpened {
    #[topic]
    pub id: u64,
    pub token: Address,
    pub amount: i128,
    pub expires_at: u64,
    pub reference: String,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoiceCancelled {
    #[topic]
    pub id: u64,
}

/// Emitted by [`Vault::pay`], the explicit contract-call payment path.
#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct InvoicePaid {
    #[topic]
    pub id: u64,
    pub from: Address,
    pub token: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Refunded {
    #[topic]
    pub id: u64,
    pub to: Address,
    pub token: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Withdrawn {
    pub token: Address,
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OwnershipProposed {
    #[topic]
    pub new_owner: Address,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct OwnershipTransferred {
    #[topic]
    pub previous_owner: Address,
    #[topic]
    pub new_owner: Address,
}

// ---------------------------------------------------------------- contract

#[contract]
pub struct Vault;

#[contractimpl]
impl Vault {
    /// Deploys the vault for `owner`, the merchant account that controls it.
    pub fn __constructor(env: Env, owner: Address) {
        env.storage().instance().set(&DataKey::Owner, &owner);
        bump_instance(&env);
    }

    // ---------------------------------------------------------- views

    pub fn owner(env: Env) -> Address {
        read_owner(&env)
    }

    pub fn pending_owner(env: Env) -> Option<Address> {
        env.storage().instance().get(&DataKey::PendingOwner)
    }

    pub fn invoice(env: Env, id: u64) -> Option<Invoice> {
        env.storage().persistent().get(&DataKey::Invoice(id))
    }

    // ---------------------------------------------------------- invoices

    /// Anchors an invoice's terms on-chain. Payers may then pay to the
    /// muxed address `(this contract, id)` or call [`Vault::pay`].
    pub fn open_invoice(
        env: Env,
        id: u64,
        token: Address,
        amount: i128,
        expires_at: u64,
        reference: String,
    ) {
        read_owner(&env).require_auth();
        if id == 0 {
            panic_with_error!(&env, Error::InvalidId);
        }
        require_positive(&env, amount);
        let now = env.ledger().timestamp();
        if expires_at <= now {
            panic_with_error!(&env, Error::InvalidExpiry);
        }
        if reference.len() > MAX_REFERENCE_LEN {
            panic_with_error!(&env, Error::ReferenceTooLong);
        }
        let key = DataKey::Invoice(id);
        if env.storage().persistent().has(&key) {
            panic_with_error!(&env, Error::InvoiceExists);
        }

        let invoice = Invoice {
            token: token.clone(),
            amount,
            expires_at,
            created_at: now,
            reference: reference.clone(),
            status: InvoiceStatus::Open,
        };
        write_invoice(&env, id, &invoice);
        bump_instance(&env);

        InvoiceOpened {
            id,
            token,
            amount,
            expires_at,
            reference,
        }
        .publish(&env);
    }

    /// Cancels an open invoice. Funds already received stay in the vault and
    /// can be returned with [`Vault::refund`].
    pub fn cancel_invoice(env: Env, id: u64) {
        read_owner(&env).require_auth();
        let mut invoice = load_invoice(&env, id);
        if invoice.status != InvoiceStatus::Open {
            panic_with_error!(&env, Error::InvoiceNotOpen);
        }
        invoice.status = InvoiceStatus::Cancelled;
        write_invoice(&env, id, &invoice);
        InvoiceCancelled { id }.publish(&env);
    }

    /// Explicit payment path: moves `amount` of the invoice's token from
    /// `from` into the vault and emits `invoice_paid`. Partial payments are
    /// allowed; settlement status is computed from the sum of payments.
    pub fn pay(env: Env, from: Address, id: u64, amount: i128) {
        from.require_auth();
        require_positive(&env, amount);
        let invoice = load_invoice(&env, id);
        if invoice.status != InvoiceStatus::Open {
            panic_with_error!(&env, Error::InvoiceNotOpen);
        }
        if env.ledger().timestamp() > invoice.expires_at {
            panic_with_error!(&env, Error::InvoiceExpired);
        }

        let vault = env.current_contract_address();
        token::TokenClient::new(&env, &invoice.token).transfer(&from, &vault, &amount);

        InvoicePaid {
            id,
            from,
            token: invoice.token,
            amount,
        }
        .publish(&env);
    }

    // ---------------------------------------------------------- treasury

    /// Returns `amount` of the invoice's token to `to`, linked to invoice `id`
    /// so the refund shows up in that invoice's history.
    pub fn refund(env: Env, id: u64, to: Address, amount: i128) {
        read_owner(&env).require_auth();
        require_positive(&env, amount);
        let invoice = load_invoice(&env, id);
        let vault = env.current_contract_address();
        token::TokenClient::new(&env, &invoice.token).transfer(&vault, &to, &amount);
        Refunded {
            id,
            to,
            token: invoice.token,
            amount,
        }
        .publish(&env);
    }

    /// Moves `amount` of `token` out of the vault to `to`.
    pub fn withdraw(env: Env, token: Address, to: Address, amount: i128) {
        read_owner(&env).require_auth();
        require_positive(&env, amount);
        let vault = env.current_contract_address();
        token::TokenClient::new(&env, &token).transfer(&vault, &to, &amount);
        bump_instance(&env);
        Withdrawn { token, to, amount }.publish(&env);
    }

    // ---------------------------------------------------------- ownership

    /// Step 1 of a two-step ownership transfer.
    pub fn propose_owner(env: Env, new_owner: Address) {
        read_owner(&env).require_auth();
        env.storage()
            .instance()
            .set(&DataKey::PendingOwner, &new_owner);
        bump_instance(&env);
        OwnershipProposed { new_owner }.publish(&env);
    }

    /// Step 2: the proposed owner accepts, proving control of the account.
    pub fn accept_owner(env: Env) {
        let pending: Address = env
            .storage()
            .instance()
            .get(&DataKey::PendingOwner)
            .unwrap_or_else(|| panic_with_error!(&env, Error::NoPendingOwner));
        pending.require_auth();
        let previous_owner = read_owner(&env);
        env.storage().instance().set(&DataKey::Owner, &pending);
        env.storage().instance().remove(&DataKey::PendingOwner);
        bump_instance(&env);
        OwnershipTransferred {
            previous_owner,
            new_owner: pending,
        }
        .publish(&env);
    }
}

// ---------------------------------------------------------------- helpers

fn read_owner(env: &Env) -> Address {
    // Set in the constructor, so it is always present.
    env.storage().instance().get(&DataKey::Owner).unwrap()
}

fn load_invoice(env: &Env, id: u64) -> Invoice {
    env.storage()
        .persistent()
        .get(&DataKey::Invoice(id))
        .unwrap_or_else(|| panic_with_error!(env, Error::InvoiceNotFound))
}

fn write_invoice(env: &Env, id: u64, invoice: &Invoice) {
    let key = DataKey::Invoice(id);
    env.storage().persistent().set(&key, invoice);
    env.storage()
        .persistent()
        .extend_ttl(&key, BUMP_THRESHOLD, BUMP_TO);
}

fn bump_instance(env: &Env) {
    env.storage().instance().extend_ttl(BUMP_THRESHOLD, BUMP_TO);
}

fn require_positive(env: &Env, amount: i128) {
    if amount <= 0 {
        panic_with_error!(env, Error::InvalidAmount);
    }
}

#[cfg(test)]
mod test;
