# Pigeonhole: Design Research

> Research written 2026-12-16. Sources are web docs, search results, and pages I opened in a browser that day. Anything marked **(observed)** I saw on the live page. **(docs)** means the vendor's documentation says it. **(reported)** means it comes from secondary sources or search summaries and has not been checked against a primary source. **(inference)** is my own reasoning. I did not log into any product dashboard, and Mobbin needs a login, so it was not used.

---

## 0. TL;DR

- Every serious competitor uses the same model: a deposit address per payment intent, matched automatically, with explicit states for underpaid, overpaid and late payments. Stripe calls it "deposit mode", Circle CPN uses "transient payment intents", BVNK has UNDERPAID, Coinbase has single-tx charges. **None of them visualise the address as a place.** They show a string and a QR code in a generic card. This is the gap Pigeonhole's slot metaphor fills.
- Stellar settles in one ledger, roughly 5–6 s (StellarExpert showed "Average ledger time: 5s" and "Ledger closing time: 6s", observed). The confirmation should be a single decisive moment. Do not borrow the "3/12 confirmations" progress bars from EVM.
- **Key finding (observed):** on StellarExpert, our own CAP-84 test tx renders the `W…` destination argument as **blank**, `transfer(GBI3…UZLF, , 1234567i128)`. The muxed ID only shows up inside the event data as `"to_muxed_id": 424242u64`, and the balance lands on the vault `CBIE…DAMA`. Our receipt therefore has to decode the W address itself and tell people what to look for on the explorer.
- **Recommended direction: "Sorting Office"** (Direction A below). It is a light, industrial, precise system built on a literal wall of numbered slots, using Archivo (variable width) and Martian Mono, warm paper and steel greys, and one vermilion signal colour. It borrows the ruled receipt from Direction B.

---

## 1. Competitive / adjacent product UX

### 1.1 Stripe: Checkout, Invoicing, stablecoins (incl. deposit mode)

**What I saw / read**
- **Hosted Checkout demo (observed, https://checkout.stripe.dev/checkout):** a two-pane layout with a configurator on the left and a preview on the right. The preview has a merchant monogram, product name, and a "Choose currency" segmented control (₫774,555 vs $28.80) with the FX line "1 USD = 26,894.2708 VND" underneath in small grey text. Next come the line item with thumbnail, subtotal, promo chip "SAVE10 · 10% off", tax "Enter address to calculate", and "Total due". Device toggles (desktop/mobile) and a country picker sit below.
- **Stablecoin Checkout (docs, https://docs.stripe.com/payments/accept-stablecoin-payments?payment-ui=checkout):** customers are "redirected to crypto.stripe.com to connect their crypto wallet". Funds settle in USD. Only USD line items. US businesses except New York.
- **Deposit mode (docs, https://docs.stripe.com/payments/deposit-mode-stablecoin-payments)** is the closest analogue to Pigeonhole. It is API-only. A PaymentIntent returns `next_action.crypto_display_details.deposit_addresses` per network, and the merchant must "Present the deposit address … along with the expected amount and supported tokens". Lifecycle: `requires_action` (shown as **Incomplete** in Dashboard) → `processing` → `succeeded`. Detection "can take a few minutes". Failure modes are spelled out: wrong network or asset, funds after expiry (can't be matched or returned), underpayment (doesn't complete), and overpayment (an excess under $1 is accepted and not refunded, $1 or more doesn't complete).
- **Invoicing partial payments (docs, https://docs.stripe.com/invoicing/partial-payments):** the hosted invoice page can't take a partial amount. Bank transfers to a **unique virtual account number** shown on the invoice can partially fund it. `amount_remaining` and a `partially paid` status appear in the portal.

**Strong**
- Honest, typed failure modes, plus a test helper that simulates success and failure hashes.
- Small trust cues are typographic and quiet: the FX rate line, totals hierarchy, and the processor footer.
- The "unique virtual account per invoice" idea is the fiat twin of a W address. Stripe proves merchants understand it.

**Weak**
- Deposit mode has **no hosted UI**. Every merchant builds its own address screen.
- Wrong-asset funds and late funds are unrecoverable. "Underpaid" simply doesn't complete, which leaves the payer stranded.
- Checkout looks the same for every brand. It is trusted because it is anonymous.

**Lesson for Pigeonhole:** match Stripe's state model and failure language. Beat it by (a) shipping the hosted address screen Stripe doesn't, and (b) making partial payments *accumulate* in the slot rather than fail.

### 1.2 Coinbase Commerce → Coinbase Business Checkouts

- **(reported/docs via search)** Legacy charges move through `NEW → SIGNED → PENDING → COMPLETED / EXPIRED / FAILED`. The FAQ claims fixed-price charges "cannot be underpaid or overpaid" because the wallet flow sends the exact amount (https://docs.cdp.coinbase.com/commerce/accepting-payment/faq). The newer Checkouts API uses `ACTIVE, PROCESSING, DEACTIVATED, EXPIRED` (+COMPLETED/FAILED in mapping docs) and webhooks `checkout.payment.success|failed|expired` (https://docs.cdp.coinbase.com/coinbase-business/checkout-apis/migrate-from-commerce/api-schema-mapping). The merchant help page about overpaid/underpaid payments returned 403 to my fetcher (https://help.coinbase.com/en/commerce/managing-account/payments). The search summary says it expects "a single blockchain transaction for each order" and that refunds need the customer's address.
- **Strong:** the exact-amount wallet flow removes the underpay class of error. Fulfil only on COMPLETED.
- **Weak:** it migrated product, name and API, so docs are split between two systems. The single-tx assumption breaks for people paying from exchanges.
- **Lesson:** make "Pay with wallet" the primary action because it sends the exact amount. The address and QR are the fallback for exchanges and other wallets, so they have to handle partial payments gracefully.

### 1.3 BVNK

- **(docs)** Exception scenarios (https://docs.bvnk.com/bvnk/use-cases/stablecoin-payments-for-platforms/exception-scenarios/):
  - **Underpayment:** the full amount is refunded to the sender.
  - **Overpayment:** only the excess is refunded, and the payment still goes "COMPLETE".
  - **Late payment** (Payment Links only): the full amount is refunded.
  - **ON_HOLD / Manual Review / RFI** compliance states.
- Underpayment status goes PROCESSING → **UNDERPAID**. A merchant tolerance buffer (for example 5 USDT on a 100 USDT request) auto-accepts small shortfalls (https://help.bvnk.com/hc/en-us/articles/33184508164242-Underpayment-Overpayment-and-Late-Payment-scenarios, https://docs.bvnk.com/bvnk/use-cases/stablecoin-payments-for-platforms/underpayments/).
- **Strong:** the most complete exception vocabulary in the set, and the **tolerance buffer** is a good merchant setting.
- **Weak:** the docs don't describe what the *payer* sees on the hosted page in these states. Refund-by-default on underpayment is costly on chains with fees. Stellar fees are tiny, but it is still bad UX.
- **Lesson:** adopt the tolerance buffer as a merchant setting. Show the payer the exception state explicitly, which BVNK's docs don't show.

### 1.4 Bridge.xyz (Stripe)

- **(docs)** A "Liquidation Address" is "a permanent payment route which ties a blockchain address to either a bank account or another blockchain address". Funds auto-"drain" to the destination, with drain history and `liquidation_address.drain` webhooks. Virtual accounts are the fiat-in twin (https://apidocs.bridge.xyz/docs/liquidation-address, https://apidocs.bridge.xyz/platform/orchestration/liquidation_address/drains).
- **Strong:** "permanent route" is a clear mental model, and "drain" is a vivid verb for settlement.
- **Weak:** one address per (customer, chain, currency), so it isn't per-invoice. API-only, with no payer UI.
- **Lesson:** our vault-plus-slots model is the per-invoice version of this. Bridge's vocabulary of routes and drains shows that physical metaphors work in money infrastructure.

### 1.5 Circle: CPN / Mint payins

- **(docs)** "Create a payment intent, share the deposit address Circle assigns, and reconcile transfers as they settle." **Continuous** intents give a stable address. **Transient** intents carry a fixed amount and an expiry. Intent states are `pending / paid / failed / expired`. Payment states are `pending / paid / failed`. Funds that arrive after expiry "are still credited to your account but don't match the expired intent". Underpayment and overpayment are not modelled (https://developers.circle.com/cpn/managed-payments/references/payment-intent-states.md, https://developers.circle.com/cpn/stablecoin-payments).
- **Strong:** the continuous/transient split is exactly our "customer slot vs invoice slot" distinction.
- **Weak:** no payer UI, and no partial-payment model.
- **Lesson:** offer **two slot kinds**. *Invoice slots* (one-off, amount, optional due date) and *standing slots* (per customer, any amount, never expire). Both are just muxed IDs.

### 1.6 Request Network / Request Finance

- **(reported)** The invoice status flow is draft → awaiting payment → paid, with automatic notifications. Reviews praise its simplicity. The protocol has a payment widget and checkout demo (https://request.network/invoicing, https://docs.request.network/building-blocks/templates/request-invoicing, https://medium.com/request-network/automatic-invoice-payment-notifications-for-both-the-issuer-recipient-a891200668db).
- **Strong:** invoice-first framing (document, then payment), which suits B2B.
- **Weak:** I couldn't find a description of the payer screen. Crypto-native framing ("every invoice is a blockchain transaction") is aimed at crypto teams, not merchants.
- **Lesson:** the invoice *document* should look like a real, printable invoice (Direction B's ledger idea), with the slot address as its payment instruction, like an IBAN on a bank invoice.

### 1.7 Helio → MoonPay Commerce

- **(docs)** Pay Links are hosted pages, and the Checkout Widget is embedded. Display modes: `inline | button (modal) | new-tab`, with new-tab suited to mobile and QR. Callbacks: `onStartPayment, onPending, onSuccess, onError, onCancel`. `themeMode` is light/dark only. Brand colours come from dashboard Themes, and the old per-colour props are deprecated. `customTexts` overrides button labels. Phantom needs domain allowlisting to avoid "transaction safety warnings" (https://dev.commerce.moonpay.com/docs/checkout-widget, redirected from docs.hel.io).
- **Strong:** a clean callback set that maps one-to-one to UI states. The three display modes are a good embed API.
- **Weak:** theming is reduced to light/dark plus dashboard themes, so the widget looks the same everywhere. A wallet-safety-warning risk is a trust problem.
- **Lesson:** copy the **event vocabulary** for our JS SDK and webhooks (`slot.pending`, `slot.partial`, `slot.paid`, `slot.overpaid`, `slot.expired`). Copy the three embed modes.

### 1.8 Solana Pay

- **(docs)** Transfer request URI `solana:<recipient>?amount&spl-token&reference&label&message&memo`. The merchant generates a unique **reference** public key per payment and finds the tx with `findReference`. `createQR` renders an SVG QR (https://solana.com/docs/tools/solana-pay/quickstart/transfer-requests, https://solana.com/docs/tools/solana-pay/specification/version1).
- **Strong:** a standard URI means any wallet can scan it, and the reference key avoids memos.
- **Weak:** the reference key is a side channel. A payer from an exchange can't include it. W addresses are strictly better: the *address itself* is the reference.
- **Lesson:** this is our pitch line. "Solana Pay needs a reference key; Stellar now puts the reference inside the address." Provide a SEP-7 URI QR alongside a raw-address QR.

### 1.9 Mercury and Ramp (fintech brand benchmarks, not crypto)

- **Mercury (observed, https://mercury.com):** the full-bleed hero is a photographic landscape with a desk and laptop on a hilltop, and scrolling zooms into the laptop screen. The headline "Radically different banking" is set in the custom **Arcadia / Arcadia Display** (computed font-family). Primary CTA is a rounded periwinkle pill. A regulatory line sits in a translucent bar at the bottom of the hero ("Mercury is a fintech company, not an FDIC-insured bank…"). *Strong:* calm, premium, and the regulatory disclosure is a designed element. *Weak for us:* the photographic mood is expensive to make and generic for a dev product.
- **Ramp (observed, https://ramp.com):** headline "Time is money. Save both." in **Lausanne** (body Inter) on white with a faint dot-grid background. A live, mono-numeral ticker reads "US CORPORATE PAYMENTS PROCESSED BY RAMP 1.0466733%", and a bottom marquee reads "AGENTS AT WORK TODAY: … PROCESSED 3,797,792 · ACCOUNTING FIELDS CODED 4,332,475 · EXPENSES REVIEWED 570,434". The product screenshot shows a real invoice ("Zain's Boba Shop INV# IN4434"). The CTA is chartreuse. *Strong:* live numbers as texture, and real documents in the hero. *Caveat:* the brief bans fake stats, so **our** live numbers must come from the testnet vault (real ledger number and slot count), never invented.

### 1.10 Linear-style dev tools (Linear, Vercel, Raycast)

- **Linear (observed, https://linear.app):** white announcement strip above a **dark, rounded "device" frame** that holds the whole hero. Headline at 44px "Where your teams plan, build, and review software" in **Inter Variable**, with **Berkeley Mono** for code (computed). A real product UI follows directly under the CTA. Linear's own post says the 2026 refresh makes secondary navigation "recede" so content leads (https://linear.app/now/behind-the-latest-design-refresh).
- **Vercel (observed, https://vercel.com):** pure black, **Geist Sans / Geist Mono** (OFL, https://github.com/vercel/geist-font). One luminous triangle is the only illustration, and the logo strip sits at the bottom of the fold.
- **Raycast (observed, https://www.raycast.com):** bg `#07080A` (rgb 7,8,10), headline fades in, floating pill nav. Inter + GeistMono + JetBrains Mono.
- **Strong:** one hero object, real product UI, mono as a second voice.
- **Weak (for us):** dark + glow is now the default dev-tool look, close to the "generic Web3" the brief bans. Being light is a differentiator.

### 1.11 Stellar-native

- **PayStell (observed, https://github.com/PayStell):** five MIT repos (backend, Soroban contracts, website, landing, Kotlin mobile). The org page has no UI description. The earlier competitor scan notes it uses a single address (see `docs/COMPETITOR_ANALYSIS.md`).
- **link2pay (docs, https://link2pay.github.io/docs-link2pay):** a unique link per invoice, payment "without registration", XLM/USDC/EURC, status "PAID" detected in "3-5 seconds", Freighter on desktop with "network mismatch warnings", and **SEP-7 deep links** on mobile. Webhooks are listed with no payload docs. QR and memo handling aren't documented. *Strong:* the network-mismatch warning and the honest 3–5 s claim. *Weak:* thin states (PAID only), and it hasn't been checked against W addresses.
- **LOBSTR / SEP-7 (docs/reported):** SEP-7 `web+stellar:pay` URIs are meant for QR codes and deep links (https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0007.md, https://developers.stellar.org/docs/build/apps/wallet/sep7). LOBSTR's own support pages describe its QR scanner for WalletConnect and signer connections. I found no current LOBSTR doc confirming SEP-7 `pay` support (https://lobstr.freshdesk.com/support/solutions/articles/151000183963). **Unverified**, so test it on a device.
- **Varial (formerly Freighter) (reported):** renamed late Oct 2026, adds a Discover directory, swaps, price charts, collectibles, and Blockaid transaction warnings (https://blockchain.news/news/stellar-freighter-rebrands-varial-discover-directory). Blockaid warnings mean our contract and domain need to look legitimate to the scanner, like the Phantom allowlisting issue at MoonPay. Wallet support for *sending to* W addresses is still **unverified** (see `docs/STELLAR_ECOSYSTEM_ANALYSIS.md`).
- **StellarExpert (observed, https://stellar.expert/explorer/testnet):**
  - Dark teal-slate theme. Bordered panels for Asset Statistics, 24h Ledger Statistics, and Ledger (number, success/failed counts, "Ledger closing time: 6s", "Protocol version: 30"). Sparkline price columns.
  - Addresses are truncated to `GBI3UM…3QUZLF` (6+6) in summaries and `GBI3…UZLF` (4+4) inline, each with a small **identicon glyph**.
  - On our tx page, `transfer(GBI3…UZLF, , 1234567i128)` shows the **W argument as empty**. The event row reads `["transfer", GBI3…UZLF, CBIE…DAMA, "native"] {"amount": 1234567, "to_muxed_id": 424242}`.
  - *Strong:* dense, factual, and it shows the muxed ID in event data. *Weak:* it can't show the W address yet, and its look is the old crypto-explorer style.
  - **Consequence:** our receipt must be the readable record, and the explorer link is the proof. Label it "Verify on StellarExpert. Look for `to_muxed_id 424242`."

### 1.12 Cross-product synthesis

| Concern | Best-in-class | Pigeonhole move |
|---|---|---|
| State model | Stripe deposit mode, BVNK | `open → partial → paid` / `overpaid` / `late` / `expired-but-credited`. Never "lost funds". |
| Partial pay | BVNK tolerance buffer, Stripe `amount_remaining` | Slot **accumulates**. QR amount re-computes to the remainder. A merchant buffer setting. |
| Address presentation | none do it well | Chunked mono, emphasised head and tail, decoded "Slot 424242 → Vault C…". |
| Exact-amount path | Coinbase wallet flow | "Pay with wallet" primary (app builds the `transfer`, wallet only signs). Address and QR secondary. |
| Expiry | Circle (late funds credited) | Address never dies, so no false urgency. A countdown only for quoted FX or merchant due dates. |
| Event API | MoonPay callbacks | `slot.*` events mirrored in SDK and webhooks. |
| Trust cues | Stripe quiet typography, Mercury disclosure bar | Network badge (TESTNET), vault contract ID, ledger number, explorer proof. All real. |

---

## 2. Design inspiration (11 references)

| # | Reference | URL | What I saw | Borrow |
|---|---|---|---|---|
| 1 | **Teenage Engineering** | https://teenage.engineering | **(observed)** Black top bar with tiny line-icon nav (products/store/latest/finder) in their custom `te-20` face. Below it, the 2026 advent calendar: a **grid of light-grey numbered cells (1, 2, 3, 4…)**, each holding a soft white embossed object, with hairline cell borders and small corner numbers. | **The pigeonhole wall itself.** Numbered cells with corner indices, hairline joints, objects in recesses. Industrial calm and tiny technical labels. |
| 2 | **Linear** | https://linear.app | **(observed)** Dark rounded hero frame inside a white page. Inter Variable 44px plus Berkeley Mono. Real app UI right under the CTA. | The "device frame" hero holding a real dashboard. Mono as the data voice. Receding chrome. |
| 3 | **Vercel** | https://vercel.com | **(observed)** Black page, Geist Sans/Mono, one geometric hero object, logo strip at the fold. | One hero object only (for us, the wall). Geist proves an OFL sans plus mono pair can carry a brand. |
| 4 | **Stripe Sessions 2025** | https://stripe.com/sessions/2025 | **(observed)** White page with a year-tab row (2026, 2025, 2024…) as a timeline index. "Sessions 2025" in **sohne-var**. Elevated white cards over a soft lilac and peach shape. | Year and section index as a plain-text tab rail (use it for docs versions and invoice months). Söhne-style neutral grotesk. *Avoid* the lilac gradient (banned look). |
| 5 | **Stripe Checkout demo** | https://checkout.stripe.dev/checkout | **(observed)** Configurator plus live preview, FX line under the currency switch, totals hierarchy. | Our docs' "build a checkout" page: a live configurator next to a real hosted-checkout preview. |
| 6 | **Mercury** | https://mercury.com | **(observed)** Arcadia Display headline, photographic hero, scroll-zoom into a laptop, designed regulatory bar. | Scroll-zoom into the product (zoom from the whole wall into one slot). The disclosure strip as a designed element (our "Testnet. Not real money." bar). |
| 7 | **Ramp** | https://ramp.com | **(observed)** Lausanne headline, dot-grid paper, live mono counters, a real invoice in the hero screenshot. | Live counters fed by **real** testnet data (ledger number, slots opened). A dot-grid texture. A real invoice document in the hero. |
| 8 | **Column** | https://column.com | **(observed)** White and very quiet. Navy headline "Move, hold, and lend the dollar at scale" in **SuisseIntl**, with **SuisseIntl Mono** and SF Mono for code. An FDIC chip above the H1. | Bank-grade restraint: one navy ink, a regulatory chip above the headline, a grotesk plus mono from the same family. |
| 9 | **Increase** | https://increase.com | **(observed)** **TT Interphases Pro** + **Input Mono**. Dark-ink headline with a grey continuation ("…companies. *Build great financial products with an API-first bank.*"). Chartreuse announcement chip. Large isometric ribbons. | The two-tone headline (ink plus grey continuation) is a cheap, premium typographic trick. Mono for API nouns. |
| 10 | **Rauno Freiberg** | https://rauno.me | **(observed)** `#EDEDED` field, a tiny **tick-mark ruler/scrubber** at the top, one white card with a crosshair. A custom face ("X"). | **The tick-ruler as our countdown and progress.** Crosshair and registration marks as precision cues. Extreme emptiness. |
| 11 | **Razorpay Sprint 26** (Awwwards SOTD 26 May 2026) | https://www.awwwards.com/sites/razorpay-sprint-26 | **(docs/Awwwards page)** Two-colour system **#0039FF + #151515**, "100+ scroll and click triggered interactions", WebGL/Three.js, Creativity 8.1, Accessibility 6.80. | Proof that a **two-colour** payments brand wins awards. A caution: 100 interactions cost accessibility. Use *one* signature interaction. |
| + | **StellarExpert** (anti-reference) | https://stellar.expert | **(observed)** See 1.11. | The 4+4 truncation and identicon convention (users will cross-check against it). Everything else is what to move away from. |

Typefaces seen in the wild (computed `font-family`): Mercury Arcadia, Linear Inter Variable + Berkeley Mono, Vercel Geist, Stripe Söhne, Ramp Lausanne + Inter, Column Suisse Intl + Suisse Intl Mono, Increase TT Interphases Pro + Input Mono, Raycast Inter + GeistMono + JetBrains Mono, TE te-20. **Pattern:** every top fintech or dev brand pairs a neutral grotesk with a monospace. Most of these are commercial faces. We need free equivalents and a more distinctive display voice.

---

## 3. Three creative directions

Shared ground rules for all three:
- No purple-blue gradients, no glassmorphism, no glow, no card-grid feature sections, no fake stats or testimonials.
- Every number on the landing page is either live from testnet or labelled as an example.
- Each direction has one signature interaction.

### Direction A: **"Sorting Office"** (recommended)

**Concept.** A precision instrument for sorting money. The product *is* a wall of numbered pigeonholes: one wall (the vault contract) and thousands of labelled slots (W addresses = vault + 64-bit ID). Industrial-design calm (Teenage Engineering, Rauno) meets bank restraint (Column). Light by default, because the paper and steel of a real sorting office are light.

**Palette**

| Role | Hex | Use |
|---|---|---|
| Paper | `#EEECE6` | page background (warm grey, not white) |
| Steel | `#D9D6CE` | slot recesses, table zebra, borders at 1px |
| Hairline | `#B9B5AA` | cell joints, rules |
| Ink | `#141414` | text and primary buttons |
| Graphite | `#5E5B54` | secondary text (≈6:1 on Paper) |
| Signal Vermilion | `#E8452C` | *graphic only*: slot "lamp", active outline, the logo tab |
| Vermilion Text | `#B8361F` | vermilion when used as text (≈5:1 on Paper) |
| Filled / Paid | `#1A6B43` | paid state text and fill |
| Partial / Amber | `#D99A1E` fill, `#875800` text | partial and attention |
| Empty | outline only, no fill | open slot |

Contrast ratios above are approximate *(inference)*. Verify them in the build.

**Type** (all free):
- **Archivo** variable (Omnibus-Type, **SIL OFL 1.1**, `wdth` 62–125, `wght` 100–900; https://fontsource.org/fonts/archivo/about):
  - Expanded (wdth 112–125) for display and headlines, like the stencilled lettering on sorting frames.
  - Condensed (wdth 62–75) for slot labels and dense table headers.
  - One family serves two voices.
- **Martian Mono** variable (Evil Martians, **SIL OFL 1.1**, `wdth` 75–112.5, `wght` 100–800; https://fontsource.org/fonts/martian-mono/about) for addresses, amounts, slot numbers, ledger numbers and code. Its width axis lets the 69-char address fit a phone line by condensing, not shrinking.
- Body: Archivo at wdth 100, 16/24.

**Layout system.**
- A 12-column grid on an 8px baseline, but the *visible* structure is a **slot module**: a 1:0.72 landscape cell (the proportion of a pigeonhole/letter rack). Cells sit flush with 1px hairline joints, like TE's calendar. No gaps, no shadows, no rounded cards. Radius is 2px max.
- The landing page is one long wall. Sections are rows of slots and some content spans several cells, like a sorting frame with a few large compartments.
- Corner indices (`001`, `002`…) in Martian Mono 10px in each cell's top-right corner, as in TE's numbered doors.

**Signature interaction: "the slot lights."**
- On the landing page, the hero is a live wall of 1,024 tiny slots, all empty outlines. Each slot that has received a testnet payment through our vault shows a filled ink rectangle. The newest one blinks its vermilion lamp once, with no glow (a flat 2px vermilion bar on the slot's lip).
- Hover any slot to get a mono tooltip: `SLOT 000424 · W…Q7XK · PAID 12.00 USDC · LEDGER 6,204,984`.
- The same component is the dashboard's overview and the checkout's confirmation. One component, three surfaces.
- Motion: 160ms ease-out fill, no bounce. The lamp lights for 1 ledger (about 5s) then settles to ink. `prefers-reduced-motion`: instant fill, no lamp blink.

**How settlement is visualised.**
- Each Stellar ledger close (about 5–6s) is a **tick on a horizontal ruler** under the wall (Rauno-style ticks).
- When a payment lands in ledger *N*, the tick for *N* extends and a thin leader line runs up to the slot that filled. Ledger time is the system's heartbeat, and it is real.

**Checkout specifics (Sorting Office)**
- **Header:** merchant name, invoice no., amount in Archivo Expanded 48px (`120.00 USDC`), and a small "≈ $120.00" only if the asset isn't a USD stablecoin.
- **The slot card:** a single large pigeonhole cell. Its top-left label reads `SLOT 424242` (Archivo Condensed caps) and its top-right reads `TESTNET` in vermilion text. Inside:
  - **W address** in Martian Mono, wdth 87, chunked **in groups of 4** with 0.35em gaps rendered via spans (the clipboard copies the raw string with no spaces). Three lines of about 24 characters on mobile, two on desktop.
  - **Head and tail emphasis:** the **first 4 and last 4 characters are set in weight 700 Ink**, and the middle in weight 400 Graphite. That is exactly what StellarExpert and most wallets show (`WABC…Q7XK`), so the payer can match the confirm screen by eye.
  - One `Copy address` button. On copy, the button text changes to `Copied. Check it ends in …Q7XK`, a verification prompt instead of a toast.
  - A decoded line underneath in Graphite 12px: `= Vault CBIE…DAMA + ID 424242`. This teaches the model and doubles as a trust cue.
- **QR:** plain black on Paper, error-correction M, 4-module quiet zone, **no logo in the centre** (keeps it scannable).
  - The default payload is a **SEP-7 `web+stellar:pay` URI** with destination, amount, asset code and issuer.
  - A text toggle under it, `QR contains: payment request ▾ / address only`, is there because W support in SEP-7 wallets is unverified.
  - The QR sits in its own cell to the right on desktop and below the address on mobile, behind a "Show QR" disclosure if the viewport is a phone (you can't scan your own screen).
- **Primary action:** `Pay with wallet` (Stellar Wallets Kit). The app builds the SAC `transfer(from, W…, amount)` itself and the wallet only signs. Secondary: `Pay from another wallet or exchange` reveals the address and QR. This ordering puts the exact-amount path first (Coinbase lesson).
- **Countdown:** **only if a reason exists.**
  - USDC invoices without a due date get **no timer**, because the slot never closes and late money is still credited (the Circle lesson, and our vault receives regardless).
  - If the invoice is XLM-priced or has a merchant due date, show a **tick ruler** depleting left to right (60 ticks = the quote window) with `Rate held 14:32` in mono. No red flashing.
  - At zero the label becomes `Quote expired. Refresh rate` and the address stays valid.
- **States (the slot cell fill tells the story):**
  - **Open:** outline only, lamp off. Status line: `Waiting for payment · watching ledger 6,204,990` (the ledger number increments every close, which proves liveness without a spinner).
  - **Partial:** the cell fills from the bottom in amber to the paid fraction. `Received 60.00 of 120.00 USDC. Send 60.00 more to the same address.` The QR and wallet amount **recompute to the remainder** automatically, and a per-payment list appears (`+60.00 · ledger 6,204,991 · 04:10:02 UTC ↗`).
  - **Paid:** the cell fills ink-green to the top and the vermilion lamp blinks once. See the confirmation moment below.
  - **Overpaid:** filled green with a small vermilion overflow notch above the lip. `Paid in full. 5.00 USDC extra received. The merchant has been notified.` The payer isn't told "refunded" unless it happens.
  - **Within merchant tolerance** (BVNK buffer): it shows as Paid with a footnote `Accepted 119.50 (within 1.00 tolerance)`.
  - **Wrong asset:** a different SAC token arrived at the slot. `Received 50.00 EURC. This invoice asks for USDC. The merchant can see it. Contact them.` This is honest, because the funds are in the vault and not lost.
  - **Network mismatch** (wallet on mainnet, app on testnet): blocking inline banner before signing, as link2pay does.
- **Confirmation moment:**
  - The full-screen cell "closes": a 1px door line wipes down over 240ms and a **stamp-like block** appears in Archivo Expanded: `RECEIVED`.
  - Under it, mono rows in a ruled receipt (Direction B's ledger rules): `Amount 120.00 USDC`, `Slot 424242`, `Ledger 6,204,984`, `Closed 2026-12-12 04:09:31 UTC`, `Tx 6bc9d7…6c0d`.
  - Stellar finality is one ledger, so there's no "confirming 3/12". Copy says `Final. Stellar settles in one ledger.`
- **Explorer link:** `Verify on StellarExpert ↗`, followed by a one-line hint: `Look for "to_muxed_id: 424242" in the transfer event`. This is needed because the explorer currently renders the W argument blank (observed). Also `Download receipt (PDF)`.

**Dashboard specifics (Sorting Office)**
- **Top band:**
  - **Vault balance** as one large Martian Mono figure (`48,210.00 USDC`), with `across 312 slots · vault CBIE…DAMA ↗` underneath.
  - A live ledger ticker at the far right (`Ledger 6,204,990 · 5s`).
  - A **Withdraw** button (Ink).
- **Wall view (default):** the slot grid, 32 per row. Filter chips: `Open 41 · Partial 3 · Paid 268 · Overpaid 2 · Late 1`. Clicking a slot opens a right drawer with the invoice, payment list and actions.
- **Table view (toggle):** `Slot | Invoice | Customer | Amount | Received | Status | Last ledger`, with tabular mono numerals and a status glyph that is a mini slot icon (outline, half-fill, full, notch) so it reads in grayscale too.
- **Live status:** rows update in place, a 1-ledger vermilion lip flash on the changed row, and an `aria-live="polite"` announcement such as "Slot 424242 paid, 120 USDC".
- **Withdraw flow:**
  - Choose the amount or "All available".
  - Choose the destination (G or C address, with the 4+4 emphasis).
  - Review: `From vault CBIE…DAMA → GABC…WXYZ · 48,210.00 USDC · fee ~0.00001 XLM`.
  - Sign with wallet. Then a confirmation using the same RECEIVED stamp language, reading `SENT`.
- **Empty state:**
  - A wall of empty outlines with `001` lit as a vermilion outline, captioned `Your first invoice gets slot 001.` and a `Create invoice` button.
  - No illustrations, no fake rows. Developer users also get `or: curl -X POST /v1/slots …` in mono.
- **Error states:**
  - Horizon or RPC lag: `Ledger feed delayed 18s. Payments are safe; status will catch up.` with the last-seen ledger number.
  - Failed withdraw: the plain reason from the simulation result, plus a copyable error code.

**Why it is not generic Web3:** it's light, warm and grey, the radius is almost zero, there are no gradients or glow, the typography is industrial, and the metaphor is physical and local, not cosmic.

### Direction B: **"Ledger Paper"**

**Concept.** Editorial and print fintech, as if the *Financial Times* designed an accounts-receivable book. Pigeonholes become **numbered ledger lines**. Every slot is a row in a bound ledger, and payments are inked entries. It is trustworthy, literate, and B2B-invoice-first (Request Finance lesson).

**Palette:**
- Ledger Paper `#F6F1E7`, Ink `#1B1A17`, Rule `#C9BFA8`, Margin Red `#B23A2B` (the red vertical margin line, and corrections or partials).
- Ledger Green `#2F4A3A` (paid, double-underlined totals), Pencil `#77736A` (secondary), Highlighter `#F2E3A0` (selection and attention, used sparingly).

**Type:**
- **Newsreader** (Production Type, **SIL OFL 1.1**, `opsz` 6–72, `wght` 200–800; https://fontsource.org/fonts/newsreader/about) for headlines at opsz 72 and body at opsz 16.
- **Instrument Sans** (OFL 1.1; https://github.com/Instrument/instrument-sans) for UI controls.
- **IBM Plex Mono** (Bold Monday/IBM, **OFL 1.1**; https://fontsource.org/fonts/ibm-plex-mono/about) for figures and addresses.
- Optional display italic: **Instrument Serif** Italic (OFL 1.1, Regular only; https://fontsource.org/fonts/instrument-serif/about).

**Layout:**
- A ledger grid: a narrow left margin column (red rule) holds slot numbers, a wide content column, and a right figures column.
- 28px baseline rules visible as hairlines. Footnotes instead of tooltips.
- The landing page reads like a long-form essay with marginalia: "Fig. 1 — one vault, 2⁶⁴ slots".

**Signature interaction: "inking."** When a payment lands, the row's amount writes itself in, digits appearing left to right in Plex Mono at 30ms each, and a **double underline** draws under the total (stroke-dashoffset, 300ms). Partial payments get a single underline and a margin note in red: "60.00 outstanding".

**Settlement visualisation:** a running-balance column. Every ledger close adds a faint dated rule at the bottom of the page, like a ledger book's day lines.

**Checkout:**
- The page is a **printable invoice**: letterhead, bill-to, line items, a ruled total. The payment instruction sits in a boxed "Remit to" panel, like an IBAN block.
- The W address is in Plex Mono, groups of 4, with head and tail in bold. The QR is in a ruled box captioned "Scan to pay (SEP-7)". No countdown unless there's a due date, which appears as a "Due 31 Dec 2026" line, not a timer.
- **Partial:** the margin note "Received 60.00 · 60.00 outstanding" plus a remainder QR.
- **Overpaid:** an "Overpaid 5.00" line in Margin Red above the total.
- **Confirmation:** a circular **"PAID" rubber stamp** set at 8° in Ledger Green with ledger number and date in its ring, and a receipt footnote "Verified on StellarExpert ↗ (event to_muxed_id 424242)".

**Dashboard:** an accounts-receivable book. Columns: No. | Date | Customer | Invoice | Debit | Credit | Balance. Month tabs like Stripe Sessions' year rail. The vault balance is the ledger's carried-forward figure. Withdraw is a "Transfer out" journal entry with a review sheet.

**Strengths and risks:** extremely trustworthy and distinctive in crypto. Risk: it can read as "accounting software" and less like a product for developers, and the serif-heavy look is weaker for the dense live dashboard.

### Direction C: **"Night Desk"**

**Concept.** The overnight sorting desk: a dark, matte, instrument-panel console for developers and high-volume merchants. Pigeonholes become a **matrix of status pixels**, a dot-matrix board where every dot is a slot. It is closer to Linear and Raycast, but disciplined: no glow, no gradients, flat LED colours on matte black.

**Palette:**
- Desk `#111210`, Panel `#1A1B18`, Rule `#2B2C28`, Paper-on-dark text `#E9E6DC`, Dim text `#8E8B80`.
- LED Amber `#FFB547` (pending/partial), LED Green `#5BD08A` (paid), LED Red `#FF5A43` (problem), Unlit `#33342F`.
- Strictly flat: no `box-shadow` glow, no blur.

**Type:**
- **General Sans** (Indian Type Foundry via Fontshare, **ITF Free Font License**, free for commercial use with restrictions on redistribution and modification; reported, https://www.indiantypefoundry.com/news/introducing-fontshare. Read the bundled licence file before shipping) for UI and headlines.
- **Departure Mono** (Helena Zhang, **SIL OFL**; https://departuremono.com/) for readouts and slot numbers. It is a pixel mono, so it is used large and sparingly.
- **JetBrains Mono** (OFL) for addresses and code (legible at small sizes).

**Layout:** a dense 4px grid with docked panels (left nav, centre board, right inspector), keyboard-first (⌘K), like Raycast and Linear.

**Signature interaction: "the board."** A 64×16 dot board (1,024 slots). A payment lights its dot amber on detection and green on the ledger close. The board scrolls one column per ledger like a departures board advancing. Keyboard: `J/K` move between slots, `C` copies the address.

**Checkout:** a dark card. The address is in JetBrains Mono, chunked, head and tail bright `#E9E6DC`, middle `#8E8B80`. The QR is inverted to black-on-light inside a light inset (dark QRs scan worse), and the countdown is a row of 60 dots unlighting. The confirmation lights the slot's dot green, and the card's top rule turns green for one ledger.

**Strengths and risks:** best fit for developers, docs and dashboards. Risk: **closest to the generic Web3 dark look the brief warns against**, and it is weaker for small merchants and their customers on a hosted checkout. An ITF licence nuance applies to General Sans (could swap for OFL **Geist**, but that reads as Vercel).

---

## 4. Recommendation: Direction A "Sorting Office", with B's receipt

**Why A:**
1. **The metaphor is literal and ownable.** A W address *is* a numbered slot on one wall (vault + 64-bit ID). The slot component explains the protocol, carries the brand, *and* is the dashboard's main view. No competitor (Stripe, Circle, BVNK, Coinbase, MoonPay, link2pay) visualises the address as a place (section 1).
2. **Light, warm and industrial breaks from the category.** Every dev and crypto brand I opened (Vercel, Raycast, Linear's hero, StellarExpert) is dark. Mercury, Ramp and Column show the premium fintech end is light and restrained. Teenage Engineering shows numbered cells can be beautiful and not "a card grid".
3. **One signature interaction is driven by real data.** The slot lamp plus the ledger ruler run on actual ~5 s ledger closes, which satisfies "no fake stats" while feeling alive (Ramp's live counters, done honestly).
4. **Free, licence-clean type with a distinctive voice.** Archivo's 62–125 width axis gives stencilled-frame headlines *and* dense condensed labels. Martian Mono's width axis solves the 69-character address on mobile. Both are OFL.
5. **It handles every payment state visually:** outline (open), amber partial fill (partial), full green (paid), overflow notch (overpaid), a foreign-object marker (wrong asset). They read in grayscale too.

**Borrow from B:** the ruled mono receipt and printable invoice PDF, and the double-underlined total on the confirmation. **Borrow from C:** keyboard shortcuts and the `⌘K` palette in the dashboard, plus an optional dark theme built from the same tokens (Paper → `#151513`, Steel → `#22221F`, vermilion stays).

**Build checklist (Sorting Office):**
- [ ] Tokens: the palette above as CSS variables. `font-variation-settings` presets: `--display: "wdth" 118, "wght" 640`, `--label: "wdth" 68, "wght" 600`, `--mono-addr: "wdth" 87`.
- [ ] `<SlotCell state="open|partial|paid|overpaid|foreign" fraction={0..1} id={424242} />`, reused by the landing wall, dashboard wall, and checkout.
- [ ] `<Address value="W…" emphasis="4+4" chunk={4} />`: copies the raw string, `aria-label` spells it in groups, and `Copied. Check it ends in …XXXX` feedback.
- [ ] `<LedgerRuler />`: subscribes to ledger closes and shows ticks plus the current ledger number. Reduced-motion variant.
- [ ] QR: SEP-7 by default with an address-only toggle, EC level M, no centre logo, recomputed on partial.
- [ ] Receipt: ledger, UTC time, tx hash, the explorer link with the `to_muxed_id` hint, and a PDF.
- [ ] Copy rules: no countdown without a reason, "Final. Stellar settles in one ledger." and never "lost funds".
- [ ] Testnet disclosure bar (Mercury-style), always visible on checkout.

**Open questions to verify in the build:**
- W address string length: expected **69 chars**, the same payload as an M address (32-byte key + 64-bit ID). M addresses are documented as 69 (https://developers.stellar.org/docs/build/guides/transactions/pooled-accounts-muxed-accounts-memos). *(inference)* Confirm with the JS SDK ≥ v17.3.0 (https://developers.stellar.org/docs/build/guides/transactions/send-and-receive-c-accounts).
- Do Varial, LOBSTR or the Wallets Kit accept a W destination in a SEP-7 `pay` URI? Unverified, hence the address-only QR toggle and the app-built transaction path.
- Does StellarExpert later render W args? If it does, simplify the explorer hint.

---

## 5. Source index

Products: https://checkout.stripe.dev/checkout · https://docs.stripe.com/payments/accept-stablecoin-payments?payment-ui=checkout · https://docs.stripe.com/payments/deposit-mode-stablecoin-payments · https://docs.stripe.com/invoicing/partial-payments · https://docs.cdp.coinbase.com/commerce/accepting-payment/faq · https://docs.cdp.coinbase.com/coinbase-business/checkout-apis/migrate-from-commerce/api-schema-mapping · https://docs.bvnk.com/bvnk/use-cases/stablecoin-payments-for-platforms/exception-scenarios/ · https://help.bvnk.com/hc/en-us/articles/33184508164242-Underpayment-Overpayment-and-Late-Payment-scenarios · https://apidocs.bridge.xyz/docs/liquidation-address · https://developers.circle.com/cpn/managed-payments/references/payment-intent-states.md · https://developers.circle.com/cpn/stablecoin-payments · https://request.network/invoicing · https://docs.request.network/building-blocks/templates/request-invoicing · https://dev.commerce.moonpay.com/docs/checkout-widget · https://solana.com/docs/tools/solana-pay/quickstart/transfer-requests · https://link2pay.github.io/docs-link2pay · https://github.com/PayStell · https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0007.md · https://blockchain.news/news/stellar-freighter-rebrands-varial-discover-directory · https://stellar.expert/explorer/testnet/tx/6bc9d78c175f8f75948f251e9dc2db91eb6c13e910e2313545135bc3df006c0d · https://developers.stellar.org/docs/build/guides/transactions/send-and-receive-c-accounts

Design: https://teenage.engineering · https://linear.app · https://linear.app/now/behind-the-latest-design-refresh · https://vercel.com · https://stripe.com/sessions/2025 · https://mercury.com · https://ramp.com · https://column.com · https://increase.com · https://rauno.me · https://www.raycast.com · https://www.awwwards.com/sites/razorpay-sprint-26

Fonts: https://fontsource.org/fonts/archivo/about · https://fontsource.org/fonts/martian-mono/about · https://fontsource.org/fonts/newsreader/about · https://fontsource.org/fonts/ibm-plex-mono/about · https://fontsource.org/fonts/instrument-serif/about · https://github.com/Instrument/instrument-sans · https://departuremono.com/ · https://github.com/vercel/geist-font · https://www.indiantypefoundry.com/news/introducing-fontshare

Not accessed: Mobbin (login), Godly, Land-book and SiteInspire listings (no relevant pages surfaced; Lapa Ninja returned 403), Coinbase merchant help (403).
