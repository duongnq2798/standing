# DoraHacks submission

Submitted on 2026-12-17 as https://dorahacks.io/build/55094. Text to paste into the BUIDL form. Every claim links to something a judge can open. Fields that are not ready yet are marked **TODO** and must not be filled with anything that does not exist.

## Name

Standing

## One line

Recurring stablecoin billing on Stellar: the customer signs a cap once, and a Soroban contract enforces it on every charge.

## Links

| | |
|---|---|
| Live app (testnet) | https://standing-billing.vercel.app |
| Source | https://github.com/duongnq2798/standing |
| Contract | [`CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV`](https://stellar.expert/explorer/testnet/contract/CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV) |
| Demo video | <https://youtu.be/rXI_oWPnk4s> (1:37, public on YouTube; also plays from the landing page's "Watch the demo" button). How it was made: `video/README.md` |
| Network | Stellar testnet |

## Description

**The problem.** A merchant paid in stablecoins on Stellar has two ways to bill every month. They can ask customers to pay by hand each time, and many will forget. Or they can hold customer funds or keys, which customers should not accept. Card networks solved this with stored payment details and chargebacks. On-chain there is no equivalent.

**What Standing does.**
1. A merchant publishes a fixed-price plan: token, amount, period and payout address. A plan can never be edited, so the price cannot change after customers sign up.
2. A customer subscribes with one wallet signature. Period 1 is paid at once, and the billing contract gets a SEP-41 allowance capped at the number of periods the customer chose. The customer sees that cap ("the most this can ever take") before signing.
3. Each later period can be charged by **any** account, once, after the period starts. The tokens go straight to the merchant's payout address. The sender pays only the network fee.
4. The customer can cancel at any time. Cancel removes that subscription's share of the allowance in the same transaction.

**What the contract enforces.** Each rule has a test and a testnet transaction ([README table](https://github.com/duongnq2798/standing#what-the-contract-guarantees)):
- at most one charge per period, and only after the period starts (`#5 NotDue`);
- no charge after a cancel (`#4 SubscriptionCancelled`);
- no charge past the periods the customer allowed, even when another subscription shares the allowance (`#13 SubscriptionComplete`);
- a failed charge, for example from a low balance, is recorded and retried after a wait (`#6 RetryTooSoon`);
- plans have no edit call.

**Who it is for.** Merchants selling software, data feeds, memberships or services to customers who hold USDC or XLM on Stellar. Also their customers, who get a hard cap and a cancel that takes effect at once.

**What was built in the submission period.**
- **Soroban contract** (Rust): 17 tests, including an invariant test and the shared-allowance cases.
- **TypeScript packages**: a client generated from the contract, plus `core`, which decodes events and computes due charges and monthly revenue from either events or contract storage (22 tests on real testnet data).
- **Keeper**: indexes every event into SQLite, serves REST and SSE, signs webhooks with HMAC, and sends due charges from a fee-only account (14 tests).
- **Web app**: subscribe with a hold-to-confirm button; a merchant dashboard with plans, subscribers, revenue and a "Send this charge" button; a customer's subscription list with cancel; and a limits page. It has 26 unit tests and 22 Playwright tests, including axe accessibility checks of six pages at 390, 768 and 1440 px and a real subscribe → keeper charge → cancel flow on testnet.
- **Hosting**: on Vercel, the hosted API reads contract storage directly, so it needs no database. A daily cron sends due charges.

**How Stellar is used.**
- Soroban for the billing rules.
- SEP-41 `approve` and `transfer_from` on the token's Stellar Asset Contract, so funds never pass through the contract's own balance.
- Contract events for the keeper's index, and `getLedgerEntries` for the hosted read path.
- Varial (formerly Freighter) for signing, through `@stellar/freighter-api`.

**Evidence on testnet.** The README lists 23 steps with their transactions. They include two subscriptions sharing one allowance, a refused charge past the cap, a failed charge recorded and recovered after the customer approved again, a charge sent by a third party from the hosted site, a subscribe and cancel signed in the real Varial wallet, and the refusals for early and post-cancel charges.

**What is not done.** Also listed in the README and on the app's `/app/limits` page:
- testnet only, and the contract is not audited;
- automated tests sign with a test wallet in Playwright; the real Varial extension was checked once by hand (connect, subscribe, cancel; transactions in the README), with the app run locally against the testnet contract;
- fixed-price plans only: no usage billing, trials or proration;
- on the hosted site, charge history covers the last 7 days the public RPC keeps, and the cron runs once a day.

## How to run

```bash
pnpm install
pnpm demo        # builds what is missing, starts the keeper on :8787 and the app on :5173
```

Requirements: Node 22.12 or newer and pnpm 10. Varial (formerly Freighter) set to Testnet is needed only to sign; every screen can be read without it.

## Judging criteria, and where to check them

| Criterion | Where to look |
|---|---|
| Working product (30) | The live app; the README evidence table; `pnpm demo`; `pnpm test` and `pnpm e2e` |
| Innovation (25) | A spending cap the customer chooses and a contract enforces, and charges that anyone can send with no hot wallet (README, "What the contract guarantees") |
| Market fit (25) | README, "Who it is for"; `docs/DECISIONS.md` D-008 (why this product, and what already exists) |
| Code quality (20) | `docs/ARCHITECTURE.md`, `docs/SECURITY.md`, `docs/DECISIONS.md` (D-001 to D-014), test counts above |

## Tags

Stellar, Soroban, stablecoin, USDC, subscriptions, payments, SEP-41
