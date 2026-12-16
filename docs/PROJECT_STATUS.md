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
| `packages/core` (projections, event decoding) | ⏳ next |
| Keeper / indexer | ⏳ |
| Web (dashboard, subscribe page, customer portal) | ⏳ |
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

Superseded deployment (had the auth bug D-009): `CDT3TZ4W…65F3`.

## Open items for the developer
- Confirm the product name (working name: Standing).
- Deployment accounts for the live demo (Vercel / Render / Fly): TBD.
- Public GitHub repository: to be created (`gh` is logged in as the developer's account).
