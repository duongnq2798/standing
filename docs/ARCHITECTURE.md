# Architecture

Standing has four parts. Only the contract is trusted:
- **a Soroban contract**, which holds the rules;
- **a generated client and a pure projection library**;
- **a keeper**, which indexes events and sends due charges;
- **a web app**.

Everything else can be rebuilt from the chain.

```
                 subscribe (one signature)                    charge(id), by anyone, when due
 customer ─────────────────────────────────▶  Billing contract  ◀───────────────────────────── keeper
 (Varial)                                     (Soroban)                                     (any account)
                                                │  token.transfer_from(customer → payout)
                                                ▼
                                          merchant payout
                                                │ events
                                                ▼
                        Stellar RPC getEvents ──▶ keeper / indexer ──▶ REST · SSE · signed webhooks
                                                  (SQLite)                    │
                                                                              ▼
                                                                web app (reads; writes go to Varial)
```

## How Standing uses Stellar

| Stellar feature | Used for |
|---|---|
| **Soroban contract** | Plans, subscriptions, charge rules, cancel, failure records. The contract never holds a balance. |
| **SEP-41 token allowance** (`approve` / `transfer_from`) | The subscriber's cap. `subscribe` approves on the subscriber's behalf, inside the same signed call that pays period 1. |
| **Stellar Asset Contracts** | The tokens charged: native XLM and Circle's testnet USDC (`CBIELTK6…DAMA`). Any SAC works; the app names only those two. |
| **Soroban authorization** (`require_auth`, signed auth entries) | One signature from the subscriber covers both the nested `approve` and the first `transfer_from`. Because the signature covers every argument, the allowance expiry is passed in by the client (D-009). |
| **Contract events** (`#[contractevent]`) | `plan_created`, `plan_archived`, `subscribed`, `charged`, `charge_failed`, `credited`, `subscription_cancelled`. They are the only input to the indexer. |
| **Stellar RPC** (`simulateTransaction`, `sendTransaction`, `getEvents`, `getLatestLedger`) | The web app simulates before asking for a signature, so refusals show as errors with no fee. The keeper syncs with `getEvents` and a cursor. |
| **Ledger timestamp** | Periods are in seconds of ledger time. Retries wait `min(period / 4, 1 day)`. |
| **Storage TTL** (`extend_ttl`) | Plans and subscriptions are extended to about 120 days on every write (see the risks in `SECURITY.md`). |
| **Freighter** (`@stellar/freighter-api`) | Signing in the browser. The app checks the wallet's network passphrase before it signs. |
| **Stellar Expert** | Every receipt and every ID in the UI links to the testnet explorer. |

## Contract (`contracts/billing`)

**State.** Plans and subscriptions live in persistent storage, keyed by a counter id. The two counters live in instance storage.
- A plan has: `merchant`, `payout`, `token`, `amount`, `period`, `name`, `active`.
- A subscription has: `plan_id`, `subscriber`, `status` (`Active`, `PastDue` or `Cancelled`), `next_charge_at`, `periods_paid`, `cycles`, `failed_attempts`, `last_failed_at`.

**Calls.**

| Call | Signed by | Effect |
|---|---|---|
| `create_plan(merchant, payout, token, amount, period, name)` | merchant | New plan. Its terms can never be edited. |
| `archive_plan(id)` | merchant | No new subscribers; existing ones keep billing. |
| `subscribe(subscriber, plan, cycles, live_until_ledger)` | subscriber | Allowance += `amount × cycles`, then period 1 is paid. |
| `charge(id)` | anyone | Pays one period if it is due, or records a failure. |
| `cancel(caller, id, live_until_ledger)` | subscriber or merchant | Stops charges. A subscriber's cancel also removes this subscription's remaining share from the allowance. |
| `credit_period(id)` | merchant | Records a period paid outside the contract. It only moves the next charge later. |
| `plan`, `subscription`, `is_due`, `plan_count`, `subscription_count` | — | Reads. |

**Errors.**

| # | Name | # | Name |
|---|---|---|---|
| 1 | PlanNotFound | 8 | InvalidPeriod |
| 2 | PlanInactive | 9 | InvalidCycles |
| 3 | SubscriptionNotFound | 10 | NameTooLong |
| 4 | SubscriptionCancelled | 11 | NotAllowed |
| 5 | NotDue | 12 | Overflow |
| 6 | RetryTooSoon | 13 | SubscriptionComplete |
| 7 | InvalidAmount | | |

The web app explains each one in plain words (`apps/web/src/lib/format.ts`).

**Why the allowance is shared.** A SEP-41 allowance is one number per (owner, spender). Every subscription a customer holds in one token therefore draws on the same allowance. The contract keeps each subscription inside its own cap (`cycles`), and keeps the total right on subscribe and cancel. D-011 and D-013 record the two bugs this caused, and how they were fixed.

## Client and projections (`packages/`)

- **`billing-client`** is generated by `stellar contract bindings typescript` from the deployed wasm. It is not edited by hand.
- **`core`** turns raw RPC events into typed events (`decodeEvent`), then into state (`project`). On top of that state it computes:
  - each subscription's charge state: `chargeState` returns `due`, `not_due`, `retry_wait`, `cancelled` or `completed`;
  - the due list (`dueList`);
  - monthly recurring revenue per token (`monthlyRevenue`, normalised to 30 days).

  These are pure functions, tested on events captured from testnet. The keeper and the web app both use them, so the screens and the charger agree on what is due.
- **`core/ledger`** builds the same state from contract storage instead of events (`fromLedger`). It reads the instance entry for the plan and subscription counters, then each `Plan(id)` and `Subscription(id)` entry. Storage holds the current state for as long as the entries live; the RPC keeps events for about 7 days. Events still in that window add what storage lacks: charge history, transaction hashes, and who cancelled. A test checks that both paths agree on testnet data.

## Keeper (`apps/keeper`)

Each tick, about every 5 seconds:
1. **Sync.** `getEvents` from the saved cursor, or from `START_LEDGER` on first start, into SQLite (`node:sqlite`). If the RPC has already dropped ledgers the store needed, the gap is recorded and logged. A store is bound to one contract ID.
2. **Publish.** New events go to SSE clients (`/v1/stream`) and to webhook URLs, signed with HMAC-SHA256 over `timestamp.body`.
3. **Charge.** With `KEEPER_SECRET` set, it sends `charge(id)` for each due subscription after a 5-second grace past the boundary. A refusal in simulation costs nothing.

REST endpoints:
- `/v1/status`, `/v1/plans`, `/v1/subscriptions`, `/v1/subscriptions/:id`, `/v1/due`, `/v1/revenue`;
- `/healthz`.

The keeper is a convenience: if it stops, any account can send the charges, and the contract refuses anything that is not due.

## Hosted read API (`apps/web/api`, Vercel)

The hosted site has no long-running process ([D-014](DECISIONS.md)):
- **`/v1/*`** is one serverless function with the keeper's JSON shapes. Each request reads contract storage through `getLedgerEntries` and recent events through `getEvents`, then runs the same `core` functions. Answers are cached at the edge for 4 seconds. `/v1/events` (newest first) stands in for the SSE stream.
- **Charges** are sent by whoever presses "Send this charge" on a due subscription in the merchant dashboard, signed in their own wallet.
- **`/api/cron`** charges every due subscription once a day (the Vercel Hobby limit), but only when `KEEPER_SECRET` and `CRON_SECRET` are set on the server.

## Web app (`apps/web`)

- **`/`** is the approved landing page, served as a static file.
- **`/app/*`** is a React 19 single-page app (Vite, Tailwind v4, react-router):
  - **Reads** come from the keeper, as a snapshot plus SSE, with a 30-second poll as fallback. Built with `VITE_LIVE=poll`, as on Vercel, it reads the hosted API every 8 seconds while the tab is visible.
  - **Writes** run in phases that follow the real state:
    1. build and simulate on RPC ("Checking with the network");
    2. sign in Varial, formerly Freighter ("Now sign in Varial");
    3. send and wait for the ledger ("Waiting for the network");
    4. show a receipt with the hash, ledger and time.
  - **Loading.** The Stellar SDK and the contract client load only when a write or a direct chain read starts. First-load JS is about 135 kB gzip.
  - **Guest view.** `?account=G…` shows any account's dashboard read-only, so the product can be toured without a wallet.

## Decisions

Every design choice, with its reason and its cost if wrong, is in [`DECISIONS.md`](DECISIONS.md). The ones that shaped this architecture:
- **D-008:** pivot to recurring billing;
- **D-009:** the client chooses the allowance expiry;
- **D-011:** the shared allowance;
- **D-012:** the shape of the web app;
- **D-013:** a per-subscription cap enforced by the contract.
