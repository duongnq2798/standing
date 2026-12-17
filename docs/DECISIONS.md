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

## D-011 — The token allowance is shared; subscribe adds to it, cancel removes one share (2026-12-16)

**Problem.** A SEP-41 allowance is one number per (subscriber, spender). The first deployment (`CC3GLBPG…LHLC`) set it to the new subscription's cap on every `subscribe` and to 0 on every subscriber `cancel`. With two subscriptions in the same token, the second `subscribe` overwrote what the first could still take, and cancelling either one left the other unable to charge. The dashboard showed it: subscriber alice's real allowance on chain was 0 while the indexer reported 3.00 XLM.

**Fix.**
- `subscribe` reads the current allowance and approves `current + amount × cycles`.
- `cancel(caller, id, live_until_ledger)` by the subscriber approves `current − amount × (cycles − periods_paid)`, floored at 0, with expiry 0 when nothing remains. The merchant's cancel cannot change the allowance (it needs the subscriber's signature). Leftover allowance is still bounded by each subscription's own period accounting.
- Clients pass the network's furthest expiry, since the expiry applies to the shared allowance.
- The indexer's `allowance` is now per subscription: the approved cap minus its charges, 0 once cancelled.

**Evidence.** New test `two_subscriptions_share_one_allowance_without_clobbering` (15 contract tests). Redeployed as `CACOYEDJXWLT6GHW3UTT2WZJ7A5YPPSI5NUOD5GFH6P7IE4HHRK7ACDO`. On testnet, alice's allowance went 55 → 57 → 55 XLM across two subscribes and one cancel (txs in `PROJECT_STATUS.md`).

**Cost if wrong.** A subscribe whose allowance changes between simulation and submission (a charge lands in between) fails its auth check and must be retried; nothing is lost.

## D-012 — Web app shape: static landing plus a single-page app under /app (2026-12-16)

**Decision.**
- `/` serves the approved landing (`design/final`, gate PASS) unchanged as a static file. Its fonts are self-hosted now, and its actions lead into the app.
- `/app/*` is a React 19 + Vite + Tailwind v4 single-page app with three screens: subscribe (`/app/subscribe/:plan`), the merchant dashboard (`/app/merchant`) and the subscriber's list (`/app/me`), plus `/app/limits`.
- Reads come from the keeper (REST + SSE). Writes are signed in Freighter (renamed Varial in late 2026; the app says Varial since 2026-12-17).
- The Stellar SDK and the contract client load only on intent (signing, reading the chain directly), so first-load JS is about 135 kB gzip.
- Any account's dashboard can be read with `?account=G…`, without a wallet, so judges can tour without installing a wallet.

**Why.** Rebuilding the landing in React would re-open a design that already passed its gate. The app screens need state, signing and live data, which the static kit does not give.

**Cost if wrong.** Two style systems, the kit's for the landing and Tailwind tokens for the app. Both use the same palette and fonts.

## D-013 — A charge past the allowed periods is refused by the contract (2026-12-16)

**Problem.** D-011 made the token allowance shared across a subscriber's subscriptions. Before that, the allowance was the only thing stopping a subscription after its last allowed period. `charge` never compared `periods_paid` with `cycles`. Once the allowance was shared, a subscription that had used all its periods could still be charged, and the money came out of another subscription's share. Found while writing the security review, before anyone else used the deployment.

**Fix.**
- `charge` and `credit_period` refuse with a new error, `#13 SubscriptionComplete`, once `periods_paid >= cycles`.
- `is_due` reports false for a finished subscription.
- Credited periods count toward the cap.

**Evidence.**
- Two new tests (17 contract tests in all). One older test had relied on charging past `cycles` to exhaust the allowance; it now revokes the allowance instead.
- Redeployed as `CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV`.
- On testnet, a third charge on a 2-period subscription was refused with `#13`, and the other subscription's 55 XLM stayed in place. The same run also recorded a failed charge and its recovery. Transactions are in `README.md`.

**Cost if wrong.** None to users: the check only removes charges no customer agreed to. Clients map `#13` to "Every period this subscription allowed has been paid".

## D-014 — The hosted site reads contract storage, not an event index (2026-12-16)

**Problem.** The keeper is a long-running process with a SQLite file. Vercel runs short functions with no disk that lasts. The testnet RPC keeps events for about 7 days, so a function cannot rebuild the state from events after a week.

**Decision.**
- The hosted `/v1/*` API reads the current plans and subscriptions from contract storage (`getLedgerEntries`) on each request, cached for 4 seconds. The RPC's recent events add charge history and the live feed.
- The web app polls this API every 8 seconds when built with `VITE_LIVE=poll`.
- Due charges are sent from the merchant dashboard ("Send this charge"), by anyone, signed in their own wallet. A daily Vercel Cron (`/api/cron`) can also charge, but only with a keeper key in the server's environment.
- The keeper stays the full indexer for local runs, webhooks and the demo video.

**Cost if wrong.**
- Charge history older than 7 days does not show on the hosted site. Subscription counts and periods paid always come from storage, so they stay right. "Collected so far" is labelled as the last 7 days.
- Each read is about 4 RPC calls, so the hosted site depends on the public testnet RPC.
- An entry whose storage lifetime ran out would disappear from the hosted view. The contract extends an entry to about 120 days each time it writes that entry, so active subscriptions stay alive. A plan entry is written only when it is created or archived, so a plan left untouched for 120 days needs its TTL extended (anyone can, with `stellar contract extend`). This also matters for charging, not only for the hosted view.
