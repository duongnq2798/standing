# PROJECT SELECTION

> Planning document, written 2026-12-12 (before the submission period).
> Working name **Pigeonhole** (placeholder — final name TBD).

## Selected: opportunity A — self-reconciling deposit addresses on Stellar

**One line:** Give every invoice, order or customer its own Stellar deposit address on a single treasury contract. Payments reconcile themselves, with no memos, from any wallet, including contract wallets and agents.

### Why it wins against the alternatives
1. **Painful, frequent, documented problem.** Lost or forgotten memos are a long-standing Stellar support issue (exchange and wallet help pages; SDF's SEP-29). Every business that accepts stablecoins has to reconcile payments.
2. **Made possible by 2026 Stellar.** CAP-84 (Protocol 30, live on testnet since early November 2026) lets a contract have unlimited `W…` sub-addresses. Before this, a smart-contract treasury could not have per-payment addresses. Contract and passkey wallets pay through SAC `transfer`, which cannot carry a memo, so for them a muxed address is the only way to tag a payment.
3. **No surveyed product uses W addresses for merchants yet.** Existing Stellar invoice tools (PayStell, link2pay, Invoisio) use memos or a single address.
4. **Demonstrable end to end in about 60 seconds.** Create invoice → pay to its W address from a wallet or the CLI → dashboard flips to *paid* with a transaction hash → merchant withdraws from the vault.
5. **Solo-feasible.** Small contract surface, well-understood indexer pattern, no cross-chain dependency on the critical path.
6. **Real business beyond the hackathon.** Checkout/API for merchants, exchanges and platforms; webhooks; accounting export.

### What makes it more than "an invoice app"
- **Programmable treasury.** Funds land in a Soroban vault the merchant controls, not in a hot wallet the gateway controls.
- **Trust-minimized reconciliation.** Invoice state is a pure function of public on-chain events. An open-source verifier can recompute any invoice's status from RPC without our server.
- **Two payment paths into one vault:**
  - a plain `transfer` to the W address, which works with any wallet, exchange withdrawal, script or agent;
  - an optional `pay(invoice)` contract call that records an on-chain receipt.

### Honest constraints (to be stated in the README)
- The vault contract cannot see the mux id. Deposits are attributed off-chain from `transfer` events, but that attribution is publicly verifiable.
- Wallet support for sending to W addresses is unverified. The checkout builds the transaction itself and asks the wallet only to sign it.
- Testnet only. Contracts are unaudited.
- RPC keeps events for about 7 days, so the indexer must run continuously. Longer history needs a persistent store or a data provider.

### Target users (first segment)
Small online merchants, SaaS and digital-goods sellers, and platforms/marketplaces that already accept USDC on Stellar or want to. They currently use a static address with memo instructions and match payments by hand or in spreadsheets.

Next steps: `IMPLEMENTATION_PLAN.md`, `DECISIONS.md`.
