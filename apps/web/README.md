# @standing/web

The Standing web app: the landing page at `/` and the app under `/app`.

| Path | What it does |
|---|---|
| `/` | The approved landing page (`public/index.html`, from `design/final`). It is served as a static file and never processed by Vite. |
| `/app/subscribe/:plan` | A customer chooses how many periods to allow, sees the most it can ever take, and holds to sign in Varial. The receipt links to the transaction. |
| `/app/merchant` | Plans, subscribers, monthly recurring revenue, the due list and a live feed from the chain. A merchant can publish a plan (XLM or Circle's testnet USDC) or archive one. |
| `/app/me` | A customer's subscriptions: what each has taken, what it can still take, the next charge, and a held Cancel. |
| `/app/limits` | Where the guarantees stop. |

Add `?account=G…` to `/app/merchant` or `/app/me` to read any account's view without a wallet (read-only).

## Run

```bash
# the indexer the screens read from (read-only without KEEPER_SECRET)
pnpm --filter @standing/keeper build && node --disable-warning=ExperimentalWarning apps/keeper/dist/main.js
pnpm --filter @standing/web dev          # http://localhost:5173
pnpm --filter @standing/web build        # dist/: index.html (landing) + app.html (the app)
```

Build-time settings: `VITE_KEEPER_URL` (default `http://localhost:8787`), `VITE_CONTRACT_ID`, `VITE_RPC_URL`, `VITE_NETWORK_PASSPHRASE`. A static host must serve `app.html` for every `/app/*` path.

## How it is built

- **Signing.** The app never holds a key. Varial (formerly Freighter) signs, through `@stellar/freighter-api`; a write moves through phases that follow the real state: checking with the network, then "Now sign in Varial", then waiting for the network. "Done" appears only with a transaction hash.
- **The hold.** Every write is a press-and-hold of about 0.8 s, so a stray click never starts a transaction. Enter confirms at once. Space holds. A screen reader's activation confirms.
- **Loading.** The Stellar SDK and the contract client load only when something is signed or read straight from the chain. First-load JS is about 135 kB gzip.
- **Design.** The tokens come from the approved design: white, ink, link blue `#1a4be0`, Host Grotesk and JetBrains Mono, self-hosted. `test/contrast.test.ts` checks every text pair against the token file.

## Tests

```bash
pnpm --filter @standing/web test         # unit: formatting, errors, contrast
# end to end on testnet (dev server + keeper). The key is a testnet identity from your local keystore;
# the test signs in Node and only the signed transaction reaches the page.
STANDING_E2E_SECRET="$(stellar keys show <testnet identity>)" npx playwright test
```

`e2e/screens.spec.ts` runs axe and checks sideways scroll at 390, 768 and 1440 px on every screen. It also checks that the hold button sits inside the first phone screen and that a click or a quick tap never signs. `e2e/flow.spec.ts` covers the full loop: subscribe in the app, the keeper charges the next period, cancel in the app. The keeper must run with `KEEPER_SECRET` for that test.
