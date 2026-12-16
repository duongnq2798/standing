# PROJECT STATUS

_Last updated: 2026-12-16 (afternoon)_

## Product: Standing (working name) — recurring stablecoin billing on Stellar
Pivoted on 2026-12-16 from per-invoice muxed addresses (see `DECISIONS.md` D-008).

| Area | Status |
|---|---|
| DoraHacks registration | ✅ registered 2026-12-12 |
| Research (rules, ecosystem, competitors, past winners, design, README) | ✅ `docs/*.md` |
| Billing contract (`contracts/billing`) | ✅ 17 unit tests incl. an invariant test and the shared-allowance tests (D-011, D-013); clippy clean |
| Testnet deployment | ✅ `CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV` (redeployed 2026-12-16 with the D-013 fix) |
| Real on-chain flow (create plan → subscribe → early charge rejected → charge → cancel → charge rejected; past-the-cap charge rejected; failed charge → past due → recovery) | ✅ see `README.md` |
| Generated TS client (`packages/billing-client`) | ✅ builds against stellar-sdk 17.4 |
| `packages/core` (event decoding, projections: status, due list, charge state, MRR; state from contract storage) | ✅ 22 tests on real testnet events and storage entries |
| Hosted deployment (Vercel: static web + `/v1/*` read API over contract storage, "Send this charge", daily cron) | ✅ https://standing-billing.vercel.app (D-014); daily cron signed by the testnet keeper key in Vercel's secret environment |
| Keeper / indexer (`apps/keeper`: event sync with cursor + gap detection, due-charge loop, REST, SSE, HMAC webhooks) | ✅ 14 tests; charges, failures and retries on testnet |
| Landing page design (`design/final`, B + A + C) | ✅ taste-skill gate PASS |
| Web app (`apps/web`: landing, subscribe, merchant dashboard, my subscriptions, limits) | ✅ 26 unit tests; 19 Playwright tests (axe at 390/768/1440, hold button in the first phone screen, full testnet flow); Lighthouse mobile 97–100 on app screens |
| README | ✅ with the evidence table for the current deployment |
| Public repository | ✅ https://github.com/duongnq2798/standing (Vercel deploys every push to `main`) |
| One-command demo (`pnpm demo`) | ✅ checked from a fresh clone: install, build, keeper and app start, 20 events indexed |
| Playwright | ✅ 22 tests: axe on 6 pages at 390/768/1440 (also run against the hosted site), hold-button safety, real testnet flow |
| Submission text | ✅ draft in `docs/SUBMISSION.md` |
| Video, submitting on DoraHacks | ⏳ |

## Testnet evidence, current deployment (contract `CAYUZGTE…3WIV`)
The full table, with every transaction, is in `README.md` (section "On-chain evidence").

## Testnet evidence, second deployment (contract `CACOYEDJXWLT6GHW3UTT2WZJ7A5YPPSI5NUOD5GFH6P7IE4HHRK7ACDO`, superseded by D-013)
| Step | Tx |
|---|---|
| create_plan #1 (1 XLM / 60 s) and #2 (5 XLM / 30 days) by the merchant | https://stellar.expert/explorer/testnet/tx/d3d116b37333c35889313fa35b72975560eeda016d1b5b819bd7d24c550bcc15 · https://stellar.expert/explorer/testnet/tx/5ef609cb73ff2d640a08318f9343216840edcadc5cf7eb30f7d1640ed14c38a9 |
| shared allowance: alice subscribes to #2 (allowance 55 XLM) | https://stellar.expert/explorer/testnet/tx/3215a34b89b362ecc6af3640e2126ce91487f27360681e8894b34cb83b3afd7f |
| … and to #1 (allowance 57 XLM, the first share kept) | https://stellar.expert/explorer/testnet/tx/52bd8e844894e0c3f1732f75b99f06f8f724a8505d1012fa447d6162b7d67c05 |
| … cancels the second (allowance back to 55 XLM) | https://stellar.expert/explorer/testnet/tx/063570b435559ed008adbc9305658f3e5e38b2845235cfbd64fab50891e7f8f4 |
| subscribe #3 through the web app (Playwright test wallet, 3 periods) | https://stellar.expert/explorer/testnet/tx/4db96c72591a0ddf3079b7724a18cf6a5dc2d1d5f1f0257e2dbe3ddadf087c94 |
| the keeper charges period 2 on its own (source `GDMS…M7QA`) | https://stellar.expert/explorer/testnet/tx/972b11bbda49107d05968c4bafc1b2af3c15668ba8d38a6c8d267e10e48e011a |
| cancel #3 through the web app | https://stellar.expert/explorer/testnet/tx/e88f360359de0e322a4582584924b79549a4d643e45c4ccc6f95d183f9358734 |
| charge #3 after cancel → `Error(Contract, #4) SubscriptionCancelled` | rejected in simulation (no tx) |
| charge #1 before its next period → `Error(Contract, #5) NotDue` | rejected in simulation (no tx) |

After the run, alice's allowance to the contract is 55 XLM: exactly what subscription #1 can still take. This deployment lacks the D-013 check (a finished subscription could still be charged from a shared allowance); no subscription on it reached that state.

## Testnet evidence, first deployment (contract `CC3GLBPG…LHLC`, superseded by D-011)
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
