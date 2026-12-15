# RESEARCH — Stellar Hacks: Full Orbit 2026

> Planning document. Written 2026-12-12, **before the submission period opens**
> (2026-12-14 23:00 UTC+7). It contains research only — no product code.
> Product code is written only inside the submission period (see "Compliance").

Sources were read directly from the official DoraHacks pages on 2026-12-12:
Details, Rules (last updated 2026-12-09), Resources and Ideas tabs of
https://dorahacks.io/hackathon/stellar-hacks-full-orbit.

---

## 1. Verified competition facts

| Item | Verified value | Source |
|---|---|---|
| Sponsor | Stellar Development Foundation (funds prizes) | Rules §1 |
| Organizer | Stellar Hacks team (judging, verification, payout) | Rules §1 |
| Platform | DoraHacks (not a sponsor) | Rules §1 |
| Pre-registration | opened 2026-12-10 23:00 UTC+7 | Details timeline |
| Submission opens | 2026-12-14 23:00 UTC+7 | Details timeline |
| Deadline | **2026-12-30 03:00 UTC+7** (= Dec 29, 20:00 UTC). DoraHacks countdown is the official clock; late submissions not accepted | Details timeline, Rules §2 |
| Prize pool | $10,000, paid in XLM at market rate on payout day | Rules §6 |
| Prizes | 1st $3,000 · 2nd $2,000 · 3rd $1,250 · 4th $1,000 · 5th $750 · 6th–10th $400 | Rules §6 |
| Theme | None required, no required tech | Details |
| Registered hackers | 279 (on 2026-12-12) | Details |

### Submission requirements (Details + Rules §4)
1. Public GitHub/GitLab/Bitbucket repo, full source, README covering *what it does, who it's for, how to run it*. **Unfinished or mocked parts must be disclosed.**
2. Runs on Stellar **testnet or mainnet**; include contract IDs or transaction hashes.
3. A "How to run" section (README or `AGENTS.md`) with setup, env vars (no secrets) and **one command that starts the demo**. A live link also works.
4. Demo video optional.

### Judging (Rules §5)
- Working product 30 · Innovation 25 · Market fit 25 · Code quality 20.
- Judges **clone, build and run** submissions and **check on-chain references**.
- "Claims the judges can't confirm count as not done."
- **Ties go to the higher Working product score.**
- Disqualifying: hidden/misleading content aimed at judges, fake or borrowed on-chain evidence, multiple accounts.
- Originality is judged **against what already exists**. Organizers list as overbuilt: shielded pools/mixers, x402 paywalls, agent registries/marketplaces, ZK KYC gates, proof-of-reserves demos, Battleship/poker clones.
- "A sharp, working 'mild' project beats an unfinished moonshot."

### Compliance-critical rules
- **"Only work done during the submission period is scored. Your repository as it stood at the deadline is what gets judged."** → No product code before 2026-12-14 23:00 UTC+7. Git history must start inside the window.
- Third-party code must be used within its license; no secrets/private keys in repo.
- Each project can win only one prize.

### Eligibility & payout (Rules §3, §7) — relevant to a solo entrant in Vietnam
- 18+, not in a comprehensively sanctioned region (Vietnam is not), not on sanctions lists, holding crypto must be legal where you live.
- Winner verification via **Didit**: government photo ID + live selfie + watchlist screening, within **14 days** of notice.
- Payee provides a Stellar address they control (exchange address needs the correct memo) and tax form (W-8BEN for non-US persons).
- **Open item for the developer:** confirm personally that receiving XLM is permissible for you and keep ID ready.

---

## 2. Verified platform versions (Resources tab)

- Mainnet and testnet both run **Protocol 30 "Bell"**.
- **Stellar CLI 30.0.1**, **soroban-sdk 30.0.0**, **@stellar/stellar-sdk 17.4.0**, Node ≥ 22.12.
- Canonical list: https://developers.stellar.org/docs/networks/software-versions

Local environment checked 2026-12-12: Rust 1.99.1 (MSVC), targets `wasm32v1-none` + `wasm32-unknown-unknown`, Stellar CLI 30.0.1 installed from the official GitHub release, Node 24.12.

---

## 3. What shipped on Stellar in 2026 (research map)

| Area | Shipped | Notes from organizers |
|---|---|---|
| Protocol | P25 X-Ray (BN254/Poseidon), P26 Yardstick (contracts create trustlines/accounts, TTL control), P27 Zipper (**delegated auth for smart accounts**), P28 Adapter (faster ledgers, fleet upgrades, sparse maps), P30 Bell (**muxed contract addresses**, ML-DSA post-quantum sig verify, ms timestamps) | |
| Smart accounts | Smart Account Kit (passkeys, multi-signer, spending-limit policies), OZ Relayer (sponsored fees) | Kits **not yet publicly audited** → testnet / small value |
| Agent payments | x402 (+ facilitator), MPP (one-off + streaming over payment channels), Stellar CLI agent commands | Live on mainnet |
| Stablecoins | USDC, EURC, PYUSD, USDT0, USDe, MGUSD, YLDS | Some assets allowlisted / clawback — check flags + issuer |
| Cross-chain | Circle CCTP (works on testnet), LayerZero (testnet endpoint), Axelar; USDT0 via LayerZero mainnet-only | |
| Oracles | Reflector, RedStone, Chainlink, Pyth (mainnet + testnet addresses) | "Never trust a single price feed" |
| Privacy/ZK | OZ Confidential Tokens (audited lib), Private Payments preview, Noir/UltraHonk + RISC Zero + Groth16 verifiers | Mostly testnet previews |
| DeFi | Blend v2.1, Soroswap, DeFindex, Aquarius, Curve, AXIS, Zenex, Templar Precept, XOXNO | |
| Tooling | Scaffold Stellar, OZ Contracts v0.8, Stellar Registry, RPC `queryEvents` (beta), fuzzing guide, Raven MCP, Stellar Skills | |
| Wallets | Stellar Wallets Kit; Freighter → **Varial**; MetaMask has Stellar as default network | |
| Scale | RWA ≈ $785M → >$5B; monthly payment volume $1.8B (Jan) → $18.5B (Oct) | Organizer-stated figures |

## 4. Organizer idea list (for reference — prompts, not requirements)

- Mild: multi-oracle price guard · CCTP deposit-from-any-chain · passkey + sponsored fees · x402 in EURC/USDT0 · Registry verified-source badge
- Medium: agent wallet with real limits · CLI checkout plugin (x402/MPP) · borrow against tokenized RWAs · agent payments dashboard · yield router
- Spicy: quantum-safe (ML-DSA) account · confidential token wallet · fleet upgrade factory · **muxed contract addresses: one contract, a million deposit addresses**
- Wild: new market (prediction/options/CDP stablecoin) · pay-per-token inference over MPP · cross-chain treasury agent

Ecosystem and competitor research: see `STELLAR_ECOSYSTEM_ANALYSIS.md` and `COMPETITOR_ANALYSIS.md`.
