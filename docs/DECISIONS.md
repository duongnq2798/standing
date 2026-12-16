# DECISIONS LOG

> Started 2026-12-12 (before the submission period). Newest last.

### D-001 · 2026-12-12 · No product code before the submission period
Rules: "Only work done during the submission period is scored." Product code, contract code and the git repository start at or after **2026-12-14 23:00 UTC+7**. Before that: research, planning docs, toolchain setup and throw-away feasibility spikes in a scratch folder outside the repo.

### D-002 · 2026-12-12 · Project direction: per-invoice muxed deposit addresses (working name "Pigeonhole")
Highest weighted score (8.25) in `PROJECT_OPPORTUNITIES.md`. Uses CAP-84 (Protocol 30), which has no surveyed merchant use, for a documented pain (memo loss; memo-less contract-wallet payments).

### D-003 · 2026-12-12 · Feasibility spike passed on testnet
Throw-away CLI test (scratch folder, not part of the product): SAC `transfer` of native XLM to `W…` (USDC testnet SAC + id 424242) succeeded. Event:
`topics = ["transfer", from G…, to C…, "native"]`, `data = {amount: 1234567, to_muxed_id: 424242}`.
Tx: https://stellar.expert/explorer/testnet/tx/6bc9d78c175f8f75948f251e9dc2db91eb6c13e910e2313545135bc3df006c0d
Consequence: SAC events have **4 topics** (4th = asset name), so the `getEvents` filter is `["transfer","*",<vault C>,"*"]`. This pre-period spike is **not** submission evidence; fresh evidence comes from the real product.

### D-004 · 2026-12-12 · Stack
- Contracts: Rust, **soroban-sdk 30.0.0**, `wasm32v1-none`, Stellar CLI 30.0.1. **No OpenZeppelin crates** on the critical path (OZ v0.8 requires soroban-sdk ^28). Minimal hand-written owner auth, fully tested.
- Off-chain: TypeScript, Node ≥ 22.12, pnpm workspace, `@stellar/stellar-sdk` 17.4.x, **`node:sqlite`** (built in, no native build on Windows), Vitest.
- Web: React + Vite, `@creit.tech/stellar-wallets-kit` 2.x for signing. Avoid MPP (`@stellar/mpp` peer-depends on stellar-sdk ^15).

### D-005 · 2026-12-12 · Network: testnet only
Testnet is allowed by the rules, and the contracts and kits are unaudited. No mainnet funds.

### D-006 · 2026-12-12 · Self-serve demo asset
Judges cannot easily get testnet USDC (Circle faucet is manual). The demo script issues a testnet demo stablecoin and its SAC, and funds the payer automatically. Real testnet USDC (`CBIELTK6…DAMA`) is also supported as a configured asset.

### D-007 · 2026-12-12 · Reconciliation honesty
The vault cannot observe mux ids on-chain, so invoice status is computed off-chain from public events. Mitigation: ship a standalone verifier that recomputes status from RPC alone. The README states this plainly.

### D-008 · 2026-12-16 · Pivot: from per-invoice W addresses to recurring stablecoin billing
**Why:** after submissions opened, at least nine Full Orbit entries do per-invoice or per-customer W addresses (Lodgement, MuxFlow, Quay, memoless, inlet, Doorbell, Vire, BellVault, AegisPQ — repos created 2026-12-14/15). Lodgement already has a live app, a video and 57 tests. Innovation (25 pts) is judged against existing work, so that direction would start behind.
**What:** "Standing" (working name) — non-custodial recurring billing. A merchant publishes a fixed-price plan; a customer subscribes with one signature (capped SEP-41 allowance + first charge); anyone can trigger each due charge; the contract enforces at most one period per period, fixed prices, cancel-anytime with allowance revocation, and recorded failures.
**Evidence of space:** GitHub search for repos created since 2026-12-01 found no Stellar subscription/recurring/billing repos. Prior art outside the hackathon: FlowPay (testnet project), Cadence (vendor site, unverified claims), Stripe stablecoin subscriptions (Base/Polygon only, not Stellar). Stripe is not available to merchants in Vietnam and many emerging markets.
**Decided by:** the developer, 2026-12-16 (chose the recommended option).
**Consequence:** the vault contract from 2026-12-16 morning was removed (still in git history, commit `1b0670c`). Muxed addresses survive as the manual-payment fallback (`credit_period`).

### D-009 · 2026-12-16 · Allowance expiry is a client argument
First on-chain `subscribe` failed with `Error(Auth, InvalidAction)`. The contract computed `live_until = max_live_until_ledger()` itself; that value changes between simulation and execution, and the subscriber's signature covers the nested `approve` arguments. Unit tests with `mock_all_auths` could not catch it. Fix: `subscribe(..., live_until_ledger)` is chosen by the client; `cancel` zeroes the allowance with a constant expiry `0`. Lesson recorded: every flow must also be exercised on testnet with real signatures.

## D-010 — Design direction: concept B as base, plus parts of A and C (2026-12-16)

**Decision.** The web uses round-2 concept B ("the merchant's desk": light, Host Grotesk + JetBrains Mono, biro-blue accent, merchant dashboard as the hero) as its base. Two parts come from the other concepts:
- from concept A: the capped subscribe screen and the subscriber's "my subscriptions" view with cancel;
- from concept C: each contract rule paired with its exact error (`#5 NotDue`, `#4 SubscriptionCancelled`, `#6 RetryTooSoon`).

**Why.** B reads most like a real product, and its hero shows real testnet data. It also covers the full judging journey: evidence with rejections, guarantees, and a FAQ on fees and limits. Its light tone suits money. A's main strength is the cap; C's is the error mapping.

**Process.** Round 1 (hand-made metaphor comps) was rejected. Round 2 was built by three parallel taste-skill subagents. The full process is distilled into the private repo `design-playbook`.

**Cost if wrong.** Mostly copy and layout, since the tokens are re-derived in the app build.
