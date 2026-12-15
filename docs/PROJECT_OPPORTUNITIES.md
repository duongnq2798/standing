# PROJECT OPPORTUNITIES — weighted scoring

> Planning document, written 2026-12-12 (before the submission period).
> Internal selection model, **not** the official judging formula.

Weights: Working-product feasibility 25% · Innovation 25% · Market fit 25% · Code quality / implementation feasibility 15% · Post-hackathon growth 10%. Scores 1–10.

| # | Opportunity | WP | Innov | Market | Code/Feas | Growth | **Weighted** |
|---|---|---|---|---|---|---|---|
| A | **Per-invoice deposit addresses + self-reconciling checkout on CAP-84 muxed contract (W) addresses** | 8 | 9 | 8 | 8 | 8 | **8.25** |
| E | Multi-oracle price guard (median, staleness, deviation) | 8 | 4 | 7 | 8 | 5 | 6.45 |
| B | Agent smart-account wallet with daily budget + merchant allowlist | 8 | 4 | 6 | 7 | 5 | 6.05 |
| F | Stablecoin payroll / contractor payouts (SEA angle) | 8 | 3 | 6 | 8 | 5 | 5.95 |
| C | x402 / MPP agent-payments explorer | 7 | 6 | 4 | 7 | 4 | 5.70 |
| G | Quantum-safe smart account (ML-DSA, P30) | 6 | 8 | 3 | 6 | 4 | 5.55 |
| D | Borrow against tokenized RWAs (Blend/Templar) | 4 | 6 | 6 | 4 | 6 | 5.20 |

## Per-opportunity notes

**A — Muxed deposit addresses.**
- *User problem:* merchants, exchanges and platforms that accept stablecoins on Stellar must match each payment to an order. Today that is memo-based. Payers forget memos (support pages at MoonPay, Kraken, LOBSTR; SDF built SEP-29 for it). Contract/passkey wallets and agents paying via SAC `transfer` **cannot attach a memo at all**.
- *Stellar relevance:* uses a three-week-old protocol feature (CAP-84) that no surveyed product uses yet. Organizers list it as a "spicy" idea.
- *Feasibility:* one small Soroban contract (treasury vault) + event indexer + invoice state machine + dashboard/checkout. All testable on testnet today.
- *Risks:* wallet support for W is unverified → app builds the tx itself; CLI path always works. The receiving contract cannot see the mux id → reconciliation is off-chain but **independently re-derivable from public events** (ship a verifier).
- *Growth:* merchant gateways, invoicing, exchanges/custodians, marketplaces, agent services billing by invoice. Natural SaaS / API model.

**E — Oracle guard.** Proven need (YieldBlox ≈$10M exploit) but Alula and `safe-oracle` already cover the core. Backend-only → weak demo.

**B — Agent budgets.** Crowded (Agent Card, Policywright, Fortexa, OZ `spending_limit`, summit runner-up). OZ 0.8 pins soroban-sdk ^28.

**F — Payroll.** Saturated (PayZoll, Bitwage, Airtm). No USDC→VND anchor to finish the story.

**C — x402/MPP explorer.** Open niche but low real volume on Stellar; audience mostly builders.

**G — ML-DSA account.** Novel cryptography, weak near-term market; post-quantum demand is speculative for a 2-week build.

**D — RWA borrowing.** Already live (Templar ~$26–30M TVL); assets permissioned/KYC-gated → hollow testnet demo.

Decision and rationale: `PROJECT_SELECTION.md`.
