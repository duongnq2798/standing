# Standing

**Subscriptions for stablecoins on Stellar, where the customer signs a cap and a Soroban contract enforces it.** A merchant publishes a fixed-price plan. A customer subscribes with one signature: period 1 is paid at once, and the contract gets a capped allowance for later periods. Each later period can be charged by anyone, once, after it starts. The customer can cancel at any time.

The merchant never holds the customer's funds and runs no hot wallet. The customer can read the most a plan can ever take before signing.

**Live on testnet:** [standing-billing.vercel.app](https://standing-billing.vercel.app). Try the [merchant dashboard](https://standing-billing.vercel.app/app/merchant?account=GDRO5KTVZ4A5CY3QC5A3N3D33G7L7EGE7DDK44EKAJQL2RB6IFOHM55B) without a wallet. Source: [github.com/duongnq2798/standing](https://github.com/duongnq2798/standing).

**Demo video (1:37):** [youtu.be/rXI_oWPnk4s](https://youtu.be/rXI_oWPnk4s), a recording of subscribe, the keeper's charge and cancel on testnet ([how it was made](video/README.md)).

> **Status: Stellar testnet only. The contract is not audited.** Testnet tokens have no value. Every claim below links to a transaction, a test or a file. [What is not done yet](#what-is-real-and-what-is-not) is listed too.

![The merchant dashboard: monthly recurring revenue, plans and subscribers, read from Stellar testnet](docs/media/merchant.jpg)

| Subscribe: the cap is on screen before you sign | My subscriptions: what each one can still take, and a held Cancel |
|---|---|
| ![Subscribe page](docs/media/subscribe.jpg) | ![My subscriptions](docs/media/my-subscriptions.jpg) |

## Who it is for

- **Merchants** who are paid in stablecoins (or XLM) on Stellar and want recurring billing without asking customers to pay by hand every month, and without keeping customers' keys or funds.
- **Their customers**, who get a fixed price, a hard cap they choose, and a cancel that takes effect in the same transaction.

## What the contract guarantees

Each rule is enforced in [`contracts/billing/src/lib.rs`](contracts/billing/src/lib.rs). Breaking one fails with the error shown.

| Rule | If broken |
|---|---|
| At most one charge per period, and only once the period has started | `Error(Contract, #5) NotDue` |
| No charge after a cancel | `Error(Contract, #4) SubscriptionCancelled` |
| A failed charge (low balance) is recorded, and the next try waits a quarter period (at most a day) | `Error(Contract, #6) RetryTooSoon` |
| A plan's price, token, period and payout never change: there is no call that edits a plan | — |
| A subscription is charged at most the periods the customer allowed (1 to 120) | `Error(Contract, #13) SubscriptionComplete` |
| The total across a customer's subscriptions is capped by the token allowance they signed | the token refuses the transfer; the charge is recorded as failed |
| Only the subscriber or the plan's merchant can cancel | `Error(Contract, #11) NotAllowed` |

Charging needs no special role. The included keeper charges what is due, but if it stops, any account can send the charge.

## How it works

```mermaid
flowchart LR
  C[Customer wallet<br/>Varial] -- "subscribe: one signature<br/>(allowance + period 1)" --> K[Billing contract<br/>Soroban]
  M[Merchant] -- create_plan / archive_plan --> K
  KP[Keeper<br/>or any account] -- "charge(id) when due" --> K
  K -- "transfer_from" --> P[Merchant payout]
  K -- events --> I[Indexer<br/>apps/keeper]
  I -- "REST + SSE<br/>signed webhooks" --> W[Web app<br/>apps/web]
  W -- "signed in Varial" --> C
```

- **`contracts/billing`**: the Soroban contract. Plans, subscriptions, charges, cancel, and recorded failures with retry.
- **`packages/billing-client`**: TypeScript bindings generated from the contract.
- **`packages/core`**: decodes contract events and projects them into subscription state, the due list, charge state and monthly recurring revenue. Pure functions, tested on real testnet events.
- **`apps/keeper`**: syncs events from Stellar RPC into SQLite, with a cursor and gap detection. It charges due subscriptions when given a key, serves REST and server-sent events, and delivers HMAC-signed webhooks.
- **`apps/web`**: the landing page, plus the app: subscribe, the merchant dashboard, the customer's subscriptions, and a limits page. Reads come from the keeper; writes are signed in Varial.

More detail:
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): how each Stellar feature is used, the contract's calls and errors, the keeper and the app;
- [`docs/SECURITY.md`](docs/SECURITY.md): who can do what, where each rule is enforced, the bugs found so far and the risks left;
- [`docs/DECISIONS.md`](docs/DECISIONS.md): every design decision, with its reason and its cost if wrong;
- [`docs/DEMO.md`](docs/DEMO.md): a five-minute tour without a wallet, and the video script.

## On-chain evidence (Stellar testnet)

Contract: [`CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV`](https://stellar.expert/explorer/testnet/contract/CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV), deployed 2026-12-16. The rows above the hosted-site rows ran between 05:43 and 05:51 UTC.

| Step | Who sent it | Transaction |
|---|---|---|
| Create plan 1 (1 XLM / minute, for demos) | merchant `GDRO…M55B` | [d550a15a…](https://stellar.expert/explorer/testnet/tx/d550a15a26e5b8e2652b8b0289ec66abad3a156bb73a95b72dfabc8cb4d38021) |
| Create plan 2 (5 XLM / 30 days) | merchant | [550a4a53…](https://stellar.expert/explorer/testnet/tx/550a4a53784d5eb43e593fbba60d507955a56c92427af15ee8996191a39b348b) |
| **Two subscriptions, one allowance.** Subscribe to plan 2 for 12 periods: allowance 55 XLM | customer `GDGC…XQXR` | [5751c565…](https://stellar.expert/explorer/testnet/tx/5751c565a9a9bd1d55fcada1f8ab5ab1c9335d670eb8583321d2af2700becab9) |
| Subscribe to plan 1 for 2 periods: allowance 56 XLM | customer | [c6c9d69a…](https://stellar.expert/explorer/testnet/tx/c6c9d69a30d3c01cd6399cf32abaed6cb47d7929bc35287cde0d3d73fc203935) |
| The keeper charges period 2 of 2: allowance 55 XLM | keeper `GDMS…M7QA` | [c0d74c3c…](https://stellar.expert/explorer/testnet/tx/c0d74c3c3117e118bca03b66f5f56ce6ff966fa30cd47b7ecb0b072528c5af5e) |
| A third charge, a period later | anyone | refused in simulation: `Error(Contract, #13)`. The 55 XLM left for plan 2 is untouched. |
| **Failure and recovery.** Subscribe to plan 1 for 3 periods | customer | [2ee9d2ec…](https://stellar.expert/explorer/testnet/tx/2ee9d2ec54970e3b013a3a121ae69690ef77e1e182eb2d0cab9f89e1e4c84546) |
| The customer revokes the allowance in the token | customer | [af77c806…](https://stellar.expert/explorer/testnet/tx/af77c806f6a30ff06f96a89403774ac2925f96f32b735f72ee783b751e18c3f9) |
| The keeper's charge fails and is recorded: past due, attempt 1 | keeper | [c01ebc63…](https://stellar.expert/explorer/testnet/tx/c01ebc63659a432729eac925787fc2c9fef38b58e24e6f2148f08e9d6fbff4a7) |
| Retried after the wait (a quarter period): attempt 2 fails | keeper | [cebb54e9…](https://stellar.expert/explorer/testnet/tx/cebb54e923d00e498f66e77103dcf5a87a0dddb05de86e63c723e131e72db39c) |
| The customer approves again | customer | [fd7c9fa3…](https://stellar.expert/explorer/testnet/tx/fd7c9fa35ad22584f3fed853ae6970fe493971ee1f472d291449a92276d76360) |
| The next retry pays period 2; the subscription is active again | keeper | [1cf0bc1e…](https://stellar.expert/explorer/testnet/tx/1cf0bc1e67c589492637183b2b8ac02e002bbaf6b13ffc0ef78f157b1154514d) |
| **Through the web app.** Subscribe to plan 1 for 3 periods | customer, signed by the e2e test wallet | [c9c263a9…](https://stellar.expert/explorer/testnet/tx/c9c263a91d42c436776433d8539738f6db51badba9693595925d7c666656b618) |
| The keeper charges period 2 on its own | keeper | [e4a5185e…](https://stellar.expert/explorer/testnet/tx/e4a5185efb1a2fe8331416f5231ebd0803cf6574de1d5327643c96231feb7897) |
| Cancel in the app | customer | [7d354ab2…](https://stellar.expert/explorer/testnet/tx/7d354ab2cf57f98dbc5a3e591402d5542e716a06874ed5be00a23f9fd7f35ad5) |
| Charge after the cancel | anyone | refused in simulation: `Error(Contract, #4)` |
| Charge plan 2's subscription before its next period | anyone | refused in simulation: `Error(Contract, #5)` |
| **On the hosted site** (06:24 to 06:26 UTC). Subscribe to plan 1 for 2 periods | customer | [594f9d18…](https://stellar.expert/explorer/testnet/tx/594f9d18914b402ff567f179e670a777455f5e502c6478ec1559b88073cd7dc7) |
| Period 2, sent by an account that is neither the customer nor the merchant; the hosted dashboard showed it due, then paid, within one poll | third party `GDMS…M7QA` | [fe099e6c…](https://stellar.expert/explorer/testnet/tx/fe099e6c162846645e953edafb3509c667928c859586d1c1937bf2fc1a238e1f) |
| **With the Varial wallet** (formerly Freighter; app run locally against this contract, 07:08 to 07:14 UTC on 17 December 2026). Subscribe to plan 1 for 2 periods | customer `GDOH…NKQW`, signed in Varial | [ee6f9ea0…](https://stellar.expert/explorer/testnet/tx/ee6f9ea04670287b714e9d19d1532708fd2d37dd099e1dff5c9c02b4791ac0a0) |
| The keeper charges period 2 on its own | keeper | [a0c9541d…](https://stellar.expert/explorer/testnet/tx/a0c9541db6c4367cbe242fb0a490d89aae6da74bab60015bf94cd72136a19d6d) |
| Subscribe again, for 3 periods | customer, signed in Varial | [fb647bf1…](https://stellar.expert/explorer/testnet/tx/fb647bf18655251dd1357b7ff16aadb92bd668d32ae2197a4eec3f85d910bd00) |
| Cancel it before period 2 | customer, signed in Varial | [4aaa249d…](https://stellar.expert/explorer/testnet/tx/4aaa249d014528bc1cacda9669ff4d26195d03b0ed998d180f075ffc81b17bfb) |

After the run the customer's allowance to the contract is 55 XLM, exactly what the plan 2 subscription can still take. Refused calls fail in simulation, so they leave no transaction.

Two earlier deployments are kept as history in [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md). Both bugs they had were found by running real flows. Allowances overwrote each other ([D-011](docs/DECISIONS.md)). Then, once allowances were shared, a finished subscription could keep charging from another one's share ([D-013](docs/DECISIONS.md)).

## Quickstart

You need Node 22.12 or newer (the keeper uses `node:sqlite`) and pnpm 10. To sign, you need the [Varial](https://varialwallet.com/) extension (formerly Freighter) set to **Testnet**, with an account funded by Friendbot. You can read every screen without it.

```bash
pnpm install
pnpm demo           # builds what is missing, then starts the keeper (:8787, read-only) and the app (:5173)
```

`pnpm keeper` and `pnpm web` start the two halves separately.

Then open:
- <http://localhost:5173/app/subscribe/1> to subscribe to the 1 XLM / minute demo plan;
- <http://localhost:5173/app/merchant> to publish your own plan;
- <http://localhost:5173/app/me> to see and cancel your subscriptions.

To read an account's view without a wallet, add `?account=G…` to `/app/merchant` or `/app/me`.

To have due periods charged automatically, start the keeper with a funded **testnet** key. It pays only transaction fees:

```bash
KEEPER_SECRET="$(stellar keys show <testnet identity>)" pnpm keeper
```

### Configuration

| Variable | Used by | Default |
|---|---|---|
| `CONTRACT_ID` | keeper | the deployment above |
| `START_LEDGER` | keeper | `6275150`, just before the deployment's first event |
| `RPC_URL` | keeper | `https://soroban-testnet.stellar.org` |
| `KEEPER_SECRET` | keeper | unset: index only, never charge |
| `WEBHOOK_URLS`, `WEBHOOK_SECRET` | keeper | unset: no webhooks |
| `PORT`, `DB_PATH`, `POLL_MS` | keeper | `8787`, `keeper.db`, `5000` |
| `VITE_KEEPER_URL` | web, at build time | `http://localhost:8787` (`/` on Vercel: the same origin) |
| `VITE_LIVE` | web, at build time | `stream` (SSE from the keeper); `poll` on Vercel |
| `CONTRACT_ID`, `START_LEDGER`, `RPC_URL` | hosted API (`apps/web/api`) | as for the keeper |
| `KEEPER_SECRET`, `CRON_SECRET` | hosted daily charge (`/api/cron`) | unset: the cron charges nothing |
| `VITE_CONTRACT_ID`, `VITE_RPC_URL`, `VITE_NETWORK_PASSPHRASE` | web, at build time | testnet and the deployment above |

No secret is needed to build, run or read anything. The keeper deletes `KEEPER_SECRET` from its environment once it has read it.

## Tests

```bash
cargo test -p standing-billing # contract: 17 tests, including an invariant test and the shared-allowance tests
pnpm test                      # core 22, keeper 14, web 26
pnpm e2e                       # Playwright: start `pnpm demo` first; the flow test signs with a testnet key in STANDING_E2E_SECRET
```

The Playwright suite runs axe at 390, 768 and 1440 px on every screen, with no violations and no sideways scroll. It checks that the hold-to-sign button sits in the first phone screen, and that a click or a quick key tap never signs. `e2e/flow.spec.ts` runs the whole loop on testnet: subscribe in the app, let the keeper charge the next period, then cancel in the app. It signs with a testnet key from `STANDING_E2E_SECRET` inside the test process. The key never reaches the page.

Lighthouse (mobile, production build): every app screen scores 100 for accessibility, best practices and SEO, 97 to 100 for performance, with no layout shift. The landing page scores 91 to 95 for performance.

## Repository layout

```
contracts/billing/        Soroban contract and its tests
packages/billing-client/  TypeScript bindings generated from the contract
packages/core/            event decoding and billing projections
apps/keeper/              indexer, charger, REST, SSE, webhooks
apps/web/                 landing page and the app (Vite, React, Tailwind)
design/                   the design concepts and the approved landing page
docs/                     decisions, status, research
```

## What is real, and what is not

Real and shown on testnet:
- plan creation, subscribe with a capped allowance, automatic charges by the keeper, cancel by the subscriber, and the refusals for early, post-cancel and past-the-cap charges (table above);
- a failed charge recorded on chain, retried after the wait, and recovered once the customer approved again;
- two subscriptions sharing one allowance correctly;
- every screen reading live chain data, through the keeper locally or straight from contract storage on the hosted site;
- a due charge sent by a third party and shown on the hosted dashboard within one poll.

Not done, or not shown on testnet yet:
- **The hosted site charges once a day.** Vercel's Hobby plan runs its cron daily (12:00 UTC), signed by a testnet keeper key kept in Vercel's secret environment; that account pays fees only. Between runs, due charges are sent by whoever presses "Send this charge", or by a keeper run locally.
- **The hosted site shows the last 7 days of charge history,** which is what the public RPC keeps. Periods paid and statuses come from contract storage and are always current.
- **One wallet, checked by hand once.** Varial (formerly Freighter, through `@stellar/freighter-api`) is the only wallet supported. Automated tests sign with a test wallet; the real Varial extension was used once, by hand, for connect, subscribe and cancel (the four Varial rows above), with the app running locally against the testnet contract.
- **The keeper is one process with one SQLite file.** Running several keepers is safe, since the contract refuses double charges, but they would race on fees.
- **Not audited, and not on mainnet.**
- **Fixed-price plans only:** no usage billing, trials, proration or plan changes.

The limits page in the app (`/app/limits`) lists the same points for users.

## License

[MIT](LICENSE). The bundled fonts are under the SIL Open Font License, and the landing page's design kit is under MIT. Both licence texts are in `apps/web/public/assets/`.
