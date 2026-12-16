# README research for Pigeonhole

**Research written 2026-12-16**

Goal: a README (plus an `AGENTS.md`) that lets a Stellar Hacks: Full Orbit judge understand Pigeonhole quickly, run it with one command, and check our on-chain claims, without having to trust us.

Method: I read the actual README files of the repos listed below (raw GitHub or the repo page), the Make a README guide, GitHub's README docs, Diátaxis and agents.md, plus three Stellar hackathon-winning repos. Quotes are 15 words or fewer. They came through a page-fetch tool, so spot-check one before you reuse it verbatim.

Note: `raw.githubusercontent.com/stellar/scaffold-stellar/main/README.md` returned 404. The README was read at `github.com/theahaco/scaffold-stellar`.

---

## 0. What the README must do for these judges

Source: `docs/RESEARCH.md` (the rules summary in this repo). Each requirement maps to a README section:

| Judge requirement / scoring | README section that answers it |
|---|---|
| What it does | One-sentence pitch + "What it does" |
| Who it's for | "Who it's for" (named user + their pain) |
| How to run it, **one command**, env vars with no secrets | "Quickstart" + "Configuration" (+ `AGENTS.md`) |
| Contract IDs / tx hashes, runs on testnet or mainnet | "On-chain evidence" table with explorer links |
| Unfinished or mocked parts disclosed | "Status: what is real, what is mocked" |
| Working product 30 | Quickstart that works from a fresh clone; demo GIF; live demo link |
| Innovation 25 | "Why" section: what is new versus existing practice |
| Market fit 25 | "Who it's for" + "Why" |
| Code quality 20 | Architecture, repo layout, "Run the tests" |
| "Claims the judges can't confirm count as not done." | Every claim links to a verifiable artifact |
| Hidden or misleading content aimed at judges disqualifies | No HTML comments or hidden text in the README; every disclaimer is visible |

---

## 1. Patterns worth copying, with examples

### P1. A one-sentence pitch as the first line of text

The best READMEs say what the thing is in one plain sentence before anything else. The pattern is *category + differentiator*, or *outcome + for whom*.

- astral-sh/uv: "An extremely fast Python package and project manager, written in Rust." https://github.com/astral-sh/uv
- astral-sh/ruff reuses the same formula: "An extremely fast Python linter and code formatter, written in Rust." https://github.com/astral-sh/ruff
- tailwindlabs/tailwindcss: "A utility-first CSS framework for rapidly building custom user interfaces." https://github.com/tailwindlabs/tailwindcss
- charmbracelet/bubbletea: "The fun, functional and stateful way to build terminal apps." https://github.com/charmbracelet/bubbletea
- coinbase/x402: "x402 is an open standard for internet native payments." https://github.com/coinbase/x402
- Pacta (Stellar hackathon winner): "Health-tourism deposits held in escrow until the patient walks into the clinic." https://github.com/codekaya/pacta. This one names a concrete user and outcome, which suits a hackathon better than a category label.

**Apply:** `Pigeonhole: [one sentence: what + for whom + outcome]`. Draft built only from the brief: "Give every invoice its own Stellar deposit address; every payment lands in one Soroban vault." Avoid adjectives you can't prove ("blazing", "secure").

### P2. Visual proof directly under the pitch

- uv and ruff put a light/dark `<picture>` benchmark chart under the tagline, with a one-line caption saying what was measured (ruff: "Linting the CPython codebase from scratch.").
- bubbletea places a full-width demo GIF right after the intro paragraph.
- charmbracelet/gum gives *every command* a one-line example followed by a GIF of it running (e.g. `gum choose "fix" "feat" "docs"`). https://github.com/charmbracelet/gum
- BurntSushi/ripgrep puts a screenshot of a real search right after the quick links. https://github.com/BurntSushi/ripgrep
- tailwind uses `<picture>` with dark and light sources so the logo reads in both GitHub themes.

**Apply:** one GIF (10–20 s) of the core journey: create invoice → checkout shows `W…` address → pay → dashboard flips to *paid* with the tx hash. Add a caption saying whether it was recorded on testnet. Keep the file small and store it in the repo (`docs/media/`) with a relative path, so it renders in clones and forks.

### P3. A quickstart that fits on one screen and shows the expected result

- denoland/deno: the "first program" is 3 lines of code plus one run command. https://github.com/denoland/deno
- stripe/stripe-node: a working ~5-line API call appears immediately after install. https://github.com/stripe/stripe-node
- uv: one fenced block per platform, each with a comment naming the OS (curl script for macOS/Linux, PowerShell for Windows).
- stripe-samples/accept-a-payment: "Option A" (CLI) and "Option B" (clone the repo), plus a dev-container path in a collapsible `<details>` block. https://github.com/stripe-samples/accept-a-payment
- theahaco/scaffold-stellar: numbered steps (install CLI → init → `.env` from template → install → `npm run dev` → open the port). https://github.com/theahaco/scaffold-stellar
- Make a README: "Listing specific steps helps remove ambiguity". It also says to show expected output. https://www.makeareadme.com/

**Apply:** exact prerequisites with versions, then `git clone … && cd … && pnpm install && pnpm demo`, then **what the judge should see** (URL to open, what happens, how long it takes). Give Windows commands too if any script is shell-specific.

### P4. A "Why" section, including an honest "why not"

- ripgrep has both "Why should I use ripgrep?" and "Why shouldn't I use ripgrep?". The second admits gaps: "You need a portable and ubiquitous tool." It answers "Is it really faster…?" with "Generally, yes." The hedging makes it more credible.
- scaffold-stellar opens with "Why Use Scaffold Stellar?" before prerequisites.
- x402 has a "Principles" section ("never force reliance on a single party").
- supabase defines itself against the obvious comparison: "Supabase is not a 1-to-1 mapping of Firebase." https://github.com/supabase/supabase

**Apply:** 3–5 bullets on the pain with today's approach versus what per-invoice `W…` addresses change. Then a short "When not to use Pigeonhole" (e.g. testnet only, single merchant). This section is where Innovation and Market fit get scored.

### P5. A scannable highlights or feature list

- uv "Highlights": short claim bullets with doc links, e.g. "A single tool to replace pip, pip-tools, pipx, poetry…".
- supabase: a checklist of seven capabilities, each linked to its docs.
- tauri: a features list plus a supported-platforms table. https://github.com/tauri-apps/tauri

**Apply:** feature bullets **only for things that work**. Merge this with the status table (P9) so no bullet implies more than is built.

### P6. Architecture as a diagram plus a component list

- supabase: an architecture diagram, then one bullet per component saying what it does (Postgres, Realtime, PostgREST…).
- x402: a numbered 12-step "Typical x402 flow" next to a flow image.
- Pacta: a Mermaid `flowchart LR` of every actor and contract, which GitHub renders natively.

**Apply:** a Mermaid diagram (payer → `W…` address → vault contract → events → indexer → dashboard/checkout/webhooks → verifier), then a numbered "payment lifecycle" of 5–7 steps. Mermaid is text, so it stays in sync with code review and needs no image.

### P7. A repository layout tree with one-line purposes

- OpenZeppelin/stellar-contracts: a `packages/` tree with a comment per folder ("Role-based access controls and ownable"). https://github.com/OpenZeppelin/stellar-contracts
- scaffold-stellar: "Project Layout" and "Project Structure (Top-Level)" sections.

**Apply:** the tree from `docs/IMPLEMENTATION_PLAN.md` (`contracts/vault`, `packages/core`, `apps/indexer`, `apps/web`, `scripts/`), trimmed to what exists at the deadline. This helps the Code quality score.

### P8. An on-chain evidence table (most important for this hackathon)

- Pacta has a "Testnet" section that gives the contract ID with a Stellar Expert link and says the escrow is "deployed per deal", which explains why no fixed escrow address is listed.
- OpenZeppelin and scaffold-stellar list no deployed IDs, which is fine for libraries but not for a hackathon entry.

**Apply:** a table with **full** IDs and hashes (not truncated), the network, an explorer link, and *what each item proves*. Also add a "verify it yourself" command that needs no Pigeonhole server (the verifier CLI in the plan, if built). Judges are told to check on-chain references, and unconfirmable claims count as not done.

### P9. Honest status and limitations, placed where judges look

- Pacta "Honest scope": lists what is simulated (anchor bank rail, static licence list, demo keys signing every role server-side), fees, the 1:100 scaling, and the fallback when `TW_API_KEY` is missing. This is the strongest hackathon pattern I found.
- stellar/soroban-examples: a visible callout that the code has "not been tested or audited". https://github.com/stellar/soroban-examples
- OpenZeppelin/stellar-contracts: labels itself "experimental software", provided "as is".
- Make a README: if development has stopped, say so at the top.

**Apply:** a status table (Component | State: Working on testnet / Mocked / Not built | Notes). Put a one-line pointer to it in the header ("Testnet only. See Status for what is mocked."). The rules require this disclosure.

### P10. Configuration as a table, with secrets excluded by design

- stripe-node: a configuration table with `Option | Default | Description` columns.
- scaffold-stellar: `init` creates `app/.env` from a template. Its instruction "Edit it to pick a network other than `local`" names the one variable you'll most likely change.
- stripe-samples: names the two keys to export (`STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`) instead of shipping them.

**Apply:** commit `.env.example` with safe defaults. The README table has columns Name | Required | Default | Purpose. Say explicitly how the demo gets a key (only describe what is actually implemented) and that no secret is committed.

### P11. Comparisons and benchmarks, with their caveats stated

- ripgrep: benchmark tables name the machine and corpus, and concede "a single benchmark is never enough!"
- stripe-samples: an "At a glance" table compares integration options on several axes.

**Apply:** if you compare against memo-based or per-payer-account approaches, use a small table of qualitative rows and cite sources. Never publish an unmeasured number.

### P12. FAQ with questions as headings

- uv: `####` question headings, each with a short answer and a link out.
- stripe-samples: a FAQ near the end.

**Apply:** 4–6 judge-shaped questions, e.g. "Is this mainnet?", "What is a `W…` address?", "What happens on overpayment or a late payment?", "Can I verify a payment without your server?". Answer only from what is built.

### P13. Few badges, all true

- tailwind: 4 badges (build, downloads, release, license). uv: 3 (PyPI version, Python versions, Discord). stellar-cli: 3 (license, crates.io, DeepWiki). https://github.com/stellar/stellar-cli
- tauri shows 8, which is the most of any repo here, and it is a mature project.

**Apply:** at most 3–4: CI status (only if CI exists and is green), license, `network: testnet` (a static shields.io badge), and a demo link. A failing or fake CI badge hurts more than having none.

### P14. Keep the README an entry point, and link out for depth

- tailwind's README is nearly all links: Documentation, Community, Contributing.
- next.js and bun use grouped "Quick links" lists (bun groups by Runtime, Package manager, Bundler…). https://github.com/oven-sh/bun, https://github.com/vercel/next.js
- Diátaxis says docs serve four distinct needs: tutorials, how-to guides, reference, explanation. Don't mix them in one section. https://diataxis.fr/
- GitHub docs: a README covers what the project does, why it's useful, how to start, and where to get help. Longer material belongs elsewhere. https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes

**Apply:** the README holds the quickstart (tutorial), the evidence and config tables (reference) and the Why and Architecture sections (explanation). Deep dives go to `docs/` via relative links. Make a README's "too long is better than too short" applies to *missing steps*, not to padding.

### P15. A short glossary of terms

- x402 has a "Terms" section defining resource, client, facilitator and resource server before the spec.

**Apply:** define W address (muxed contract address), vault, SAC, invoice states. Judges outside Stellar payments will meet these words in the first paragraph.

### P16. Use GitHub's rendering features

- GitHub auto-generates a table of contents from headings (the outline icon) and gives every heading an anchor. A manual TOC is optional, but short anchors help.
- Relative links and images resolve per branch and work in clones.
- "any content beyond 500 KiB will be truncated" (GitHub docs), so keep large media out of the Markdown itself.
- Mermaid diagrams, `<details>` collapsibles (stripe-samples) and `> [!NOTE]` / `> [!WARNING]` alerts all render on GitHub.

### P17. `AGENTS.md` as the machine-readable run book

- agents.md calls it "a README for agents". It holds build and test commands, conventions and gotchas that would clutter the README. The nearest file in the tree takes precedence. https://agents.md/
- The hackathon accepts run instructions in `AGENTS.md`, so it should be **self-sufficient**: an AI agent or a judge should be able to set up, run the demo, run the tests and verify on-chain using only that file.

### P18. Section order that the best examples converge on

There is a consistent order across uv, ruff, ripgrep, supabase, scaffold-stellar and Pacta: **identity → proof → start → understand → reference → trust → meta**.

1. Name, pitch, 3–4 badges, links (demo / video / evidence)
2. Visual (GIF or screenshot)
3. Status one-liner (testnet, what is mocked)
4. What it does / who it's for / why
5. Quickstart (one command + expected result)
6. On-chain evidence
7. How it works (diagram + lifecycle)
8. Status table (real / mocked / not built)
9. Configuration
10. Repo layout, tests, development
11. FAQ, limitations, roadmap
12. Acknowledgements, license

Sponsor walls (pnpm opens with three sponsor tiers) and long community sections (supabase) suit big projects, but they push the judge's answers below the fold.

---

## 2. Anti-patterns to avoid

1. **A one-line README.** The DeFindex hackathon repo's README says only that it holds contract and admin site code. There's no setup, no IDs and no limitations, so a judge has to read code to learn what it is. https://github.com/paltalabs/defindex-hackathon
2. **No README, and secrets-shaped files committed.** The rampmedaddy repo page shows no README, plus a committed `.env` and `.idea/`. https://github.com/chabislav/rampmedaddy. Commit `.env.example` only, and gitignore `.env*` (except the example) and IDE folders.
3. **The demo link only in the GitHub sidebar.** Both Pacta and DeFindex put their live URL in the "About" box and not in the README body. Clones and DoraHacks mirrors don't show the sidebar.
4. **Truncated identifiers.** Pacta's README shortens the USDC issuer (`GBBD47IF…LLFLA5`). A judge can't paste that into an explorer. Always give the full ID and a link.
5. **Linking untranslated or unexplained docs.** Pacta links several Turkish-named planning docs without explanation. Give each linked doc a one-line English description, or drop the link.
6. **Thin prerequisites.** Pacta doesn't pin Rust/Node versions or explain its API-key setup. Pin versions (`rust-toolchain.toml`, `.nvmrc`, `packageManager` in `package.json`) and say which tools are needed for which path.
7. **Claims without evidence.** Under these rules "Claims the judges can't confirm count as not done." Remove or reword any feature you can't link to code, a test, or a transaction.
8. **Hidden content.** HTML comments, invisible text or anything aimed at judges can disqualify. Keep every note visible and delete template guidance before submitting.
9. **Mocked parts presented as live.** Screenshots of seeded data, simulated webhooks or a server-signed "wallet" must be labelled. Pacta's "Honest scope" is the model to copy.
10. **Unmeasured or uncaveated numbers.** ripgrep earns trust by stating the hardware and admitting slow cases. Don't write "settles in X seconds" unless you measured it, and say how.
11. **Badge walls and dead badges.** More than ~4 badges is noise in a hackathon repo. A red or "unknown" CI badge signals broken code.
12. **Install paths that take ages or need hidden steps.** scaffold-stellar warns that building from source takes several minutes and offers a prebuilt binary. Say how long setup takes, and prefer prebuilt tooling.
13. **Unix-only one-liners.** If `pnpm demo` calls bash, it fails for Windows judges. Use Node scripts, or document both shells (as uv does per OS).
14. **Wall-of-text intros and marketing before mechanics.** Judges score a working product first. Keep the pitch to one line, and put the quickstart within the first screen or two.
15. **Template leftovers.** Unfilled `[PLACEHOLDER]` slots, "TODO" and "coming soon" in feature lists. Grep for `[` and `TODO` before the deadline.
16. **Version and number drift.** Example output, version strings and IDs in the README must match the repo at the deadline. Generate the evidence table from deployment output if you can.

---

## 3. README skeleton for Pigeonhole

Rules for using it:

- Every `[GUIDANCE: …]` line is for us and must be deleted. HTML comments are deliberately not used, because hidden content is risky under the rules.
- Every `[PLACEHOLDER]` must be filled with a real, verifiable value, or its row or section removed.
- Nothing below claims a fact about the product. Statements in *italics* are drafts to confirm.

````markdown
# Pigeonhole

[GUIDANCE: One sentence, ≤ 20 words: what + for whom + outcome. Draft from the brief, confirm before use:]
*Give every invoice its own Stellar deposit address; every payment lands in one Soroban vault.*

[BADGES: max 3–4, all true. e.g. CI status (only if green) · License · static "network: testnet" badge]

**[Live demo]([DEMO_URL]) · [2-min video]([VIDEO_URL]) · [On-chain evidence](#on-chain-evidence) · [Run it in one command](#quickstart)**

> [!NOTE]
> Runs on Stellar **[testnet]**. [GUIDANCE: one line, e.g. "The X is simulated; see Status."] Details in [Status](#status-what-is-real-and-what-is-mocked).

![Pigeonhole: create invoice, pay its W address, dashboard marks it paid]([RELATIVE_PATH_TO_GIF])
[GUIDANCE: 10–20 s GIF of the core journey. Caption: network, real or seeded data, date recorded.]

## What it does

[GUIDANCE: 3–5 sentences, no jargon before it is defined. Cover: the merchant creates an invoice → the invoice gets its own `W…` address (Protocol 30 muxed contract address) → the payer sends to it from any wallet/CLI → funds land in the merchant's Soroban vault → the indexer matches the payment to the invoice → dashboard, checkout and webhooks update. Only include steps that work.]

## Who it's for

[GUIDANCE: Name a specific user and the pain they have today, in one short paragraph. Then 2–3 bullets on why this user, now. Cite any market claim, or phrase it as our hypothesis.]

- **[PRIMARY_USER]**: [THEIR_PROBLEM_TODAY]
- **[SECONDARY_USER]**: [THEIR_PROBLEM_TODAY]

## Why Pigeonhole

[GUIDANCE: The Innovation / Market fit section. 3–5 bullets: current practice → its cost → what per-invoice W addresses change. Every technical claim must be checkable in code or on-chain.]

- [CURRENT_PRACTICE] → [PROBLEM] → [HOW_PIGEONHOLE_DIFFERS]
- …

**When not to use it (yet):** [GUIDANCE: honest scope, e.g. testnet only, single merchant, assets supported.]

## Quickstart

**Prerequisites** (tested on [OS_LIST]):

| Tool | Version | Needed for |
|---|---|---|
| Node.js | [NODE_VERSION] | everything |
| pnpm | [PNPM_VERSION] (via `corepack enable`) | everything |
| Rust + `wasm32v1-none` target | [RUST_VERSION] | rebuilding the contract only |
| Stellar CLI | [STELLAR_CLI_VERSION] | rebuilding/redeploying the contract only |

[GUIDANCE: State clearly whether the one command needs Rust/Stellar CLI. Best: `pnpm demo` uses the already-deployed testnet contract, so only Node + pnpm are needed.]

```bash
git clone [REPO_URL]
cd [REPO_DIR]
pnpm install
pnpm demo
```

**What you should see:** [GUIDANCE: exact, observable result and timing, e.g. "Open [LOCAL_URL]. The demo creates an invoice, sends a testnet payment to its W address, and the dashboard shows it as paid with a tx hash link." Only describe what actually happens.]

**What `pnpm demo` does:** [GUIDANCE: numbered list: starts the indexer + web, uses contract [CONTRACT_ID], gets a funded testnet key by [MECHANISM_ACTUALLY_IMPLEMENTED], creates and pays an invoice. Say whether anything touches mainnet (it should not).]

No live demo? [GUIDANCE: if [DEMO_URL] exists, say it needs no setup.]

## On-chain evidence

All items are on **[testnet]**. Full IDs, with an explorer link for each.

| What | ID / hash | Explorer | What it proves |
|---|---|---|---|
| Vault contract | `[CONTRACT_ID]` | [link](https://stellar.expert/explorer/testnet/contract/[CONTRACT_ID]) | Contract deployed; code matches `contracts/vault` at [COMMIT_SHA] |
| Deploy tx | `[TX_HASH_DEPLOY]` | [link](https://stellar.expert/explorer/testnet/tx/[TX_HASH_DEPLOY]) | Deployment by [DEPLOYER_ACCOUNT] |
| Example invoice address | `[W_ADDRESS_EXAMPLE]` | [link]([EXPLORER_LINK]) | Per-invoice address for invoice `[INVOICE_ID]` |
| Payment to that address | `[TX_HASH_PAYMENT]` | [link](https://stellar.expert/explorer/testnet/tx/[TX_HASH_PAYMENT]) | Funds sent to the W address landed in the vault |
| [Partial / overpayment] | `[TX_HASH_…]` | [link] | [STATE_SHOWN] |
| Withdrawal | `[TX_HASH_WITHDRAW]` | [link] | Merchant withdrew from the vault |
| Asset used | `[ASSET_CODE:ISSUER or SAC_CONTRACT_ID]` | [link] | Which token the demo moves |

**Verify it yourself, without our server:**

```bash
[VERIFY_COMMAND, e.g. pnpm verify [INVOICE_ID]   # only if the verifier CLI exists]
```

[GUIDANCE: Also list one plain Stellar CLI or RPC command a judge can run. Check its exact syntax against `stellar --help` before publishing.]

## How it works

```mermaid
flowchart LR
  P[Payer wallet / CLI] -- transfer --> W["W… address<br/>(vault + invoice id)"]
  W --> V[Vault contract]
  V -- events --> R[Stellar RPC]
  R --> I[Indexer]
  I --> D[Dashboard]
  I --> C[Checkout]
  I --> H[Webhooks]
  R --> X[Verifier CLI]
```

[GUIDANCE: Edit the diagram to match what exists at the deadline. Delete nodes that aren't built.]

**Payment lifecycle**
1. [STEP]
2. [STEP]
3. …

**Invoice states:** [GUIDANCE: list only implemented states, e.g. open / partial / paid / overpaid / expired / late, with one line each on how each is detected.]

### Terms
- **W address**: [DEFINITION, one line, link to the Stellar docs/CAP]
- **Vault**: [DEFINITION]
- **SAC**: Stellar Asset Contract: [ONE_LINE]

## Status: what is real and what is mocked

| Component | State | Notes |
|---|---|---|
| Vault contract (`contracts/vault`) | [Working on testnet / Mocked / Not built] | [NOTES] |
| W-address encode/decode (`packages/core`) | [STATE] | [NOTES] |
| Indexer (`apps/indexer`) | [STATE] | [e.g. storage, polling interval] |
| Dashboard + checkout (`apps/web`) | [STATE] | [e.g. which wallets are supported] |
| Webhooks | [STATE] | [NOTES] |
| Verifier CLI | [STATE] | [NOTES] |

**Mocked or simulated:** [GUIDANCE: an explicit list. If none, write "None".]
**Not built:** [GUIDANCE: e.g. items from "Out of scope": mainnet, multi-merchant auth…]
**Known issues:** [LIST]
**Security:** Not audited. Testnet only. Do not use with real funds.

## Configuration

Copy `.env.example` to `.env` (the demo works with the defaults). **No secrets are committed.**

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `[ENV_NETWORK_VAR]` | no | `testnet` | [PURPOSE] |
| `[ENV_RPC_URL_VAR]` | no | `[PUBLIC_TESTNET_RPC_URL]` | [PURPOSE] |
| `[ENV_CONTRACT_ID_VAR]` | no | `[CONTRACT_ID]` | [PURPOSE] |
| `[ENV_SECRET_VAR]` | [yes/no] | none, generated locally | [PURPOSE; say how it is created and that it is never committed] |
| `[ENV_PORT_VARS]` | no | `[PORTS]` | [PURPOSE] |

## Repository layout

```
contracts/vault/   [one-line purpose]
packages/core/     [one-line purpose]
apps/indexer/      [one-line purpose]
apps/web/          [one-line purpose]
scripts/           [one-line purpose]
docs/              design notes and decisions
```

[GUIDANCE: Only list folders that exist at the deadline.]

## Development

```bash
pnpm test            # [WHAT_IT_RUNS]
cargo test           # [contract unit tests, if separate]
[pnpm lint / typecheck]
[REDEPLOY_COMMAND]   # redeploy the contract to testnet (needs Rust + Stellar CLI)
```

## FAQ

#### Is this on mainnet?
[ANSWER]

#### What is a `W…` address, and why one per invoice?
[ANSWER, 2–3 sentences, link to the CAP/docs]

#### What happens if someone pays too little, too much, or too late?
[ANSWER, only implemented behaviour]

#### Can I check a payment without trusting Pigeonhole's server?
[ANSWER, point to the verifier and the evidence table]

## Roadmap

[GUIDANCE: 3–5 bullets, clearly marked as not built.]

## Built with / acknowledgements

[GUIDANCE: list third-party code and libraries with licenses, e.g. Stellar SDKs and anything copied or adapted. Required: third-party code must be used within its license.]

Built for **Stellar Hacks: Full Orbit** ([DORAHACKS_BUIDL_URL]), [DATE_RANGE].

## License

[LICENSE_NAME]. See [LICENSE](LICENSE).
````

---

## 4. `AGENTS.md` skeleton for Pigeonhole

Purpose: a self-sufficient run book for an AI coding agent **or** a judge, as permitted by the rules. It holds imperative commands, exact paths and expected outcomes, with no marketing. Keep it consistent with the README; the README links to it ("Run instructions for agents: AGENTS.md").

````markdown
# AGENTS.md: Pigeonhole

Per-invoice Stellar deposit addresses (`W…`, Protocol 30 muxed contract addresses) that pay into one Soroban vault, with an indexer, a merchant dashboard and a hosted checkout. Monorepo: Rust Soroban contract + TypeScript (pnpm workspaces). Network: **[testnet]** only.

## TL;DR (one command)

```bash
pnpm install && pnpm demo
```
Expected: [EXACT_OBSERVABLE_RESULT, e.g. URL to open + what changes + rough time]. Exit criteria: [e.g. invoice [ID] shows "paid" with a tx hash].

## Environment

- OS tested: [OS_LIST]. Windows: [NOTES or "same commands work in PowerShell"].
- Node [NODE_VERSION], pnpm [PNPM_VERSION] (`corepack enable`).
- Only for contract work: Rust [RUST_VERSION] with target `wasm32v1-none`, Stellar CLI [STELLAR_CLI_VERSION].
- Env: `cp .env.example .env`. Defaults run the demo. Variables are documented in README → Configuration.
- Secrets: none committed. [HOW_DEMO_KEYS_ARE_OBTAINED, e.g. generated at runtime and funded via testnet Friendbot, only if implemented]. Never write keys into tracked files.

## Commands

| Task | Command | Expected result |
|---|---|---|
| Install | `pnpm install` | [RESULT] |
| Run demo | `pnpm demo` | [RESULT] |
| All tests | `pnpm test` | [N] suites pass |
| Contract tests | `cargo test -p [CRATE_NAME]` | [RESULT] |
| Lint / typecheck | `[COMMAND]` | no errors |
| Build contract | `[COMMAND]` | `[PATH_TO_WASM]` |
| Deploy contract (testnet) | `[COMMAND]` | prints new contract ID; update `[CONFIG_FILE]` |
| Verify an invoice from RPC only | `[VERIFY_COMMAND]` | [RESULT] |

## On-chain references

- Vault contract (testnet): `[CONTRACT_ID]`
- Example payment tx: `[TX_HASH_PAYMENT]`
- Full table: README → On-chain evidence.

## Project map

- `contracts/vault/`: [purpose]. Entry: `[PATH]/lib.rs`.
- `packages/core/`: [purpose].
- `apps/indexer/`: [purpose]. Data stored at `[PATH]`.
- `apps/web/`: [purpose].
- `scripts/`: [purpose].

## Conventions

- [Formatting/lint tools and how to run them]
- [Test expectations: add or update tests for any changed behaviour]
- [Commit message format, if any]

## Gotchas

- [e.g. testnet resets: what to do if the contract ID is gone]
- [e.g. RPC rate limits / event retention window]
- [e.g. ports in use]

## Known limitations / mocked parts

Same list as README → Status. [Keep in sync.]
````

---

## 5. Pre-submission README checklist

- [ ] Pitch is the first line of text, one sentence, no unprovable adjectives.
- [ ] Demo link, video link and evidence anchor are in the README body, not only the sidebar.
- [ ] GIF or screenshot shows the real flow, captioned with network and whether the data is real.
- [ ] A fresh clone on a clean machine (and on Windows) runs `pnpm install && pnpm demo` with no unlisted steps. Time it, and put the time in the README.
- [ ] Every contract ID and tx hash is complete, on the stated network, linked, and labelled with what it proves.
- [ ] Status table matches reality; mocked parts are listed; "Not audited, testnet only" is visible.
- [ ] `.env.example` is committed; no `.env`, keys or seeds anywhere in git history.
- [ ] No HTML comments or hidden text; no `[GUIDANCE` / `[PLACEHOLDER` / `TODO` left (`grep -n "\[" README.md AGENTS.md`).
- [ ] Badges ≤ 4, all live and green.
- [ ] README and AGENTS.md agree on commands, versions and IDs.
- [ ] Third-party code and licenses are acknowledged.

---

## Sources

READMEs read:
- https://github.com/astral-sh/uv
- https://github.com/astral-sh/ruff
- https://github.com/BurntSushi/ripgrep
- https://github.com/charmbracelet/bubbletea
- https://github.com/charmbracelet/gum
- https://github.com/stripe/stripe-node
- https://github.com/stripe-samples/accept-a-payment
- https://github.com/vercel/next.js (packages/next/README.md)
- https://github.com/supabase/supabase
- https://github.com/tailwindlabs/tailwindcss
- https://github.com/tauri-apps/tauri
- https://github.com/oven-sh/bun
- https://github.com/pnpm/pnpm
- https://github.com/denoland/deno
- https://github.com/stellar/stellar-cli
- https://github.com/stellar/soroban-examples
- https://github.com/theahaco/scaffold-stellar (the stellar/scaffold-stellar raw URL returned 404)
- https://github.com/OpenZeppelin/stellar-contracts
- https://github.com/coinbase/x402

Hackathon-winning repos:
- https://github.com/codekaya/pacta: reported as Scale-track first place at an SDF Pro Hackathon (Istanbul). The best example found: tagline, Testnet IDs, Mermaid diagram, "Honest scope".
- https://github.com/paltalabs/defindex-hackathon: first place at Consensus x EasyA 2024 Stellar hackathon (https://stellar.org/blog/events/cash-to-defi-the-consensus-x-easya-2024-stellar-hackathon). README is a single line, used here as an anti-pattern.
- https://github.com/chabislav/rampmedaddy: third place in the same event. No README visible, committed `.env`, used here as an anti-pattern.

Guidance:
- https://www.makeareadme.com/
- https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes
- https://diataxis.fr/
- https://agents.md/
- Hackathon rules summary: `docs/RESEARCH.md` (this repo)
