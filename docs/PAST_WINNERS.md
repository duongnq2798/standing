# PAST WINNERS: what won earlier Stellar (and comparable) hackathons

> **Research written 2026-12-16.** Goal: learn what separated 1st place from
> the rest in earlier Stellar hackathons, and turn that into a checklist for
> our project (per-invoice deposit addresses using Protocol 30 / CAP-84 muxed
> contract `W…` addresses, a Soroban vault, an event indexer, checkout and
> dashboard).
>
> **Method and limits.**
> - DoraHacks winner and BUIDL pages returned HTTP 405 to automated fetching,
>   so they were **not read directly**. Winner lists come from (a) DoraHacks
>   page titles/snippets surfaced by web search, (b) StellarLight
>   (https://stellarlight.xyz/hackathons), a directory that syncs DoraHacks'
>   winner API and links each winner's GitHub, and (c) primary recaps (SDF blog,
>   Rise In blog, Stellar dev-meeting notes, Colosseum blog).
> - READMEs were read through GitHub's web pages. Star/commit counts are
>   whatever GitHub showed on 2026-12-16.
> - **Confidence labels:** **[Confirmed]** = two or more independent sources, or
>   a primary organizer source. **[Single source]** = one secondary source
>   only. **[Unconfirmed]** = mentioned, but placement or name not verifiable.
> - No winner here is invented. Where a name or placement could not be pinned
>   down, it is marked as such.

---

## 0. The headline finding (read this first)

**Our core idea is no longer unique inside this hackathon.** StellarLight's
Full Orbit page (https://stellarlight.xyz/hackathons/stellar-hacks-full-orbit,
172 builds listed on 2026-12-16) shows that several submissions already use
CAP-84 `W…` addresses for invoice routing and reconciliation. The closest ones:

| Submission | What it claims | Demo / video / tests (from README) | Link |
|---|---|---|---|
| **Lodgement** | A `W…` address per invoice, made from the treasury contract ID plus the invoice number. A Postgres indexer books `to_muxed_id` credits. Treasury has an operator refund key with a daily cap set by the owner | Live app (lodgement.vercel.app), a **2:58 YouTube film**, 44 app tests and 13 contract tests in CI, a table of testnet transactions as evidence, an honest limits section | https://github.com/senga-alt/lodgement |
| **MuxFlow** | Soroban treasury that issues deterministic `W…` invoice addresses. Two settlement paths (direct `W` transfer, or an atomic `pay_invoice` call). Idle funds go to Blend testnet for yield. Counter POS, QR standee, webhooks | Testnet contract IDs and transaction hashes, 16 contract tests, 22 SDK tests. **No hosted demo or video** | https://github.com/Candra0x6/muxflow |
| **Quay** | USDC business accounts. Each *customer* gets a personal `W…` deposit address, and a watcher credits payments | quay-client.vercel.app, no tests described | https://github.com/Quay-prd/quay-client |
| OrbitGuard (×2), BellVault, BellGuard | `W…` routing used for treasury, custody, multi-tenant billing or agent vaults | not checked in depth | see the StellarLight Full Orbit page |
| OrbitReceipt, SettleLink, WarungSplit | Invoice reconciliation using memos (the problem we solve, solved the old way) | not checked in depth | see the StellarLight Full Orbit page |

The statement in `COMPETITOR_ANALYSIS.md` that no project uses `W` addresses
for merchants/invoices was true for *prior art* on 2026-12-12. It is **not true
inside Full Orbit**. Judges score innovation against what else they see, so
"per-invoice `W` address" alone will not read as novel. **Lodgement is the
benchmark to beat.** It already has a live URL, a short film, tests in CI and
an evidence table. (StellarLight noted that 48 more entries were hidden on the
page, so this list may be incomplete. Re-check the page before submitting.)

---

## 1. Previous "Stellar Hacks" events (SDF on DoraHacks, online, ~2–3 weeks)

### 1.1 Stellar Hacks: Agents (x402 / Stripe MPP). Mar 30 – Apr 13 2026, $10k, ~591 hackers, 258 submissions
Sources: DoraHacks winner page title/snippet (https://dorahacks.io/hackathon/stellar-agents-x402-stripe-mpp/winner)
and StellarLight (https://stellarlight.xyz/hackathons/stellar-agents-x402-stripe-mpp). **[Confirmed]**

| Place | Project | One-liner | Repo |
|---|---|---|---|
| **1st** | **Cards402.com** (Ash Francis) | Wallets for AI agents with spend management, plus instant virtual Visa cards paid in USDC/XLM | https://github.com/CTX-com/Cards402 |
| 2nd | clevercon (Bosun) | Agent marketplace. Soroban holds USDC in escrow and enforces budgets, and agents pay through x402/MPP | https://github.com/Bosun-Josh121/clevercon |
| 3rd | RenderGate (tantk) | Headless-browser rendering for agents, paid per render via x402 | https://github.com/tantk/rendergate |
| 4th | x402-mcp-stellar-template | Drop-in x402 middleware for Node and Python | https://github.com/ffarinas/x402-mcp-stellar-template |
| 5th | TollPay (Raj Karia) | Per-call USDC billing for MCP servers | https://github.com/rajkaria/toll |

**Cards402, 1st place (deep dive).** README read on 2026-12-16:
- *What and who:* An agent pays USDC or XLM on Stellar and gets a Visa card
  number in about 33 seconds. Operators (the people running agents) manage the
  agents from a dashboard and issue claim codes.
- *Stellar features:* A Rust **Soroban contract that receives payments and emits
  events**, a backend **Soroban event watcher** that indexes them, an order
  state machine, and a policy engine (spend limits, approvals, time windows).
  The README says the contract is deployed **on mainnet**.
- *Completeness:* A **real product on a real domain** (cards402.com,
  api.cards402.com). It has an npm package with CLI and MCP server
  (`npx cards402 onboard`), a docs site, `llms.txt` and `skill.md`, and an
  operator dashboard. The README reports **~1,200 tests** (1,038 backend, 57
  web, 114 SDK). CI runs typecheck, lint, Semgrep, gitleaks and Playwright E2E,
  and there are 353 commits. Weakness: fulfillment runs in a private service,
  so the full pipeline cannot be rebuilt from the repo.
- *Why it likely won:* It is the **only entry in a crowded agent field that
  actually delivers a real-world outcome** (a usable Visa card), and it is
  live on mainnet. It also has production-grade engineering hygiene. The
  architecture (Soroban contract emits payment events → indexer → state
  machine → dashboard) is **almost exactly our architecture**, which shows the
  pattern scores well when it is live and complete.
- *Builder pattern:* Ash Francis also won **1st at the Scaffold Stellar
  Hackathon** with Splicers (see 1.4), and Chickenz.io (github.com/ashfrancis)
  is listed among the ZK Gaming winners. He is a **repeat winner** whose
  entries are always deployed, documented and tested.

### 1.2 Stellar Hacks: Real-World ZK. Jun 15 – Jul 3 2026, $10k, ~678 hackers, 339 submissions
Source: StellarLight (https://stellarlight.xyz/hackathons/stellar-hacks-zk).
Places 2–5 also appear in the DoraHacks winner-page snippet. 1st place appears
only on StellarLight. **[Confirmed for 2–5; 1st Single source]**

| Place | Project | Prize | One-liner | Repo |
|---|---|---|---|---|
| **1st** | **Wraith** | $5,000 | Shielded multi-asset pool with confidential payments, a ZK dark-pool DEX and a trust-minimized Ethereum Sepolia→Stellar bridge | https://github.com/poki-tcg/wraith |
| 2nd | ANCHORSHIELD | $2,000 | ZK proofs of KYC, sanctions and eligibility, issued as a wallet-bound credential | https://github.com/Ridwannurudeen/anchorshield |
| 3rd | Umbra Wallet | $1,250 | Confidential wallet with an auditor key | https://github.com/abaresks24/umbra |
| 4th | zkProofofReserve | $1,000 | Issuer solvency proofs | https://github.com/aarav1656/zkpos |
| 5th | Tukar | $750 | Private cross-border remittance | https://github.com/PugarHuda/tukar |

**Wraith, 1st place.** Testnet only, with **no live demo URL and no video in the
README**. Even so, it won by a wide margin (it took half the pool). Why:
- **On-chain evidence for every claim.** The README lists the pool contract ID
  and gives a transaction link for each of six flows. It also includes
  **negative tests that ran on-chain**: a tampered proof is rejected and a
  replayed nullifier is rejected. `DEPLOYMENT.md` has a one-command
  reproduction.
- **Uses the newest protocol features deeply.** It uses the BN254 and Poseidon2
  host functions (Protocol 25–26) and native BLS12-381 to verify Ethereum
  sync-committee signatures on-chain.
- **Spec-grade docs:** SPEC, SHARED (invariants), TOOLCHAIN (pinned versions),
  BRIDGE_SPEC, and honest labels on what is mocked.
- Lesson: **depth plus verifiable evidence beat a polished UI.**

### 1.3 Stellar Hacks: ZK Gaming. Feb 9–23 2026, $10k, 215 hackers, 97 submissions
Source: StellarLight (https://stellarlight.xyz/hackathons/stellar-hacks-zk-gaming).
Five winners are listed **without placements**. **[Single source; 1st place unconfirmed]**
Chickenz.io (Ash Francis), xray.games (live at xray.games), Stellar Poker
(coSNARKs, live demo), Cosmic Coders, Oppia zkArcade. The brief explicitly asked
for ZK used "as a real gameplay mechanic", not as a buzzword. That is a hint
that **SDF judges reward the new feature doing essential work**, not just being
present.

### 1.4 Scaffold Stellar Hackathon. Oct 27 – Nov 10 2025, $10k, 275 hackers, 63 submissions
Source: StellarLight (https://stellarlight.xyz/hackathons/scaffoldstellar). **[Single source]**

| Place | Project | Repo / demo |
|---|---|---|
| **1st** | **Splicers**: NFT creature game with drand randomness **verified on-chain via BLS12-381 (CAP-0059)** | https://github.com/AshFrancis/splicers · https://splicers.net |
| 2nd | No Loss Lottery | https://github.com/Teolhyn/no-loss-lottery |
| 3rd | Streamr: payment streams and recurring stablecoin subscriptions | https://github.com/sam-thetutor/streamr |
| 4th | SAMPLED | https://github.com/osas2211/sampled |
| 5th | Secureflow | https://github.com/Gbangbolaoluwagbemiga/SecureFlow-scaffold |

**Splicers, 1st place.** It was the most technically ambitious use of the newest
crypto primitive in the protocol (BLS12-381), deployed on testnet with a live
site. The repo has **AUDIT.md, SECURITY.md, TESTING.md, CONTRIBUTING.md**, an
end-to-end BLS test against live drand data, Husky hooks, linting, a Pages
deploy workflow, and a troubleshooting section. Note that the payments entry
(Streamr) placed 3rd, behind the protocol-showcase entry.

### 1.5 Stellar Hacks: KALE x Reflector. Aug 18 – Sep 8 2025, $12k, 161 hackers, 46 submissions
Source: StellarLight (https://stellarlight.xyz/hackathons/stellar-hacks-kale-reflector). **[Single source]**
**1st: xbid.ai**, a multi-LLM trading agent running delta-neutral strategies,
with a live site (https://xbid.ai, https://github.com/xbid-ai). Places 2–10
include Kale Farmers Market, Not Circle of Trust, Stratum (multisig) and
CouvePIX (a KALE wallet with Brazil PIX). Most top-10 entries had a **live
hosted demo**.

### 1.6 Stellar Hacks: Swaps and Vaults with PaltaLabs. Jul 14 – Aug 7 2025, $6k, 124 hackers, 26 submissions
Source: StellarLight (https://stellarlight.xyz/hackathons/stellar-hacks-paltalabs). **[Single source]**
**1st: DeFi Quest** (https://github.com/wmendes/soroswap-quests,
demo https://defi-quest-tau.vercel.app/). A newcomer onboarding flow: a
**passkey smart wallet**, gasless transactions via Launchtube, an airdrop, a
Soroswap swap and LP position, then a completion NFT. Testnet only, 21 commits,
no formal tests, and placeholder clone URLs in the README. It won on a **clear
user problem** (drop-off during onboarding) and a **smooth end-to-end flow**
that chained several sponsor tools. 2nd: Verbex (MCP agent over
Blend/Soroswap/DeFindex). 3rd: Soroswap Pro Trader.

### 1.7 Stellar Hacks: Blend. Jun 18 – Jul 7 2025, $6k, 136 hackers, 39 submissions
Sources: DoraHacks recap snippet (https://dorahacks.io/blog/events/stellar-blend-recap)
and StellarLight (https://stellarlight.xyz/hackathons/stellar-hacks-blend). **[Confirmed]**
- **1st ($3,000 XLM): Blend Pool Creator** (ELDEVODE). A wizard that deploys a
  Blend lending pool on testnet (https://github.com/ELDEVODE/blend-pool-creator,
  https://blend-pool-creator.vercel.app/). Small repo: 5 commits, no tests, and
  README inconsistencies. It won because it was **a tool the sponsor needed**
  (it lowered the barrier to pool creation, which is Blend's growth lever),
  shipped as a **working hosted demo**.
- 2nd ($2,000 XLM): Comet x Hoops Finance, a working backstop-swap UI (comet.hoops.finance).
- 3rd ($1,000 XLM): YieldBack.Cash, coupon bonds on Blend (video only). It went
  on to an SCF submission (https://communityfund.stellar.org/submissions/recxpzY006zBijPD1).
- Lesson: in small, sponsor-specific rounds, **"useful to the sponsor" plus
  "works when clicked"** beat code depth.

### 1.8 Stellar Build Better Hackathon. Mar 11–31 2025, $25k USDC, ~220 hackers, 83–84 projects
Sources: Odaily recap (https://www.odaily.news/en/post/5203570) and the
DoraHacks winner-page snippet. **[Confirmed]**
- **1st (12,000 USDC): PayZoll_Stellar.** "AI + blockchain" automated global
  payroll. PayZoll is a **multi-chain hackathon team** with entries on Pharos,
  Flow and VietBUIDL (hackquest.io) that ported its product to Stellar. It
  later applied to SCF as Stellar payout infrastructure (batch payouts,
  streaming, path payments, anchors)
  (https://communityfund.stellar.org/project/payzoll-v4g). The repo was not
  located, so completeness at judging is **unverified**.
- 2nd: StellarFinance (connects users with financial advisors). 3rd: Soroban
  to MCP Server + Policy Signers Playground.
- Lesson: a **business-shaped payments narrative** (payroll for real
  companies) from a team that had **already pitched it many times** won the
  largest Stellar Hacks pool.

---

## 2. Meridian (SDF flagship, in person)

### 2.1 HackMeridian 2026. Lisbon, Oct 25–26 2026, up to $30k (paid in XLM), 97 builds
Source: StellarLight, citing HackProof (https://stellarlight.xyz/hackathons/hackmeridian-2026).
SDF event page: https://meridian.stellar.org/hackmeridian. **[Single source for names]**
- **Judging criteria (published):** *Genesis track:* problem clarity, MVP
  quality, Stellar integration, potential for continued development. *Scale
  track:* milestones against pre-event goals, SCF eligibility, production
  readiness, ecosystem impact. **Judging is an async review of the demo video,
  pitch deck, GitHub repo and submission answers**, followed by live pitches
  from finalists.
- **1st: Alloy on Stellar** (Scale, https://github.com/0xDanomite/alloy-stellar).
  Multi-asset RWA fund tokens. **Live on mainnet** with contract IDs, launch
  transactions (including a *clawback drill* and a rebalance) recorded in
  `deployments/mainnet.json`, **SEP-0055 build attestations**, and a
  third-party bytecode verification. It has 44 contract tests (including a
  property test) and a **mainnet-fork test** against live oracle state. Docs
  include AGENTS.md and SKILL.md. It uses Reflector and RedStone oracles, SDEX
  path payments and Stellar Wallets Kit. Target users are named: wealth
  managers, banks and issuers. The pitch deck is linked, and there is no video.
- **1st: Nest** (https://github.com/ethan-r13n/nest). DeFi research plus an
  embedded agent, with execution only after wallet approval across Soroswap,
  Blend, DeFindex, Aquarius and XOXNO. Polish signals: a **"What works" table**
  separating implemented features from previews, an explicit safety model (the
  agent never signs), mainnet and testnet isolation, Biome, Knip, CI and
  Renovate.
- Runners-up: ZKross, TroqPay Private Yield (private B2B payments over DeFindex
  vault shares), BookerBob, 4ward.

### 2.2 HackMeridian 2025. Rio, Sep 15–16 2025, >400 builders, 110+ submissions
Source: SDF blog (https://stellar.org/blog/foundation-news/the-blueprint-at-meridian-2025). **[Confirmed]**
Open Innovation: **1st The Simple Fund**, 2nd 4Bridge, 3rd Stellar Forge.
Composability (35 teams building on Blend, Soroswap, DeFindex, KALE,
Reflector): **1st Lance**, 2nd Star Lends, 3rd Panorama Block. The SDF blog does
not describe the projects, and their details were not verified here.

---

## 3. Other Stellar events with published winners

### 3.1 Stellar Pro Hackathon Istanbul (Rise In). Sep 19–20 2026, $15k, 153 builders, 85 projects
Source: Rise In recap (https://www.risein.com/blog/stellar-pro-hackathon-153-builders-85-projects-and-a-path-to-enterprise). **[Confirmed, primary]**
- **Genesis 1st: Pera Wallet.** A smart wallet that brings Turkish lira onto
  Stellar through a **local anchor**, converts it to USDC, puts idle funds in
  **DeFindex vaults**, and caps **AI-agent spending with Soroban rules**. 2nd
  Plink (payment links into a Soroban escrow). 3rd StellarCard (agent cards
  with on-chain spend limits). 4th Payper (on-chain invoice hash against
  double financing).
- **Scale 1st: Pacta.** Escrow for medical-tourism payments. Cancellation terms
  are recorded *before* payment, refunds are computed transparently, and
  clinics are paid in lira via a **SEP-6 anchor**. 2nd Koul (conditional
  execution engine). 3rd Mono (anchor reliability scores).
- Pattern: **a specific vertical and a specific operational risk** (refunds,
  double financing, agent overspend), **connected to real fiat rails** (anchors).

### 3.2 APAC Stellar Hackathon (Rise In). May 13 – Jul 24 2026, up to $60k
Source: Rise In builder spotlight (https://www.risein.com/blog/builder-spotlight-from-hackathon-curiosity-to-building-olio-on-stellar). **[Confirmed, primary]**
- **1st, Payment & Consumer Application track: Olio.** Private USDC payments
  for freelancers, agencies and SMBs. A username, link or QR code replaces the
  public address, with "private by default, provable when needed" disclosure
  per transaction. It uses passkeys and MoneyGram on/off-ramps. Testnet at the
  time of judging.
- **The most actionable insight in this research.** Organizers spent **about a
  week checking that every demoed feature existed in the code**. Olio passed.
  Other teams' "integrations" turned out to be **mockups**. Organizers also
  credited Olio's design for **not looking generically AI-generated**.
- After the win, Olio's first SCF application was **rejected for lack of
  traction**. The team's plan is mainnet, then real users, then reapply.

### 3.3 Stellar Builder Summit, São Paulo. Jul 30 – Aug 6 2026, 12 placements across 6 tracks
Source: dev-meeting notes (https://developers.stellar.org/meetings/2026/08/13).
The notes say names were garbled in auto-captions. **[Single source; several names Unconfirmed]**
- Agentic Payments 1st: "StellarPay" (x402 + MPP Charge + MPP Channel behind one interface).
- Enterprise/RWA 1st: "QuietBook" (sealed-bid book-building for tokenized RWAs, atomic settlement).
- Anchors & Ramps, Regional Kits 1st: a Brazil PIX on/off-ramp kit with live quotes from competing anchors.
  2nd: Trustless Work's LatAm ramp kit.
- Emerging-Market Yield 1st: a BRL token that earns treasury yield **until a PIX payment fires** (name unconfirmed).
- Privacy 1st: a passkey privacy wallet with a shielded pool whose idle liquidity earns yield (name unconfirmed).
- CLI/Tooling 1st: "Stellar Memory".
- Pattern: **idle funds earning yield until they are paid out** won twice. That
  is the same idea as our vault, and it scored when tied to a real payment
  rail.

### 3.4 Consensus × EasyA 2024 Stellar hackathon
Source: SDF blog (https://stellar.org/blog/events/cash-to-defi-the-consensus-x-easya-2024-stellar-hackathon). **[Confirmed, primary]**
- **1st ($20k): DeFindexes** (Palta Labs). Savings accounts that wallets can
  offer, spread across DeFi protocols, with a **revenue share for wallets**. It
  later became the DeFindex product that is now used in other winners (Pera
  Wallet, TroqPay).
- 2nd: Global Rupee (e-INR stablecoin via the Onramp.money anchor). 3rd:
  RampMeDaddy (Telegram ramps). 5th: Lumen Finance (SMB invoice financing).
  SDF cited "innovation, impact, and design."

### 3.5 Other events (partial data)
- **Build on Stellar Philippines 2026** (Rise In): Champion AbotPera
  (low-connectivity payments), 1st runner-up PinkRaft, 2nd runner-up Axial,
  Best Use of Stellar Sobre and TyFi. Source: StellarLight's curated data
  citing bitpinas.com (https://github.com/Stellar-Light/stellarlight/pull/1853).
  BitPinas also reports the event produced **28 apps deployed on mainnet**
  (https://bitrss.com/stellar-philippines-and-rise-in-conclude-build-the-future-of-finance-hackathon-in-manila-218772).
  **[Single source for placements]**
- **Hack+ Alebrije CDMX 2026**: MañanaSeguro and GIBBOR listed as winners (same
  StellarLight PR, citing a BAF newsletter). Talos is called "one of the most
  polished" CDMX projects in the 2026-04-23 dev meeting. **[Single source]**
- **Stellar Agents dev-meeting highlights** (https://developers.stellar.org/meetings/2026/04/23):
  Stellar 8004, MPP Router (mainnet), Security Audit Agent, Mobile Agent
  Builder. These are explicitly *"standout submissions, not endorsements"*,
  **not placements**.
- **Stellar Community Fund:** no hackathon placements. Relevant takeaway: SCF
  rejects hackathon winners without traction (Olio). A win is the start of a
  funding path, not the end.

---

## 4. Contrast: payments winners on other chains

| Event | Payments winner | What it was | Source |
|---|---|---|---|
| Solana Breakout (Colosseum), 2025 | **CargoBill**, Stablecoins track 1st ($25k) | Stablecoin payments for **supply chains** (a B2B vertical) | https://blog.colosseum.com/announcing-the-winners-of-the-solana-breakout-hackathon/ |
| same | Decal (2nd), LocalPay (3rd), Xelio (4th) | Payments + loyalty; emerging-market payments; payments over SMS | same |
| Solana Cypherpunk (Colosseum), late 2025 | **MCPay**, Stablecoins track 1st ($25k) | Open payment infra linking MCP and x402 | https://blog.colosseum.com/announcing-the-winners-of-the-solana-cypherpunk-hackathon/ |
| same | Credible (2nd), Corbits (Infra 2nd) | Remittance rails to India; **x402 endpoint dashboard for merchants** | same |
| ETHGlobal New York 2025 | Swap Pay (winner, secondary source) | SDK to pay a merchant with any mix of wallet tokens | https://www.odaily.news/en/post/5205775 **[Single source]** |

The Colosseum posts do not publish rubrics. The winners were **vertical-specific
businesses** ("payments *for supply chains*", "remittance *to India*"), not
generic gateways.

---

## 5. Patterns: what distinguishes 1st place

1. **It is live and verifiable, not described.** Every 1st place we could
   inspect gave judges something to check: a hosted app (Cards402, Blend Pool
   Creator, DeFi Quest, Splicers, Alloy) and/or contract IDs plus a
   transaction link per flow (Wraith, Alloy). Organizers **do audit code
   against the demo** (APAC: a week of checks, mockups caught).
2. **The new protocol feature does essential work.** Splicers (BLS12-381) and
   Wraith (BN254/Poseidon2 + BLS) won by making the newest primitive
   load-bearing. In Full Orbit the newest primitive is CAP-84 `W` addresses,
   and many teams already use it. Using it is table stakes. **Showing what only
   `W` makes possible** is the differentiator.
3. **Evidence includes failure cases.** Wraith shows on-chain rejections
   (tampered proof, replay). Alloy shows a clawback drill. Showing what the
   system refuses is rare and persuasive.
4. **The engineering hygiene matches a production product.** The two most
   decisive 1st places (Cards402, Alloy) have large test suites, CI, security
   scanning, attested or reproducible builds, ARCHITECTURE/AGENTS docs and
   honest "what works" tables. (Small-pool sponsor rounds were won with less.)
5. **A specific user with a specific pain.** "Operators who need to give agents
   a Visa card", "wealth managers", "medical-tourism clinics refunding
   patients", "freelancers with many clients". Not "merchants" in general.
6. **Connection to the real world.** Mainnet (Cards402, Alloy), fiat via anchors
   (Pera, Pacta), real card networks (Cards402), or real oracles. Testnet-only
   1st places (Wraith, Splicers) compensated with exceptional technical depth.
7. **Fit with the sponsor's ecosystem.** Winners compose ecosystem pieces
   (DeFindex, Blend, Soroswap, Reflector, anchors, Wallets Kit, passkeys).
   Judges are SDF and ecosystem partners, and they reward work that grows
   Stellar's building blocks.
8. **Repeat builders win.** Ash Francis (2× 1st plus a ZK Gaming win) and
   PayZoll (a multi-chain circuit team). Their advantage is process: they ship
   complete, deployed and documented every time.
9. **Honesty reads as quality.** Nest, Lodgement and Wraith all label mocks,
   previews and limits explicitly. No winner we read oversold mainnet
   readiness.

---

## 6. Checklist: what to do differently for our project

**Originality (innovation, 25)**
- [ ] Re-scan the Full Orbit gallery (StellarLight page above, plus DoraHacks
  manually) and write a **"vs. Lodgement / MuxFlow / Quay" comparison** in the
  README. Name them. Judges will have seen them.
- [ ] Lead with something **only our design has**. Candidates to choose from:
  memo-less pay-in from **smart-account/passkey wallets and agents** (SAC
  `transfer` cannot carry a memo, demonstrated live); partial/over-payment and
  refund handling that is proven on-chain; webhook delivery with replay
  protection; a drop-in SDK/plugin for an existing checkout (e.g. a
  WooCommerce/Shopify-style hosted page); yield on idle balances **only if**
  it is real (MuxFlow already does Blend yield).
- [ ] Pick **one named vertical** and user (for example "SaaS/B2B invoices paid
  by agents and smart wallets", or "cross-border freelancers"). Avoid "all
  merchants".

**Working product (30)**
- [ ] Hosted checkout and dashboard on a public URL that a judge can complete
  in under 2 minutes with no setup (funded test wallet or a one-click Friendbot
  flow, as Lodgement does).
- [ ] One-command local run (`docker compose up` or `npm run demo`), tested
  from a fresh clone on a clean machine.
- [ ] Every UI feature is backed by real code. **No mocked integrations
  presented as real** (organizers check, as at APAC).

**On-chain evidence (judges check it)**
- [ ] An `EVIDENCE.md` / README table: contract IDs and a transaction link per
  flow (create invoice → pay to `W…` → indexer credit → sweep/withdraw →
  refund → partial payment → overpayment).
- [ ] **Negative cases on-chain:** a payment to an unknown or expired invoice
  ID, an unauthorized withdraw, a refund over the cap. Each one rejected, with
  a transaction link.
- [ ] Consider a small **mainnet** deployment (a few cents of USDC) for at least
  one flow. Both decisive 1st places (Cards402, Alloy) were on mainnet. Label
  it clearly if mainnet is not used.

**Code quality (20)**
- [ ] Contract unit tests plus indexer tests against recorded RPC fixtures plus
  one E2E (Playwright) through checkout. Put the counts in the README.
- [ ] CI badge (fmt, clippy, tests, typecheck, gitleaks). Pinned toolchain.
  `.env.example`. ARCHITECTURE.md. A "What works / What's mocked / Limits"
  table.
- [ ] Handle the **RPC event retention window (~7 days)** explicitly. Lodgement
  documents it as a limit, so turning it into a strength (persistent
  idempotent index, backfill, gap detection) is a differentiator.

**Market fit (25) and narrative**
- [ ] Use the demand evidence already collected (memo-loss support pages,
  SEP-29, Circle relying on address + memo) as the first 20 seconds of the
  video.
- [ ] A 2–3 minute video in the order **problem → live payment → on-chain proof
  → why only `W` → who pays us**. Lodgement already has a 2:58 film, so ours
  must be at least that good.
- [ ] A short pitch deck (HackMeridian judges explicitly review video + deck +
  repo + answers asynchronously).
- [ ] At least one piece of **user evidence**: one real merchant or developer
  conversation or quote, or a design partner. SCF later screens for traction.
- [ ] A visual design that does not look like a generic AI template (APAC
  organizers called this out).

---

## 7. Source index
- DoraHacks winner pages (not directly fetchable, 405): https://dorahacks.io/hackathon/stellar-agents-x402-stripe-mpp/winner · https://dorahacks.io/hackathon/stellar-hacks-zk/winner · https://dorahacks.io/hackathon/stellar-hacks-blend/winner · https://dorahacks.io/hackathon/build-on-stellar/winner · https://dorahacks.io/blog/events/stellar-blend-recap
- StellarLight hackathon directory: https://stellarlight.xyz/hackathons (event subpages cited inline) · data-provenance PR: https://github.com/Stellar-Light/stellarlight/pull/1853
- Stellar dev meetings: https://developers.stellar.org/meetings/2026/04/23 · https://developers.stellar.org/meetings/2026/08/13
- SDF blog: https://stellar.org/blog/foundation-news/the-blueprint-at-meridian-2025 · https://stellar.org/blog/events/cash-to-defi-the-consensus-x-easya-2024-stellar-hackathon
- Meridian: https://meridian.stellar.org/hackmeridian · https://meridian.stellar.org/sessions/hackmeridian-winners-circle
- Rise In: https://www.risein.com/blog/stellar-pro-hackathon-153-builders-85-projects-and-a-path-to-enterprise · https://www.risein.com/blog/builder-spotlight-from-hackathon-curiosity-to-building-olio-on-stellar
- Odaily (Build Better): https://www.odaily.news/en/post/5203570
- Colosseum: https://blog.colosseum.com/announcing-the-winners-of-the-solana-breakout-hackathon/ · https://blog.colosseum.com/announcing-the-winners-of-the-solana-cypherpunk-hackathon/
- Winner repos read: https://github.com/CTX-com/Cards402 · https://github.com/poki-tcg/wraith · https://github.com/AshFrancis/splicers · https://github.com/0xDanomite/alloy-stellar · https://github.com/ethan-r13n/nest · https://github.com/ELDEVODE/blend-pool-creator · https://github.com/wmendes/soroswap-quests
- Full Orbit competitors read: https://github.com/senga-alt/lodgement · https://github.com/Candra0x6/muxflow · https://github.com/Quay-prd/quay-client
