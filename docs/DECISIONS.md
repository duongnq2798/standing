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
