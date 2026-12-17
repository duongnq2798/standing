# Security review

_Self-review by the developer, 2026-12-16. **The contract has not been audited by a third party.** It runs on Stellar testnet only._

This file covers four things:
- what each party can and cannot do;
- how each rule is enforced, and where;
- the bugs found so far;
- the risks that remain.

Code references point to [`contracts/billing/src/lib.rs`](../contracts/billing/src/lib.rs) unless stated otherwise.

## Parties and what they can do

| Party | Can | Cannot |
|---|---|---|
| **Subscriber** | Subscribe (signs the allowance and period 1). Cancel their own subscription. Revoke or change the allowance in their wallet at any time. | Pay less than the plan's price for a period that is charged. |
| **Merchant** | Create plans. Archive a plan (no new subscribers). Cancel a subscriber's subscription. Credit a period paid outside the contract (`credit_period`). | Change a plan's price, period, token or payout. Charge early, twice in one period, past the allowed periods, or after a cancel. Change the subscriber's allowance. |
| **Anyone** (including the keeper) | Call `charge(id)`. | Choose the amount or the recipient. Charge when nothing is due. Retry a failed charge before the wait is over. |
| **Token contract** | Hold balances and allowances (SEP-41). | — It is chosen by the merchant. See "Token choice" below. |
| **Keeper / indexer** | Read events. Send due charges with its own key, which pays fees only. | Move funds anywhere other than the plan's payout. Its data is only shown in the UI; every write is simulated against the chain. |

## Rules and where they are enforced

| Rule | Enforced by | Test |
|---|---|---|
| At most one charge per period, and never before the period starts | `check_due`: `now < next_charge_at` gives `#5 NotDue`. `mark_paid` moves `next_charge_at` forward by at least one period, and skips missed periods instead of billing them in bulk | `charge_pulls_exactly_one_period_when_due`, `missed_periods_are_skipped_not_charged_in_bulk`, `never_charges_more_than_one_period_per_period` (400 pseudo-random time jumps) |
| A subscription is charged at most `cycles` periods | `check_due`: `periods_paid >= cycles` gives `#13 SubscriptionComplete`. `credit_period` checks the same | `a_finished_subscription_cannot_spend_another_subscriptions_allowance`, `credited_periods_count_toward_the_cap` |
| The total across a subscriber's subscriptions in one token never exceeds what they approved | The token's allowance check in `transfer_from`. `subscribe` adds `amount × cycles` to the current allowance; a subscriber's `cancel` subtracts what that subscription could still take | `two_subscriptions_share_one_allowance_without_clobbering` |
| No charge after a cancel | `check_due`: `Cancelled` gives `#4` | `subscriber_cancel_revokes_allowance_and_stops_charges` |
| Fixed price | There is no function that writes a plan except `create_plan` and `archive_plan`, and `archive_plan` sets only `active` | by construction |
| Funds go only to the plan's payout | `transfer_from(this, subscriber, plan.payout, plan.amount)`. The contract never holds a balance | `never_charges_more_than_one_period_per_period` asserts the contract's balance stays 0 |
| A failed charge is recorded and retries are rate-limited | `charge` catches a failed `transfer_from` (`try_transfer_from`), marks the subscription `PastDue` and emits `charge_failed`. Retries wait `retry_interval = min(period / 4, 1 day)`, or get `#6 RetryTooSoon` | `revoked_allowance_marks_past_due_and_rate_limits_retries`, `low_balance_fails_then_recovers_after_top_up` |
| Only the subscriber or the merchant can cancel | `cancel`: `caller.require_auth()`, then `#11 NotAllowed` for anyone else | `merchant_can_cancel_but_strangers_cannot` |
| Inputs are bounded | Amount above 0 (`#7`). Period from 60 s to 400 days (`#8`). Cycles from 1 to 120 (`#9`). Name at most 64 bytes (`#10`). `amount × cycles` and the allowance sum use checked arithmetic (`#12`) | `create_plan_validates_input`, `subscribe_rejects_bad_input` |

Every write function calls `require_auth` on the account it acts for, except `charge`, which is meant to be callable by anyone.

## Bugs found so far

All three were found by running real flows or by reviewing the code, and none of them reached a user. Each led to a redeploy; the superseded deployments are listed in `PROJECT_STATUS.md`.

| ID | Bug | How it was found | Fix |
|---|---|---|---|
| D-009 | `subscribe` computed the allowance expiry inside the contract. The value changed between simulation and execution, so the subscriber's signature over the nested `approve` failed (`Error(Auth, InvalidAction)`) | The first real `subscribe` on testnet. Unit tests with `mock_all_auths` could not catch it | The client passes `live_until_ledger` |
| D-011 | Each `subscribe` replaced the shared allowance, and each cancel set it to 0, breaking the subscriber's other subscriptions | The merchant dashboard showed an allowance that the chain did not have | Add on subscribe; subtract one share on cancel |
| D-013 | With a shared allowance, a subscription past its last period could still be charged, using another subscription's share | This review | `#13 SubscriptionComplete` in `charge` and `credit_period` |

The lesson behind all three: an allowance is per (subscriber, spender), not per subscription. Every rule that depends on a subscription's own budget has to be checked by the contract itself.

## Remaining risks

| Risk | Impact | Current mitigation | Possible next step |
|---|---|---|---|
| **Token choice.** The merchant picks the token contract. A fake token could be named to look like USDC | A subscriber approves a worthless or hostile token. The contract's own rules still hold, but the token is not what they expected | The app names only XLM and Circle's testnet USDC. Any other token is labelled "tokens" and its contract ID is shown in full before signing | An allowlist per deployment, or showing the SAC's issuer |
| **Leftover allowance after a merchant cancel.** Only the subscriber can lower their allowance, so the merchant's cancel leaves that subscription's share in place | The extra allowance cannot be spent: every live subscription is held to its own `cycles`. It stays until it expires or the subscriber revokes it | Each subscription's cap is checked by the contract (D-013). The limits page tells users they can revoke in the wallet | The portal could offer "remove unused allowance" |
| **Storage lifetime.** Plans and subscriptions are extended to about 120 days on every write. The contract instance is extended on `create_plan` and `subscribe`. Periods can be up to 400 days | An entry untouched for longer than its TTL is archived and must be restored before the next call | Most demo and monthly plans write every period | Have the keeper extend TTLs, or cap the period at the TTL |
| **Allowance expiry.** The token allowance lasts about 170 days, the network maximum | Longer subscriptions stop charging when it expires (the charge fails and is recorded) until the subscriber approves again | Stated on the limits page | A "renew allowance" action in the portal |
| **The indexer's view.** "Can still take" is computed from the subscription's cap, not read from the token | If the subscriber revokes in their wallet, the screen shows a higher figure until a charge fails | Stated on the limits page. Writes always simulate on chain first | Read the live allowance for the connected account |
| **Keeper key.** The keeper holds a hot key | If stolen, the thief can spend its fee balance. They cannot redirect funds: amount and payout are fixed by the plan | Keep only fee money on it. The keeper deletes `KEEPER_SECRET` from its environment after reading it. Without a key it only indexes | — |
| **Webhooks** | A forged or replayed event at the merchant's endpoint | `x-standing-signature: t=…,v1=HMAC-SHA256(secret, "t.body")`. The receiver helper checks with a constant-time compare and rejects timestamps older than 5 minutes (`apps/keeper/src/webhooks.ts`) | Event IDs for de-duplication on the receiver |
| **Front end** | A tampered UI could ask the user to sign something else | No keys in the app; the wallet (Varial, formerly Freighter) shows what is signed. No third-party scripts, fonts or trackers. The plan name, which is untrusted, renders as plain text in the mono face. The e2e test-wallet hook is compiled only in dev and e2e builds (checked: it is absent from the production bundle) | Content Security Policy headers on the hosting |
| **No audit** | Unknown bugs | 17 contract tests (one checks the invariants over 400 pseudo-random time jumps), clippy with `-D warnings`, real testnet runs of every path | A third-party audit before any mainnet use |

## Out of scope

The design leaves these out on purpose:
- mainnet;
- custody of funds (there is none);
- usage-based billing, proration and plan changes (a price change is a new plan the customer opts into);
- smart-account or passkey subscribers.
