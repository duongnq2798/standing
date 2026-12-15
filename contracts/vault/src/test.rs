#![cfg(test)]

extern crate std;

use super::*;
use soroban_sdk::{
    testutils::{Address as _, Events as _, Ledger, MuxedAddress as _},
    token::{StellarAssetClient, TokenClient},
    xdr::{ContractEventBody, ScVal},
    Address, Env, MuxedAddress, String,
};

const NOW: u64 = 1_800_000_000;
const HOUR: u64 = 3_600;

/// The error a `try_*` client call returns when the contract fails with `e`.
fn err(e: Error) -> soroban_sdk::Error {
    soroban_sdk::Error::from_contract_error(e as u32)
}

struct Setup<'a> {
    env: Env,
    owner: Address,
    vault: VaultClient<'a>,
    token: TokenClient<'a>,
    token_admin: StellarAssetClient<'a>,
}

fn setup<'a>() -> Setup<'a> {
    let env = Env::default();
    env.mock_all_auths();
    env.ledger().with_mut(|l| l.timestamp = NOW);

    let owner = Address::generate(&env);
    let vault_id = env.register(Vault, (&owner,));
    let vault = VaultClient::new(&env, &vault_id);

    let issuer = Address::generate(&env);
    let sac = env.register_stellar_asset_contract_v2(issuer);
    let token = TokenClient::new(&env, &sac.address());
    let token_admin = StellarAssetClient::new(&env, &sac.address());

    Setup {
        env,
        owner,
        vault,
        token,
        token_admin,
    }
}

fn reference(env: &Env, s: &str) -> String {
    String::from_str(env, s)
}

/// Opens invoice `id` for 100 units, expiring in one hour.
fn open(s: &Setup, id: u64) {
    s.vault.open_invoice(
        &id,
        &s.token.address,
        &100,
        &(NOW + HOUR),
        &reference(&s.env, "order-1001"),
    );
}

/// Reads `to_muxed_id` from the data map of the last event emitted by `contract`.
fn last_muxed_id(env: &Env, contract: &Address) -> Option<u64> {
    let events = env.events().all().filter_by_contract(contract);
    let event = events.events().last()?;
    let ContractEventBody::V0(body) = &event.body;
    let ScVal::Map(Some(map)) = &body.data else {
        return None;
    };
    map.iter().find_map(|entry| match (&entry.key, &entry.val) {
        (ScVal::Symbol(key), ScVal::U64(id)) if key.as_slice() == b"to_muxed_id" => Some(*id),
        _ => None,
    })
}

// ---------------------------------------------------------------- core property

#[test]
fn muxed_transfer_lands_in_vault_and_carries_invoice_id() {
    let s = setup();
    open(&s, 42);
    let payer = Address::generate(&s.env);
    s.token_admin.mint(&payer, &1_000);

    // The payer only needs a plain SAC transfer to W = (vault, 42). No memo.
    let deposit_address = MuxedAddress::new(s.vault.address.clone(), 42);
    s.token.transfer(&payer, &deposit_address, &100);
    // `env.events()` and `env.auths()` only hold the last invocation, so check first.
    assert_eq!(last_muxed_id(&s.env, &s.token.address), Some(42));

    assert_eq!(s.token.balance(&s.vault.address), 100);
    assert_eq!(s.token.balance(&payer), 900);
}

#[test]
fn different_invoices_get_different_ids_on_the_same_vault() {
    let s = setup();
    let payer = Address::generate(&s.env);
    s.token_admin.mint(&payer, &1_000);

    for id in [1_u64, 2, u64::MAX] {
        let w = MuxedAddress::new(s.vault.address.clone(), id);
        s.token.transfer(&payer, &w, &10);
        assert_eq!(last_muxed_id(&s.env, &s.token.address), Some(id));
    }
    assert_eq!(s.token.balance(&s.vault.address), 30);
}

// ---------------------------------------------------------------- open_invoice

#[test]
fn open_invoice_stores_terms() {
    let s = setup();
    open(&s, 7);
    let invoice = s.vault.invoice(&7).unwrap();
    assert_eq!(invoice.token, s.token.address);
    assert_eq!(invoice.amount, 100);
    assert_eq!(invoice.expires_at, NOW + HOUR);
    assert_eq!(invoice.created_at, NOW);
    assert_eq!(invoice.reference, reference(&s.env, "order-1001"));
    assert_eq!(invoice.status, InvoiceStatus::Open);
    assert_eq!(s.vault.invoice(&8), None);
}

#[test]
fn open_invoice_requires_owner_auth() {
    let s = setup();
    open(&s, 7);
    let auths = s.env.auths();
    assert_eq!(auths.len(), 1);
    assert_eq!(auths[0].0, s.owner);
}

#[test]
#[should_panic]
fn open_invoice_fails_without_owner_signature() {
    let env = Env::default();
    let owner = Address::generate(&env);
    let vault_id = env.register(Vault, (&owner,));
    let vault = VaultClient::new(&env, &vault_id);
    let token = Address::generate(&env);
    // No mock_all_auths: the owner never signed.
    vault.open_invoice(&1, &token, &100, &u64::MAX, &String::from_str(&env, ""));
}

#[test]
fn open_invoice_validates_input() {
    let s = setup();
    let t = &s.token.address;
    let r = reference(&s.env, "x");
    let later = NOW + HOUR;

    assert_eq!(
        s.vault.try_open_invoice(&0, t, &100, &later, &r),
        Err(Ok(err(Error::InvalidId)))
    );
    assert_eq!(
        s.vault.try_open_invoice(&1, t, &0, &later, &r),
        Err(Ok(err(Error::InvalidAmount)))
    );
    assert_eq!(
        s.vault.try_open_invoice(&1, t, &-5, &later, &r),
        Err(Ok(err(Error::InvalidAmount)))
    );
    assert_eq!(
        s.vault.try_open_invoice(&1, t, &100, &NOW, &r),
        Err(Ok(err(Error::InvalidExpiry)))
    );
    let long = String::from_str(&s.env, &"a".repeat(MAX_REFERENCE_LEN as usize + 1));
    assert_eq!(
        s.vault.try_open_invoice(&1, t, &100, &later, &long),
        Err(Ok(err(Error::ReferenceTooLong)))
    );
}

#[test]
fn open_invoice_rejects_duplicate_id() {
    let s = setup();
    open(&s, 9);
    assert_eq!(
        s.vault.try_open_invoice(
            &9,
            &s.token.address,
            &1,
            &(NOW + HOUR),
            &reference(&s.env, "dup")
        ),
        Err(Ok(err(Error::InvoiceExists)))
    );
}

// ---------------------------------------------------------------- pay

#[test]
fn pay_moves_funds_and_allows_partial_payments() {
    let s = setup();
    open(&s, 5);
    let payer = Address::generate(&s.env);
    s.token_admin.mint(&payer, &1_000);

    s.vault.pay(&payer, &5, &40);
    s.vault.pay(&payer, &5, &60);

    assert_eq!(s.token.balance(&s.vault.address), 100);
    assert_eq!(s.token.balance(&payer), 900);
}

#[test]
fn pay_rejects_unknown_cancelled_and_expired_invoices() {
    let s = setup();
    let payer = Address::generate(&s.env);
    s.token_admin.mint(&payer, &1_000);

    assert_eq!(
        s.vault.try_pay(&payer, &99, &10),
        Err(Ok(err(Error::InvoiceNotFound)))
    );

    open(&s, 1);
    assert_eq!(
        s.vault.try_pay(&payer, &1, &0),
        Err(Ok(err(Error::InvalidAmount)))
    );

    s.vault.cancel_invoice(&1);
    assert_eq!(
        s.vault.try_pay(&payer, &1, &10),
        Err(Ok(err(Error::InvoiceNotOpen)))
    );

    open(&s, 2);
    s.env.ledger().with_mut(|l| l.timestamp = NOW + HOUR + 1);
    assert_eq!(
        s.vault.try_pay(&payer, &2, &10),
        Err(Ok(err(Error::InvoiceExpired)))
    );
    assert_eq!(s.token.balance(&s.vault.address), 0);
}

// ---------------------------------------------------------------- cancel

#[test]
fn cancel_invoice_only_once() {
    let s = setup();
    open(&s, 3);
    s.vault.cancel_invoice(&3);
    assert_eq!(
        s.vault.invoice(&3).unwrap().status,
        InvoiceStatus::Cancelled
    );
    assert_eq!(
        s.vault.try_cancel_invoice(&3),
        Err(Ok(err(Error::InvoiceNotOpen)))
    );
    assert_eq!(
        s.vault.try_cancel_invoice(&4),
        Err(Ok(err(Error::InvoiceNotFound)))
    );
}

// ---------------------------------------------------------------- treasury

#[test]
fn refund_returns_invoice_token() {
    let s = setup();
    open(&s, 11);
    let payer = Address::generate(&s.env);
    s.token_admin.mint(&payer, &500);
    s.token
        .transfer(&payer, MuxedAddress::new(s.vault.address.clone(), 11), &150);

    s.vault.refund(&11, &payer, &50);
    assert_eq!(s.env.auths()[0].0, s.owner);
    assert_eq!(s.token.balance(&s.vault.address), 100);
    assert_eq!(s.token.balance(&payer), 400);
}

#[test]
fn withdraw_requires_positive_amount_and_balance() {
    let s = setup();
    let payer = Address::generate(&s.env);
    let merchant_wallet = Address::generate(&s.env);
    s.token_admin.mint(&payer, &300);
    s.token
        .transfer(&payer, MuxedAddress::new(s.vault.address.clone(), 1), &300);

    assert_eq!(
        s.vault.try_withdraw(&s.token.address, &merchant_wallet, &0),
        Err(Ok(err(Error::InvalidAmount)))
    );
    s.vault.withdraw(&s.token.address, &merchant_wallet, &200);
    assert_eq!(s.env.auths()[0].0, s.owner);
    assert_eq!(s.token.balance(&merchant_wallet), 200);
    assert_eq!(s.token.balance(&s.vault.address), 100);

    // More than the vault holds: the token contract rejects it.
    assert!(s
        .vault
        .try_withdraw(&s.token.address, &merchant_wallet, &101)
        .is_err());
}

// ---------------------------------------------------------------- ownership

#[test]
fn two_step_ownership_transfer() {
    let s = setup();
    let next = Address::generate(&s.env);

    assert_eq!(
        s.vault.try_accept_owner(),
        Err(Ok(err(Error::NoPendingOwner)))
    );

    s.vault.propose_owner(&next);
    assert_eq!(s.vault.owner(), s.owner);
    assert_eq!(s.vault.pending_owner(), Some(next.clone()));

    s.vault.accept_owner();
    assert_eq!(s.env.auths()[0].0, next);
    assert_eq!(s.vault.owner(), next);
    assert_eq!(s.vault.pending_owner(), None);
}
