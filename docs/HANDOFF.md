# Handoff: where Standing stands (2026-12-17)

Read this first in a new session. It holds what the repository alone does not: the owner's rules, the hosting setup, how keys are handled, and what is left. Project facts live in `README.md`, `docs/PROJECT_STATUS.md`, `docs/DECISIONS.md` (D-001 to D-014), `docs/ARCHITECTURE.md` and `docs/SECURITY.md`.

## The goal

Stellar Hacks: Full Orbit 2026 on DoraHacks, aiming for 1st place. Solo developer.
- **Deadline: 2026-12-30 03:00 UTC+7** (29 Dec, 20:00 UTC). The DoraHacks countdown is the official clock.
- Judges clone, build and run the repository, and check every on-chain reference. Claims they cannot confirm count as not done. Fake evidence disqualifies.
- Scoring: working product 30, innovation 25, market fit 25, code quality 20. Requirements and rules: `docs/RESEARCH.md`.

## Working with the owner

- **Reply in Vietnamese.** Code, docs and commit messages are in English.
- Ask only when a decision is blocking, or the action is irreversible, costly, sensitive or visible to others (publishing, sending, spending). Otherwise go ahead.
- The owner's standing rules, verbatim:
  - "Never request or expose private keys or secret phrases."
  - "Never execute financial transactions without the appropriate user authorization."
  - "Never: Store private keys in frontend code. Commit secret keys. Request seed phrases. Fake transaction confirmation. Claim an unaudited contract is audited. Hide transaction risks. Treat testnet evidence as mainnet evidence."
  - "Never fabricate users, TVL, transaction volume, adoption, or revenue."
  - "Do not fabricate development history or manipulate timestamps."
- Use the installed skills and plugins that fit each task. For any UI work, use the `design-playbook` skill (private repo `duongnq2798/design-playbook`, local copy `E:/1Hackathon2026/design-playbook`; its lessons file has what this project taught).

## Where things are

| What | Where |
|---|---|
| Repository (public) | https://github.com/duongnq2798/standing, branch `main` |
| Live app | https://standing-billing.vercel.app (Vercel project `standing-billing`, root directory `apps/web`; every push to `main` deploys) |
| Contract (testnet) | `CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV`, first event around ledger 6275150 |
| Merchant (demo) | `GDRO5KTVZ4A5CY3QC5A3N3D33G7L7EGE7DDK44EKAJQL2RB6IFOHM55B` (stellar identity `standing-merchant`) |
| Customer (test) | `GDGCO27AWWEWUZUNXVNL5NJRKBADB7CCRQJXI7VURVRZ3ODQE45UXQXR` (identity `standing-alice`) |
| Keeper / deployer | `GDMS25K4EGBDSDXMXKD7MNYQGV5K4KOBHWTOMVIW57GHL7RRHDLMM7QA` (identity `standing-deployer`) |
| Submission text | `docs/SUBMISSION.md` (draft; the video link is a TODO) |
| Video script | `docs/DEMO.md` |

## Keys: how they are handled

- Testnet keys live only in the local `stellar` keystore (`stellar keys ls`). They are loaded into an environment variable for one command and never printed or written to a file. Examples:
  - `KEEPER_SECRET="$(stellar keys show standing-deployer)" pnpm demo`
  - `STANDING_E2E_SECRET="$(stellar keys show standing-alice)" pnpm e2e`
- Vercel production holds `KEEPER_SECRET` (the `standing-deployer` testnet key, fee-only) and `CRON_SECRET` as sensitive variables. The owner approved setting them on 2026-12-16. Public build variables: `VITE_KEEPER_URL=/`, `VITE_LIVE=poll`.
- The Vercel cron calls `/api/cron` daily at 12:00 UTC (Hobby plan limit) and charges due subscriptions.

## Commands

```bash
export PATH="$HOME/.cargo/bin:$HOME/.local/bin:$PATH"   # cargo and stellar CLI 30 in Git Bash
pnpm install
pnpm demo            # keeper :8787 + app :5173 (builds what is missing)
pnpm test            # core 22, keeper 14, web 26
cargo test -p standing-billing                           # contract: 17
pnpm --filter @standing/web typecheck                    # includes the Vercel functions (api/)
pnpm e2e             # 22 Playwright tests; start pnpm demo with KEEPER_SECRET first (the flow test waits for a keeper charge)
E2E_BASE_URL=https://standing-billing.vercel.app pnpm --filter @standing/web exec playwright test -g "axe"   # axe on the live site
vercel deploy --prod --yes                               # from the repo root, if a manual deploy is needed
```

## Gotchas on this machine (Windows)

- `vercel build` fails locally (EPERM creating symlinks). Deploy with a remote build (`vercel deploy --prod` from the repo root, or a git push).
- Stopping a background `pnpm demo` with a task stop leaves the keeper and vite running. Find them with `netstat -ano | grep -E ":(5173|8787) .*LISTEN"`, check the command line, then `taskkill //PID <pid> //T //F`. Ctrl+C in a real terminal stops both.
- The taste-skill gate's `check.mjs` needs `CHROME_PATH=%LOCALAPPDATA%/Google/Chrome/Application/chrome.exe` and the arguments `--url dist/index.html --root dist --profile .taste-skill/chrome-profile`, run from `apps/web` after `pnpm --filter @standing/web build`. Last run (2026-12-17): no layout failures at the five sizes; the only report left is `sparse` on `#rules`, waived as a measurement artifact (3 waivers in `apps/web/.taste-skill/waivers.json`).
- Playwright uses the system Chrome. The test wallet exists only in the dev build, so tests that sign cannot run against the live site.
- The keeper's default database `apps/keeper/keeper.db` on this machine belongs to an earlier contract, so `pnpm demo` stops with "This store holds events of contract CACOYEDJ…". Start it with `DB_PATH=keeper-v3.db` (the current contract's database).
- The ElevenLabs key the owner lent for the video was used from the environment only and never written to the repository; the owner said they would delete it afterwards.
- The testnet RPC keeps events about 7 days. The local keeper's `START_LEDGER` (6275150) falls out of that window around 23 December; after that a fresh keeper database records a gap, while the hosted site still reads current state from storage (D-014).

## What is left, in order

1. **Real Varial wallet: checked (2026-12-17).** The owner installed Varial, set it to Testnet and funded it with Friendbot; Claude drove the app at `localhost:5173` (same code and contract as the live site) and the owner approved each popup. Connect, subscribe (subscriptions 10 and 11), the keeper's charge of period 2, and cancel all worked; the transactions are the Varial rows in the README's evidence table. Not yet done with Varial: "Send this charge" from the merchant dashboard, and a run on the hosted site itself.
2. **Demo video: done (2026-12-17).** Public on YouTube at https://youtu.be/rXI_oWPnk4s (the owner's channel, published with the owner's go-ahead) and self-hosted at `/demo/standing-demo.mp4`, which the landing page's "Watch the demo" button plays in a dialog. Built as `video/README.md` describes: a Playwright recording of the real app on testnet (subscription 9, charged by the keeper, then cancelled), ElevenLabs narration and music, edited in Remotion. It signs with the test wallet, not Freighter, and says so on screen. If item 1 finds a bug that shows in the video, record again.
3. **Product name: Standing**, confirmed by the owner on 2026-12-17. No rename.
4. **Submitted on DoraHacks (2026-12-17)** from the owner's account, with the owner's go-ahead: BUIDL "Standing" at https://dorahacks.io/build/55094, text from `docs/SUBMISSION.md`. DoraHacks shows it under review; it can still be edited before judging, and the repository as it stands at the deadline is what is judged.
   The BUIDL's X link points at the launch thread below.
5. **Launch thread on X (2026-12-17)**, posted from the owner's account (@duongngdev) with the owner's go-ahead: https://x.com/duongngdev/status/2133491947440681389. Four posts: the long story with a banner built from the real "What you sign" card, the demo video, the merchant dashboard, and the keeper's period-2 charge on Stellar Expert. It tags @BuildOnStellar (the account that runs Full Orbit on X) and @DoraHacks and uses #StellarHacks. Two earlier versions were deleted at the owner's request: a single post, then a thread that tagged @StellarOrg instead of @BuildOnStellar. **Owner's rule: public copy never names the owner's country or city**; the repo was cleaned of such mentions in `8312759` and `ae386f2`. Another Full Orbit entry, "Sidereal" by @Nsol001, also does recurring stablecoin billing on Stellar, so never claim to be the first.
6. Optional: landing performance (Lighthouse mobile 91 to 95, LCP about 2.8 s from the hero entrance and nine kit stylesheets). The layout gate now runs and passes (2026-12-17: fixed the rules list at 1024px, the evidence table spill at 768px and the phone hero 4px past the fold).

## Recent commits

- `cfd42d7` fix(landing): fit the rules section again; record the taste-skill gate waivers
- `97cc02e` feat: one-command demo, hosted accessibility fixes, submission draft
- `f38a7e7` feat(web): host on Vercel, reading contract storage instead of an event index
- `e96cd81` fix(billing): refuse charges past the allowed periods (D-013); README and docs
