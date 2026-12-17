# Demo script

There are two ways to see Standing:
- **a five-minute tour with no wallet**, for a judge;
- **a recorded walkthrough of about three minutes**, for the video.

Everything shown runs on Stellar testnet against contract `CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV`.

## A. Five-minute tour, no wallet

The quickest way needs no setup: open the same pages on the hosted site, replacing `http://localhost:5173` with `https://standing-billing.vercel.app`. The hosted site reads contract storage and refreshes every 8 seconds. Charge history there covers the last 7 days.

To run it yourself, start the keeper and the web app (`pnpm keeper` and `pnpm web`, see the README), then open these pages in order.

1. **<http://localhost:5173/>**: the landing page. Its evidence table links every call to Stellar Expert.
2. **[The merchant's dashboard](http://localhost:5173/app/merchant?account=GDRO5KTVZ4A5CY3QC5A3N3D33G7L7EGE7DDK44EKAJQL2RB6IFOHM55B)**: monthly recurring revenue, what has been collected, live subscriptions, what is due now, the plans, the subscribers and live events. Every figure comes from contract events.
3. **[The customer's subscriptions](http://localhost:5173/app/me?account=GDGCO27AWWEWUZUNXVNL5NJRKBADB7CCRQJXI7VURVRZ3ODQE45UXQXR)**. Each subscription shows its period meter, what it has paid, what it can still take, and its next charge. The list includes:
   - a finished one;
   - one that went past due and recovered;
   - one cancelled in the app.
4. **[Subscribe to plan 2](http://localhost:5173/app/subscribe/2)**. Change the periods and watch the cap: "the most this can ever take". The terms that cannot change are listed beside it.
5. **[Limits](http://localhost:5173/app/limits)**: where the guarantees stop.

## B. Recorded walkthrough (about 3 minutes)

The submitted video was made from this outline, recorded by script rather than by hand; see [`video/README.md`](../video/README.md). The table below remains the outline for a recording with Varial.

**Setup before recording:**
- Varial (formerly Freighter) on **Testnet**, with two accounts funded by Friendbot: a merchant and a customer.
- The keeper running with a testnet `KEEPER_SECRET`, so it charges on its own.
- The 1 XLM / minute demo plan exists, or the merchant publishes one in step 2.
- Browser at 1440 × 900, one tab.

| Time | Screen | Action | What to say |
|---|---|---|---|
| 0:00 | Landing page | Scroll to the hero | "Subscriptions for stablecoins on Stellar. The customer signs a cap; a Soroban contract enforces it; no one holds the money." |
| 0:15 | `/app/merchant`, merchant account | Connect Varial. Fill in a new plan: name, 1 XLM, every minute, payout. Hold to publish, then sign | "A plan's price, period, token and payout can never change. Holding the button means a stray click never signs." |
| 0:45 | Receipt | Point at the hash and the ledger, then copy the subscribe link | "Done only appears with a transaction hash." |
| 0:55 | `/app/subscribe/:id`, customer account | Set 3 periods and read the cap. Hold to subscribe, then sign | "One signature: the allowance, capped at 3 XLM, and period 1, paid now." |
| 1:25 | `/app/me` | Show the subscription: 1 of 3 paid, can still take 2 XLM, next charge in under a minute | "The customer sees exactly what can still be taken." |
| 1:40 | `/app/merchant` | Wait for the boundary. The live feed shows `charged`, and the meter fills period 2 | "Nobody pressed anything: the keeper sent the charge. Any account could have; the contract decides if it is due." |
| 2:10 | `/app/me` | Cancel, read the confirmation, hold, sign. The receipt shows "What it could still take: 1.00 → 0.00" | "Cancel takes effect in the same transaction. A later charge is refused with error 4." |
| 2:35 | README evidence table, Stellar Expert | Open the past-due and recovery rows, and the refused charge past the cap (#13) | "A failed charge is recorded on chain, retried after a quarter period, and recovers when the customer approves again." |
| 2:50 | Limits page | Scroll once | "Testnet only and not audited. This page lists what the contract does not promise." |

**Things to avoid on camera:**
- Never show a secret key, or a terminal that prints one.
- Say "testnet" whenever money appears. Testnet tokens have no value.
- Show no figure the screens did not compute from chain data.

## C. Reproducing the evidence yourself

From the command line, with the Stellar CLI and a funded testnet identity:

```bash
C=CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV
# a charge that is not due is refused in simulation, with no fee
stellar contract invoke --id $C --network testnet --source <identity> --send=no -- charge --subscription_id 1   # Error(Contract, #5)
# a finished subscription cannot be charged again
stellar contract invoke --id $C --network testnet --source <identity> --send=no -- charge --subscription_id 2   # Error(Contract, #13)
# a cancelled one neither
stellar contract invoke --id $C --network testnet --source <identity> --send=no -- charge --subscription_id 4   # Error(Contract, #4)
```

The full app loop also runs as a test: `pnpm e2e` (see the README).
