# STELLAR ECOSYSTEM ANALYSIS — verified technical facts

> Planning document, written 2026-12-12 (before the submission period).
> "VERIFIED" = read on the official doc/repo today or tested locally.
> "UNVERIFIED" = could not confirm; must be tested before relying on it.

## Network status (tested locally 2026-12-12)
`getLatestLedger` on `https://soroban-testnet.stellar.org` returns `protocolVersion: 30` → **Protocol 30 "Bell" is live on testnet. VERIFIED.**

## 1. Muxed contract addresses — CAP-84 (Protocol 30)
Sources: https://stellar.org/blog/developers/bell-protocol-30-upgrade-guide · https://github.com/stellar/stellar-protocol/blob/master/core/cap-0084.md · https://developers.stellar.org/docs/build/guides/transactions/send-and-receive-c-accounts

- New `SC_ADDRESS_TYPE_MUXED_CONTRACT = 5` = 32-byte contract id + u64 id. Strkey prefix **W** (version byte `0xb0`), payload = contract id ‖ id (big-endian u64).
- **Only the `to` of SAC `transfer` may be muxed.** The SAC credits the underlying `C…` balance. The receiving contract is **not called** and cannot see the id.
- The id is exposed **only in the transfer event**: topics `["transfer", from, to(C…)]`, data `{ amount: i128, to_muxed_id: u64 }` (same shape as CAP-67 M-accounts). `mint`/`transfer_from` are not muxed.
- In contracts: a plain `Address` param rejects W; `MuxedAddress` accepts G/M/C/W. W cannot be a storage key. soroban-sdk 30: `MuxedAddress::{address(), id(), to_strkey(), from_str()}`.
- Indexing: RPC `getEvents` filter `{type:"contract", contractIds:[TOKEN_SAC], topics:[["transfer","*",<C as ScVal>]]}` → read `to_muxed_id`. Max 5 filters, limit ≤ 10000, cursor paging, dedupe by event id. **Retention ≈ 7 days (120,960 ledgers)** → indexer must run continuously and persist.
- JS SDK: W parsing since 17.3.0; 17.4.0 pinned by organizers. CLI 30.0.1 accepts W everywhere except `token mint`.
- **Wallet support for sending to W: UNVERIFIED** (Varial, Wallets Kit). Mitigation: the app builds the `transfer` transaction itself and asks the wallet only to sign; CLI path always works.

## 2. Smart accounts — delegated auth (P27) + OpenZeppelin accounts
- `env.custom_account().get_delegated_signers()` / `delegate_auth(&addr)` inside `__check_auth`; client tooling incl. simulation "still under development".
- OZ `stellar-accounts`: ContextRules (≤15 signers, ≤5 policies), built-in policies `simple_threshold`, `weighted_threshold`, `spending_limit` (period in ledgers; 17,280 ≈ 1 day).
- Smart Account Kit (npm `smart-account-kit` 0.11.1): passkeys, ed25519, delegated signers, policies, relayer; testnet supported; **"Unaudited integration software"**.
- OZ v0.8.0 crates depend on **soroban-sdk ^28** — conflicts with an sdk 30 pin. Use OZ only if pinned compatibly, or avoid it.

## 3. Agent payments
- x402: `@x402/stellar` 2.34.0, networks `stellar:testnet|pubnet`, scheme `exact`, facilitator OpenZeppelin Channels (`https://channels.openzeppelin.com/x402/testnet`, Bearer key, free on testnet). Payments expire ≈ 60 s.
- MPP: `@stellar/mpp` 0.7.1 + `mppx`; direct SAC transfer, no facilitator; **peer dep on stellar-sdk ^15** → conflict with 17.4.
- CLI agent commands: `stellar token balance|transfer|approve…` (`--output json`).

## 4. Stablecoins / cross-chain (testnet)
- USDC testnet SAC `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`, issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` (to re-verify on chain before use).
- CCTP V2: Stellar domain 27, testnet TokenMessengerMinter `CDNG7HXAPBWICI2E3AUBP3YZWZELJLYSB6F5CC7WLDTLTHVM74SLRTHP`; Stellar USDC has 7 decimals vs CCTP 6; attestation via Iris sandbox. Moderate effort (multi-chain).

## 5. Oracles (testnet)
Reflector (SEP-40): DEX `CAVLP5DH…6HLP`, external `CCYOZJCO…RN63`, fiat `CCSSOHTB…NV4W`. `lastprice(Asset) -> Option<PriceData{price,timestamp}>`. Pulse vs Beam for those IDs: UNVERIFIED.

## 6. Tooling
- Scaffold Stellar 0.0.34 (needs Docker for local net; Windows not documented).
- Stellar Wallets Kit `@creit.tech/stellar-wallets-kit` 2.8.0 (depends on stellar-sdk ^17).
- soroban-sdk 30.0.0 stable on crates.io (2026-11-24).
- Windows: CLI 30.0.1 Windows binary exists (installed locally); target `wasm32v1-none`.

## Implications for project choice
1. **CAP-84 is three weeks old, live on testnet, and solves a well-documented pain** (memo loss; memo impossible for contract-wallet payers). Prior-art scan found no merchant/invoice product using W addresses.
2. Because the receiving contract can't see the mux id, **the product value is the off-chain reconciliation layer** (indexer + invoice state machine + webhooks), anchored by an on-chain treasury contract. This must be stated honestly.
3. Avoid depending on packages with SDK-version conflicts (OZ 0.8 / MPP) on the critical path.
