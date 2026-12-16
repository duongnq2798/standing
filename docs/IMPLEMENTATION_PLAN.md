# IMPLEMENTATION PLAN — Standing (recurring stablecoin billing)

> Rewritten 2026-12-16 after the pivot (see `DECISIONS.md` D-008).
> Deadline **2026-12-30 03:00 UTC+7**. The last ~20% of time is reserved for
> testing, evidence and submission.

## One line
Stripe-style subscriptions for Stellar stablecoins. Customers can't be overcharged and can cancel any time, and merchants don't run a hot wallet. All of it is enforced by a Soroban contract.

## Architecture

```
customer wallet ──subscribe (1 signature: capped allowance + first charge)──▶ Billing contract
                                                                              │ transfer_from
keeper (anyone) ──charge(id) when due────────────────────────────────────────┘──▶ merchant payout
                                   events: plan_created, subscribed, charged, charge_failed, cancelled
Stellar RPC getEvents ──▶ Indexer/keeper (Node, node:sqlite) ──▶ REST + SSE + signed webhooks
                                                              ▼
           Web: merchant dashboard · hosted subscribe page · customer portal ("my subscriptions")
```

## Repository layout (target)
```
contracts/billing/   Soroban contract (done: 14 tests, deployed to testnet)
packages/core/       typed contract client, event decoding, billing projections (pure, tested)
apps/keeper/         indexer + keeper loop + REST/SSE + webhooks
apps/web/            dashboard, subscribe page, customer portal
scripts/             deploy, demo token, demo flow
```

## Milestones

| When (UTC+7) | Milestone | Done when |
|---|---|---|
| Dec 16 | Billing contract + tests + testnet deploy + real CLI flow | ✅ contract ID and tx hashes recorded |
| Dec 17 | `core`: generated TS bindings, event decoders, projections (MRR, due list, status) | unit tests |
| Dec 18–19 | Keeper/indexer: event sync with cursor + gap detection, due-charge loop, REST, SSE, HMAC webhooks | a due subscription is charged automatically on testnet |
| Dec 19–22 | Web: subscribe page (wallet sign), merchant dashboard, customer portal (cancel) | whole journey in the browser |
| Dec 22–23 | Demo token + one-command demo (`pnpm demo`), Windows + Linux | fresh clone works |
| Dec 23–25 | Design and motion polish (DESIGN.md), accessibility, responsive | quality gates |
| Dec 25–26 | Live deploy, judge-style review, fix gaps | live URL |
| Dec 26–29 | README, evidence table, video, DoraHacks BUIDL | submitted by Dec 29 evening |

## Demo journey (about 2 minutes)
1. The merchant creates a plan, for example "Pro: 5 USDC every 2 minutes". Short testnet periods are allowed for demos.
2. The customer opens the subscribe page, connects a wallet and signs once. The first charge appears on the dashboard with its transaction hash.
3. The period ends and the keeper charges automatically. The dashboard updates live.
4. The customer's balance runs low. The next charge fails, the subscription goes past due and a webhook fires. The customer tops up, the retry succeeds and the subscription is active again.
5. The customer cancels from the portal. The allowance drops to 0 on-chain and a further charge is rejected.
6. Show every step on the explorer: on-chain evidence table.

## Out of scope unless time remains
Muxed manual-payment watcher (contract support exists: `credit_period`), smart-account / passkey subscribers, CCTP top-ups, mainnet.
