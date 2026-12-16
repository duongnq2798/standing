# Standing: landing page brief (v2 design round)

## What is sold

Standing is non-custodial recurring billing in stablecoins on Stellar. It is open source, MIT, and currently live on testnet.

How it works:
- A merchant publishes a plan: amount, token, period and a name. The plan never changes after that.
- The customer signs once in their own wallet. That one signature approves a capped allowance (price × number of periods) and pays the first period.
- After that, anyone may call `charge` when a period is due: the merchant's keeper, a cron job, or a third party. The contract enforces the rules, not the merchant.

The rules the contract enforces (all real and covered by tests):
1. **At most one charge per period.** A charge before the period starts is rejected (`Error(Contract, #5) NotDue`). Missed periods are skipped, never billed in bulk.
2. **The price cannot change.** A new price means a new plan, and the customer has to subscribe to it themselves.
3. **The cap is visible before signing:** price × periods, the most the customer can ever be charged. Up to 120 periods.
4. **The customer can cancel at any time.** Cancelling sets the allowance to 0 in the same transaction, and any later charge is rejected (`Error(Contract, #4)`).
5. **A failed charge is recorded on-chain.** A low balance marks the subscription "past due". Retries are rate-limited (at most once per ¼ period, capped at once a day). A retry still collects one period at most.
6. **The contract never holds funds.** Money moves straight from the customer to the merchant's payout address. The test suite checks this over 400 random steps.

Other facts:
- It is built on SEP-41 token allowances: `approve` and `transfer_from`. That means it works with USDC or any Stellar asset contract.
- Network fees are a fraction of a cent. Ledgers close in about 5 seconds.

## Who buys

- **Merchants:** small SaaS businesses, newsletters, communities and API sellers that want recurring revenue in USDC without card networks or custody. They also want customers worldwide, including Vietnam and Southeast Asia.
- **Developers:** people integrating it through the TypeScript client, REST/SSE and webhooks.
- **Second reader:** the subscriber, who lives with the charges and must be able to see and stop them.

## Main action

"Create a plan" (merchant). The secondary action is "See it on testnet" (the evidence).

## Real evidence (use as-is, never invent more)

- Contract (testnet): `CC3GLBPG34VBOKMELRBJVLSSGBGGP52KYUJXFQPEADAKXKSDURE5LHLC`
  - https://stellar.expert/explorer/testnet/contract/CC3GLBPG34VBOKMELRBJVLSSGBGGP52KYUJXFQPEADAKXKSDURE5LHLC
- Demo plan #1: "Demo plan: 1 XLM / minute", 3 periods.
- Transactions:
  - create_plan: https://stellar.expert/explorer/testnet/tx/319bad12fde2e1d3924ebef6dba1a2b5073fb6ef2469ff7681a519f1d22fa41e
  - subscribe (first charge): https://stellar.expert/explorer/testnet/tx/e9bf3ef8577a522e2c6fc58f20cfedd64e41d031f7740fd1ecbcb4e400c97cb2
  - charge too early: rejected `Error(Contract, #5)`, no transaction
  - charge, period 2, called by a third party: https://stellar.expert/explorer/testnet/tx/b48cf56154e2b67ed4d6c1a5b7c4d84b3c436de9f125a36e10651995ec3a6175
  - cancel by subscriber (allowance now 0): https://stellar.expert/explorer/testnet/tx/82aa18586abdd6f51377d5a4575aa632b34a6c0b6c5b292f399cbd1bef591d87
  - charge after cancel: rejected `Error(Contract, #4)`
- 14 contract unit tests, including the 400-step invariant test.

## Honesty rules (hard)

- No invented customers, logos, testimonials, user counts, revenue, TVL or "trusted by". No fake stats.
- Example data inside a UI mock is clearly a mock: use plausible plan names such as "Pro plan · 5.00 USDC / month". Never put a fake company's logo in a "customers" strip.
- Testnet only, and the contract is unaudited. State this where money is committed and on a limits line. Do not use a scary banner.
- No violet or lavender (taste-skill rule).
- Real full-colour icons only for things really used: Stellar, USDC, TypeScript, Rust. Use `icons.mjs`.

## Kind for taste-skill

- page type `software`, site-kind `software`, kind `software` (fintech developer tool)
- radius `sharp` (fintech / developer tool)
- Language: English
