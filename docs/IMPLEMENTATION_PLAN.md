# IMPLEMENTATION PLAN

> Written 2026-12-12 (before the submission period). Implementation starts at
> **2026-12-14 23:00 UTC+7**. Deadline **2026-12-30 03:00 UTC+7**. The last
> ~20% of time is reserved for testing, evidence and submission.

## Architecture (target)

```
payer wallet / CLI / agent ──SAC transfer──▶ W… (vault C + invoice id) ──▶ Vault contract (merchant treasury)
                                                    │ transfer event {amount, to_muxed_id}
                                                    ▼
                         Stellar RPC getEvents ──▶ Indexer (Node, node:sqlite) ──▶ REST + SSE + signed webhooks
                                                                                   ▼
                                                     Web: merchant dashboard + hosted checkout (React)
                         Verifier CLI: recomputes any invoice status from RPC alone (no server)
```

Repository layout (planned):
```
contracts/vault/      Soroban treasury: owner, withdraw, optional pay(invoice) receipt path, events
packages/core/        pure TS: W-address encode/decode, event decoding, invoice state machine
apps/indexer/         event poller, SQLite store, REST/SSE API, webhooks
apps/web/             dashboard + checkout
scripts/              deploy, demo asset issuance, demo payer
```

## Milestones

| When (UTC+7) | Milestone | Done when |
|---|---|---|
| Dec 14 23:00 → Dec 15 | Repo init, workspace, CI, licenses | `pnpm i && pnpm test` green on empty skeleton |
| Dec 15–16 | Vault contract + unit tests + testnet deploy | contract ID recorded; withdraw/pay tested |
| Dec 16–18 | `core`: W addresses, event decoding, invoice state machine (open / partial / paid / overpaid / expired / late) | property and unit tests |
| Dec 18–20 | Indexer: poller with cursor persistence, REST, SSE, HMAC webhooks | real testnet payment flips an invoice to paid |
| Dec 20–23 | Web: create invoice, checkout (QR, W address, wallet signing), live status, withdraw | full journey in the browser on testnet |
| Dec 23–24 | Verifier CLI + one-command demo (`pnpm demo`) | fresh clone → demo works |
| Dec 24–26 | Design and motion polish, responsive, accessibility | DESIGN.md quality gates |
| Dec 26–27 | Deploy live demo, independent judge review, fix gaps | live URL works |
| Dec 27–29 | README, on-chain evidence table, video, DoraHacks BUIDL | submitted before Dec 29 evening (buffer before 03:00 Dec 30) |

## Primary demo journey (≈60 s)
1. Merchant creates an invoice: 25.00 USD, expires in 30 min.
2. Checkout shows the invoice's own `W…` address and a QR code.
3. Payer pays from a browser wallet, or `stellar contract invoke … transfer --to W…` from the CLI.
4. Dashboard turns *paid* within seconds and shows the tx hash and explorer link. A webhook fires.
5. A partial payment and an overpayment show their own states.
6. The verifier CLI independently confirms the same status from RPC.
7. Merchant withdraws from the vault (on-chain tx).

## Out of scope unless time remains
CCTP inbound deposits; x402 adapter; multi-merchant SaaS auth; mainnet.
