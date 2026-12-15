# COMPETITOR ANALYSIS

> Planning document, written 2026-12-12 (before the submission period). Every
> project named below has a source link. Limitation: DoraHacks BUIDL gallery
> pages refused automated fetching (HTTP 405), so past-hackathon galleries
> still need a **manual check** before final commitment.

## Context: how crowded is the field?

- **Stellar Agents hackathon** (DoraHacks, Mar 30–Apr 13 2026): ~600 hackers, 260+ projects built on x402/MPP. Highlights: Stellar 8004 (agent identity/reputation), MPP Router (Rozo), security-audit agent, mobile agent builder, Talos. — https://developers.stellar.org/meetings/2026/04/23
- **São Paulo Builder Summit** (Aug 2026): StellarPay (x402/MPP middleware) won agentic payments; a "Soroban agent CLI plugin gated by on-chain policy" was 2nd in tooling. — https://developers.stellar.org/meetings/2026/08/13
- Conclusion: anything centered on agents + x402 starts with a large originality handicap.

## A. Per-invoice / per-customer deposit addresses (muxed M + W addresses)

| Project | What it does | Address strategy | Link |
|---|---|---|---|
| PayStell | OSS merchant gateway, payment links | single address | https://github.com/PayStell |
| link2pay | invoices + pay links, XLM/USDC/EURC, webhooks | not documented | https://link2pay.github.io/docs-link2pay |
| Invoisio | invoices; Soroban payment-record contract | memo `invoisio-<id>` | https://github.com/Kaylahray/Invoisio |
| Beans Merchant SDK | merchant SDK | — | https://pub.dev/documentation/beans_merchant_sdk/2.0.0 |
| MugglePay / Artemis (Woo) | WooCommerce plugins (Artemis unmaintained) | memo | wordpress.org |
| Muney (SCF) | merchant SDK, reconciliation, El Salvador | — | https://communityfund.stellar.org/project/muney-app-ncm |
| Syklo Pay (SCF) | static QR → one address | single address | communityfund.stellar.org |
| Equillar | gives each contract an M address because memos were lost | M (classic muxed) | https://dev.to/icolomina/how-equillar-uses-stellar-muxed-accounts-4fhi |

**No project found using Protocol 30 muxed contract (W) addresses** for merchants/invoices.

**Structural gap:** smart-account / passkey wallets and agents pay via SAC `transfer`, which **cannot carry a memo**; Stellar docs say the sender must encode the ID in a muxed address (https://developers.stellar.org/docs/build/guides/transactions/send-and-receive-c-accounts). W addresses are destination-only, `transfer`-only, and surface the ID as `to_muxed_id` in events (JS SDK ≥ 17.3.0).

**Demand evidence:** memo-loss support pages at MoonPay, Kraken, LOBSTR, StellarTerm, Binance.US; SDF shipped **SEP-29** just to block memo-less payments (https://stellar.org/blog/developers/fixing-memo-less-payments). Circle's Stellar pay-ins still rely on address + memo.

## B. Agent wallets with spending limits / allowlists — **crowded**

Agent Card / 402md (OZ smart account, daily + per-tx limits, freeze/rotate, dashboard; allowlist listed as future work) · Policywright (SCF) · Fortexa · Warden · SCF MandateRegistry proposal · summit runner-up CLI plugin. OpenZeppelin already ships audited spending-limit policies; SDF markets x402 spending limits as built in. Remaining gap: on-chain per-merchant caps — thin.

## C. x402 / MPP payments dashboard — open on Stellar, weak demand

x402scan (Stellar coverage unconfirmed), x402stats/x402data (Base/Solana), Vellar, agentmarket-pro, SearchPay dashboards, Bitquery APIs. Stellar x402 volume is small next to Base (~138M payments on Base per Chainalysis). Audience is mostly builders/SDF.

## D. Borrow against tokenized RWAs — live already, permissioned assets

Templar runs RWA markets (Centrifuge/Etherfuse) with ~$26–30M TVL; Blend has RWA pools; RedStone added a USDY SEP-40 feed for Blend/Templar. Gap is adoption (≈$2M of >$3B RWAs in Blend pools — https://crypto.news/stellars-3b-rwa-market-faces-a-2m-defi-gap/), and KYC-gated assets make a solo testnet demo hollow.

## E. Multi-oracle price guard — real need, low originality

Alula already ships a SEP-40 median aggregator with staleness and circuit breakers; `safe-oracle` crate (2026) wraps Reflector with deviation guards. Demand is proven: YieldBlox exploit (Feb 22 2026, ≈$10–11M) via a thin-market VWAP spike (https://halborn.com/blog/post/explained-the-yieldblox-hack-february-2026).

## F. Stablecoin payroll — saturated

PayZoll (1st at Stellar Build Better, SCF award), Bitwage (production), Airtm × Bridge, FeePrime, BloccPay, SwiftPay. No live Stellar anchor found that cashes USDC out to VND, so a Vietnam angle ends at "holds USDC".

## Summary ranking (research agent, before my own scoring)

1. **A — muxed-address checkout & reconciliation**: newest primitive, no prior art on W addresses, long-documented pain.
2. E — oracle guard: proven need, crowded by Alula / safe-oracle.
3. C — x402/MPP explorer: open but low demand, adjacent to overbuilt x402.
4. B — agent spending limits: crowded.
5. F — payroll: saturated.
6. D — RWA borrowing: live already, permissioned.

Final weighted scoring: `PROJECT_OPPORTUNITIES.md`.
