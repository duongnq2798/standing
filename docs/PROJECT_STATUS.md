# PROJECT STATUS

_Last updated: 2026-12-16_

## Product: Standing (working name) — recurring stablecoin billing on Stellar
Pivoted on 2026-12-16 from per-invoice muxed addresses (see `DECISIONS.md` D-008).

| Area | Status |
|---|---|
| DoraHacks registration | ✅ registered 2026-12-12 |
| Research (rules, ecosystem, competitors, past winners, design, README) | ✅ `docs/*.md` |
| Billing contract (`contracts/billing`) | ✅ 14 unit tests incl. an invariant test; clippy clean |
| Testnet deployment | ✅ `CC3GLBPG34VBOKMELRBJVLSSGBGGP52KYUJXFQPEADAKXKSDURE5LHLC` |
| Real on-chain flow (create plan → subscribe → early charge rejected → charge → cancel → charge rejected) | ✅ see evidence below |
| Generated TS client (`packages/billing-client`) | ✅ builds against stellar-sdk 17.4 |
| `packages/core` (event decoding, projections: status, due list, charge state, MRR) | ✅ 16 tests on the real testnet events |
| Keeper / indexer (`apps/keeper`: event sync with cursor + gap detection, due-charge loop, REST, SSE, HMAC webhooks) | ✅ 13 tests; charged a due subscription automatically on testnet (below) |
| Landing page design (`design/final`, B + A + C) | ✅ taste-skill gate PASS |
| Web app (dashboard, subscribe page, customer portal) | ⏳ next |
| Demo script, README, video, submission | ⏳ |

## Testnet evidence so far (contract `CC3GLBPG…LHLC`)
| Step | Tx |
|---|---|
| create_plan #1 (1 XLM / 60 s) | https://stellar.expert/explorer/testnet/tx/319bad12fde2e1d3924ebef6dba1a2b5073fb6ef2469ff7681a519f1d22fa41e |
| subscribe #1 (3 cycles, first charge) | https://stellar.expert/explorer/testnet/tx/e9bf3ef8577a522e2c6fc58f20cfedd64e41d031f7740fd1ecbcb4e400c97cb2 |
| charge before due → `Error(Contract, #5) NotDue` | rejected in simulation (no tx) |
| charge #1 when due (period 2 of 3) by a third-party account | https://stellar.expert/explorer/testnet/tx/b48cf56154e2b67ed4d6c1a5b7c4d84b3c436de9f125a36e10651995ec3a6175 |
| cancel by subscriber (allowance zeroed in the same call) | https://stellar.expert/explorer/testnet/tx/82aa18586abdd6f51377d5a4575aa632b34a6c0b6c5b292f399cbd1bef591d87 |
| charge after cancel → `Error(Contract, #4) SubscriptionCancelled` | rejected in simulation (no tx) |

### Keeper run (2026-12-16, about 04:15–04:18 UTC)
The keeper ran with the `standing-deployer` account as a third-party charger (it pays fees only), a local SQLite store and a local webhook receiver that checked every signature.

| Step | Tx |
|---|---|
| subscribe #2 (alice, 3 cycles, period 1 paid) | https://stellar.expert/explorer/testnet/tx/e447f7fde1ae2eb3c1bf2fc3736bb19e4403f64d5588ba920b651d7106075ca3 |
| keeper charges period 2 automatically when due (source `GDMS…M7QA`) | https://stellar.expert/explorer/testnet/tx/ffecc14e9ba4af24e1a8e9d8d9810a9a1df342ea1b38b1f83073f04089f9fea3 |
| keeper charges period 3 automatically when due | https://stellar.expert/explorer/testnet/tx/48c2a28921b9a24db3417bade1b0f7c834e59f4500c43c2493fba12c082fa384 |

Each of the 9 synced events was delivered as a webhook and verified (`verified=true` for all). After period 3, `/v1/subscriptions/2` reports `periodsPaid 3/3`, `chargeState completed`, and `/v1/due` is empty. The keeper made no further charge attempts.

Superseded deployment (had the auth bug D-009): `CDT3TZ4W…65F3`.

## Open items for the developer
- Confirm the product name (working name: Standing).
- Deployment accounts for the live demo (Vercel / Render / Fly): TBD.
- Public GitHub repository: to be created (`gh` is logged in as the developer's account).
