# Standing landing: the merged page (2026-12-16)

Kind: software. The base is concept B, "the merchant's desk". The deal is B's: white-link-blue, Host Grotesk with JetBrains Mono, collage hero, grain-gradient in the plans frame, iris-opens and letters-assemble, nav-centre, footer-dark, close-type, tonal buttons, sharp radius. B's own plan is in `PLAN-base-b.md`. This is decision D-010 in `docs/DECISIONS.md`.

## What was merged

- **From A: the capped subscribe window.** It is the `#subscribe` section, on the page's sage ground. The visitor sets the number of periods (1 to 120) and the cap updates. The hold-to-sign button takes a mouse, a touch, or Space/Enter, and springs back on an early release. Its end state says "Signed in this preview … nothing was sent": the page never shows a confirmation that did not happen.
- **From A: "my subscriptions".** It is the `#subscriptions` section. Cancel sets the allowance to 0.00 and adds the refused charge, `#4`. Reset puts the view back.
- **From C: each rule paired with its error.** Every rule in `#rules` shows the call that breaks it and the exact error: `#5 NotDue`, `#9 InvalidCycles`, `#4 SubscriptionCancelled`, `#6 RetryTooSoon`, and "no update call exists".
- **Removed from B:** the small approval sheet in `#plans`, which A's window replaces. That sheet was hidden below 1024px. The testnet/unaudited line now sits in `#subscribe` at every width.
- **Removed from A's script:** the number-flow import from esm.sh, so the page loads no third-party scripts.

## Checks

| Check | Result |
|---|---|
| Gate | `GATE: PASS`, round 2 of 3. B's two waivers carried over: no-visual on `#evidence`, sparse on `#rules`. |
| Consistency, quick | 0 open FAIL at 1440 and 390. The 320 walk is clean. |
| perf | 1 FAIL left: a broken `/%23n` request from the kit's `backgrounds.css` noise image. It is a kit file and is not edited. Icons are now lazy and sized. LCP is about 360 ms and CLS is 0. |
| Browser test (Claude browser, local) | The stepper goes 12 → 14 and the cap reads 70.00. An early release resets the button. A full hold, by pointer or Space, gives the preview end state. Cancel gives Cancelled, 0.00, None and `#4`; Reset gives Active. No console errors. |

The screenshots are in `shots/`: 1440, 768, 390 and the per-section tiles.
