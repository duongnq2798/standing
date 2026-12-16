# @standing/keeper

Indexer and keeper for the Standing billing contract.

- **Sync:** reads the contract's events from Soroban RPC `getEvents` into SQLite (`node:sqlite`). It starts from `START_LEDGER`, then resumes from the saved cursor. If the RPC has already dropped ledgers the store still needed, the keeper records and logs that gap.
- **Charge:** with `KEEPER_SECRET` set, it calls `charge(id)` for every subscription that is due. A subscription is due once the next period has started and any retry wait after a failed charge is over; the check mirrors the contract's own `check_due`. The keeper account only pays fees: the tokens go from the subscriber to the merchant's payout address. A refusal in simulation (for example `#5 NotDue`) costs no fee and is logged.
- **Serve:**
  - REST: `GET /v1/plans`, `/v1/subscriptions`, `/v1/subscriptions/:id`, `/v1/due`, `/v1/revenue`, `/v1/status`.
  - Server-Sent Events: `GET /v1/stream`, one `event: <type>` per contract event. A client can resume with `Last-Event-ID`.
  - Webhooks: signed POSTs. Each carries the header `x-standing-signature: t=<unix>,v1=<hex HMAC-SHA256 of "t.body">`. The keeper retries with backoff. A receiver checks the signature with `verifyWebhook(secret, body, header)` and rejects timestamps more than 5 minutes old.

```bash
pnpm --filter @standing/keeper build
# index and serve only
node --disable-warning=ExperimentalWarning apps/keeper/dist/main.js
# also charge (testnet): the secret comes from your local keystore and is never written to disk by the keeper
KEEPER_SECRET="$(stellar keys show <your-keeper-identity>)" node --disable-warning=ExperimentalWarning apps/keeper/dist/main.js
```

| Variable | Meaning | Default |
|---|---|---|
| `RPC_URL` | Soroban RPC endpoint | SDF testnet |
| `CONTRACT_ID` | billing contract | the testnet deployment |
| `START_LEDGER` | first ledger to read | the contract's first event |
| `KEEPER_SECRET` | turns charging on; leave it unset to index only | unset |
| `WEBHOOK_URLS` | comma-separated endpoints; requires `WEBHOOK_SECRET` | unset |
| `PORT` | API port | `8787` |
| `DB_PATH` | SQLite file | `keeper.db` |
| `POLL_MS` | time between sync rounds | `5000` |
| `GRACE_SECONDS` | wait after each period boundary | `5` |

A store holds one contract's events. Started on a store made for another `CONTRACT_ID`, the keeper stops with an error instead of mixing them: give it a new `DB_PATH`.

The keeper's charges, failed charges and retries on testnet are listed in the root `README.md`.
