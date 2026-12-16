# UI, animation and video tooling

Researched 2026-12-16.

Sources:
- The 14 repos listed in https://x.com/ethanm876/status/2132726287588548924, read with Claude in Chrome.
- Widely used UI libraries.

Stars and last push come from the GitHub API on the same day.

## Repos from the post

| Repo | ★ | Last push | Licence | Use for Standing |
|---|---|---|---|---|
| remotion-dev/remotion | 79.7k | 2026-12-16 | Remotion licence (free for individuals) | **Yes:** the 2–3 minute submission video, rendered from React with real UI components. Also `motion-reel` / `remotion` skills. |
| juliangarnier/anime | 75.9k | 2026-12-08 | MIT | Optional; motion covers the same ground. |
| ManimCommunity/manim | 44.2k | 2026-12-13 | MIT | No (maths explainers, Python). |
| motiondivision/motion | 36.7k | 2026-12-15 | MIT | **Yes:** the app's interaction motion (hold-to-subscribe, layout transitions, shared elements). |
| airbnb/lottie-web | 33.0k | 2025-09-01 | MIT | No (needs After Effects source files). |
| blender/blender | 23.7k | 2026-12-15 | GPL | No. |
| motion-canvas/motion-canvas | 21.1k | 2026-07-02 | MIT | Alternative to Remotion for explainer clips; Remotion preferred (React reuse). |
| konvajs/konva | 15.3k | 2026-12-09 | MIT | No. |
| jonobr1/two.js | 9.0k | 2026-12-15 | MIT | No. |
| CreateJS/TweenJS | 3.7k | 2023-12-18 | MIT | No (stale). |
| franciscop/ola | 2.1k | 2026-10-24 | MIT | No. |
| jeremyckahn/shifty | 1.8k | 2026-12-07 | MIT | No. |
| lume/lume | 1.8k | 2026-12-12 | MIT | No. |
| mattdesl/gifenc | 0.5k | 2024-09-19 | MIT | Maybe: README GIFs recorded in-browser. |

## Other UI repos checked

| Repo | ★ | Licence | Use |
|---|---|---|---|
| shadcn-ui/ui | 130.7k | MIT | **Yes:** accessible primitives (dialog, tabs, tooltip) restyled to our tokens. |
| tailwindlabs/tailwindcss | 99.2k | MIT | **Yes:** v4, with the framework palette replaced by our tokens. |
| DavidHDev/react-bits | 54.3k | custom | Reference only; check its licence before copying. |
| pmndrs/react-three-fiber | 34.4k | MIT | No (no 3D subject). |
| greensock/GSAP | 32.3k | GSAP licence (free) | Not needed alongside motion. |
| magicuidesign/magicui | 24.2k | MIT | Reference for patterns; avoid the stock look. |
| darkroomengineering/lenis | 17.8k | MIT | No (no scroll-jacking). |
| emilkowalski/sonner | 13.5k | MIT | **Yes:** transaction toasts (pending → confirmed with tx link). |
| dip/cmdk | 13.4k | MIT | Maybe: merchant command menu. |
| barvian/number-flow | 7.9k | MIT | **Yes:** animated amounts and counters (allowance cap, MRR, periods paid). |
| ibelick/motion-primitives | 7.2k | MIT | Reference. |
| imskyleen/animate-ui | 5.4k | custom | Reference. |
| paper-design/shaders | 4.2k | Apache-2.0 | **Yes, once:** one shader ground in the hero (zero-dependency canvas shaders). |

## Decision

**App** (`apps/web`) is built with:
- React, Vite or Next (static export), and Tailwind v4 with our tokens;
- shadcn primitives;
- motion for interaction motion;
- number-flow for animated numbers;
- sonner for transaction toasts;
- at most one `@paper-design/shaders` ground.

All of it is self-hosted. No CDN at runtime.

**Design comps (round 2)** are built with the taste-skill kit (static HTML):
- dealt heroes, palettes and moments, so the three concepts do not converge;
- live-HTML product UI inside an `app-frame`;
- its gate (layout at 1440/1024/820/768/390, copy lint, perf).

They are checked against the premium-product-ui review lenses.

**Video** is made with Remotion, using the real UI components and real testnet transactions.

## Round 2 of sources

Five more posts from the same author (2026-12-16), read with Claude in Chrome.

Two of the posts repeat the 14 animation repos above. The new repos:

| Repo | ★ | Licence | Status / use |
|---|---|---|---|
| nextlevelbuilder/ui-ux-pro-max-skill | 164.2k | MIT | Already installed (`ui-ux-pro-max`). |
| Leonxlnx/taste-skill | 129.7k | MIT | Already installed (`taste-skill`). Used for the round-2 comps. |
| pbakaus/impeccable | 127.0k | Apache-2.0 | Already installed (`impeccable`; its hook reviews every HTML write). |
| microsoft/playwright | 102.6k | Apache-2.0 | Already in use (screenshots, e2e). |
| storybookjs/storybook | 92.0k | MIT | Optional: a state gallery for the app's components (loading, empty, error, receipt). |
| emilkowalski/skills | 65.7k | MIT | **Installed 2026-12-16** into `~/.claude/skills` (commit 8660ace, markdown only, reviewed). 22 skills from the Sonner/Vaul author (emil-design-eng, review-animations, choreograph, improve-animations, fix-layout-shift, apple-design…). Strong fit for the app's motion polish. |
| penpot/penpot | 63.5k | MPL-2.0 | No (we design in code). |
| floating-ui/floating-ui | 33.0k | MIT | Comes with Radix/shadcn. |
| lucide-icons/lucide | 26.5k | ISC | **Yes:** UI icons (one stroke width). |
| radix-ui/primitives | 19.8k | MIT | **Yes**, through shadcn. |
| flohoeller/affectui | 1.6k | MIT | Reference: React components for agent UIs; `motion/number-ticker`, `text-reveal`, `shimmer-loader` patterns. |

## Design inspiration galleries

These are for references only. Never copy a site's code, copy or signature effect.

- recordmee.com: award-winning sites; design.recordmee.com for 3D prompts.
- recent.design, inspora.design, cta.gallery: CTA patterns.
- scrolltide.co: components and shaders.
- fontinlogo.com: the fonts real brands use.
- grainient.supply: grain gradients.
- skill.lounchpad.com: invite-only skills; not used.
