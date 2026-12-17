import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { useTestWallet } from "./wallet";

// Records the demo video's screen footage: the real app on the dev build, every transaction a real Stellar
// testnet transaction signed by the test wallet (see wallet.ts). Skipped unless RECORD_DIR is set.
//   RECORD_DIR=<dir> STANDING_E2E_SECRET="$(stellar keys show standing-alice)" \
//     pnpm --filter @standing/web exec playwright test record-demo --headed
// Needs `pnpm demo` running with KEEPER_SECRET, so the keeper charges period 2 on its own.
// Frames come from the DevTools screencast (sharper than Playwright's own video); markers.json holds the time
// of each scene in seconds from the first frame, and video/scripts/frames-to-mp4.mjs turns them into a clip.

const dir = process.env.RECORD_DIR;
const MERCHANT = "GDRO5KTVZ4A5CY3QC5A3N3D33G7L7EGE7DDK44EKAJQL2RB6IFOHM55B";

test.skip(!dir, "RECORD_DIR is not set");
test.use({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 4 / 3 });

test("record the demo footage", async ({ page }) => {
  test.setTimeout(600_000);
  const frames = join(dir!, "frames");
  mkdirSync(frames, { recursive: true });
  const list: { file: string; t: number }[] = [];
  const markers: { name: string; t: number }[] = [];
  let t0 = 0;
  const now = () => Date.now() / 1000 - t0;
  const mark = (name: string) => {
    markers.push({ name, t: now() });
    console.log(`marker ${name} ${now().toFixed(2)}`);
  };

  await useTestWallet(page);
  await page.addInitScript(cursorScript);

  const cdp = await page.context().newCDPSession(page);
  cdp.on("Page.screencastFrame", async (f) => {
    const t = f.metadata.timestamp! - t0;
    const file = `f${String(list.length).padStart(6, "0")}.jpg`;
    writeFileSync(join(frames, file), Buffer.from(f.data, "base64"));
    list.push({ file, t });
    await cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
  });

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  t0 = Date.now() / 1000;
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1200, everyNthFrame: 1 });

  // A. landing
  mark("landing");
  await page.waitForTimeout(4500);
  for (const id of ["plans", "subscribe", "rules", "evidence"]) {
    await glide(page, `#${id}`, 1400);
    mark(`landing-${id}`);
    await page.waitForTimeout(3200);
  }

  // B. the merchant's dashboard, read-only
  await page.goto(`/app/merchant?account=${MERCHANT}`);
  await expect(page.getByRole("button", { name: /Copy subscribe link/ }).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(600);
  mark("merchant");
  await page.waitForTimeout(5000);
  await glideBy(page, 520, 1600);
  await page.waitForTimeout(4000);

  // C. subscribe to plan 1 (1 XLM a minute) for 3 periods
  await page.goto("/app/subscribe/1");
  mark("subscribe");
  await page.waitForTimeout(3000);
  const periods = page.getByLabel("Periods you allow");
  await pointAt(page, periods);
  await periods.click();
  await periods.press("Control+a");
  await periods.pressSequentially("3", { delay: 200 });
  await expect(page.getByRole("img", { name: "3 periods authorised" })).toBeVisible();
  mark("subscribe-cap");
  await page.waitForTimeout(3500);
  await holdWithMouse(page, /Hold to subscribe/);
  mark("subscribe-signed");
  const receipt = page.getByRole("heading", { name: /Subscription \d+ is active/ });
  await expect(receipt).toBeVisible({ timeout: 90_000 });
  mark("subscribe-receipt");
  const id = (await receipt.textContent())!.match(/Subscription (\d+)/)![1]!;
  await page.waitForTimeout(4500);

  // D. the customer's view, then the keeper's charge of period 2
  await page.goto("/app/me");
  const card = page.locator("article", { has: page.locator(`#sub-${id}`) });
  await expect(card).toBeVisible({ timeout: 60_000 });
  await card.scrollIntoViewIfNeeded();
  mark("me");
  await expect(card.getByText("1 of 3 periods")).toBeVisible();
  await page.waitForTimeout(3000);
  await page.waitForTimeout(1500);

  // E. the merchant's dashboard while period 2 starts: the keeper's charge arrives in the live feed
  await page.goto(`/app/merchant?account=${MERCHANT}`);
  await expect(page.getByRole("button", { name: /Copy subscribe link/ }).first()).toBeVisible({ timeout: 60_000 });
  mark("merchant-waiting");
  await expect(page.getByText(`Subscription ${id} charged`)).toBeVisible({ timeout: 150_000 });
  mark("merchant-charged");
  await page.waitForTimeout(5000);

  // F. cancel
  await page.goto("/app/me");
  await expect(card).toBeVisible({ timeout: 60_000 });
  await card.scrollIntoViewIfNeeded();
  await expect(card.getByText("2 of 3 periods")).toBeVisible({ timeout: 60_000 });
  mark("me-charged");
  await page.waitForTimeout(3500);
  const cancel = card.getByRole("button", { name: "Cancel this subscription" });
  await pointAt(page, cancel);
  await cancel.click();
  mark("cancel");
  await page.waitForTimeout(3500);
  await holdWithMouse(page, /Hold to cancel/);
  const done = card.getByRole("heading", { name: `Subscription ${id} is cancelled` });
  await expect(done).toBeVisible({ timeout: 90_000 });
  await done.scrollIntoViewIfNeeded();
  mark("cancel-done");
  const cancelTx = await card.getByRole("link", { name: /Check it on Stellar Expert/ }).getAttribute("href");
  await page.waitForTimeout(5000);

  // G. limits
  await page.goto("/app/limits");
  mark("limits");
  await page.waitForTimeout(3000);
  await glideBy(page, 700, 2500);
  await page.waitForTimeout(3000);

  // H. the cancel transaction on Stellar Expert
  await page.goto(cancelTx!);
  await page.waitForLoadState("domcontentloaded");
  await expect(page.getByText(/successful/i).first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  mark("explorer");
  await page.waitForTimeout(4000);
  await glideBy(page, 360, 2000);
  await page.waitForTimeout(3500);
  mark("end");

  await cdp.send("Page.stopScreencast");
  await page.waitForTimeout(500);
  writeFileSync(join(dir!, "markers.json"), JSON.stringify({ subscription: id, cancelTx, markers, frames: list }, null, 1));
});

/** Scroll so the element's top sits under the header, easing over `ms`. */
async function glide(page: Page, selector: string, ms: number) {
  await page.evaluate(
    ([sel, ms]) => {
      const el = document.querySelector(sel as string)!;
      const to = window.scrollY + el.getBoundingClientRect().top;
      return tween(window.scrollY, to, ms as number);
      function tween(from: number, to: number, ms: number) {
        return new Promise<void>((done) => {
          const start = performance.now();
          const step = (now: number) => {
            const k = Math.min(1, (now - start) / ms);
            const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
            window.scrollTo(0, from + (to - from) * e);
            if (k < 1) requestAnimationFrame(step);
            else done();
          };
          requestAnimationFrame(step);
        });
      }
    },
    [selector, ms] as const,
  );
}

async function glideBy(page: Page, dy: number, ms: number) {
  await page.evaluate(
    ([dy, ms]) =>
      new Promise<void>((done) => {
        const from = window.scrollY;
        const start = performance.now();
        const step = (now: number) => {
          const k = Math.min(1, (now - start) / ms);
          const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
          window.scrollTo(0, from + dy * e);
          if (k < 1) requestAnimationFrame(step);
          else done();
        };
        requestAnimationFrame(step);
      }),
    [dy, ms] as const,
  );
}

/** Move the visible pointer to the middle of a control. */
async function pointAt(page: Page, loc: ReturnType<Page["locator"]>) {
  await loc.scrollIntoViewIfNeeded();
  const b = (await loc.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 28 });
  await page.waitForTimeout(350);
}

/** Press and hold a hold-to-confirm button with the pointer, as a person would. */
async function holdWithMouse(page: Page, name: RegExp) {
  const b = page.getByRole("button", { name });
  await pointAt(page, b);
  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.up();
}

// A pointer drawn in the page, since a screencast does not include the system cursor.
const cursorScript = () => {
  const add = () => {
    const c = document.createElement("div");
    c.id = "__rec-cursor";
    c.style.cssText =
      "position:fixed;left:0;top:0;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;" +
      "background:rgba(20,20,22,.28);border:2px solid rgba(255,255,255,.95);box-shadow:0 1px 6px rgba(0,0,0,.35);" +
      "pointer-events:none;z-index:2147483647;transition:scale .15s;opacity:0";
    document.body.appendChild(c);
    addEventListener("mousemove", (e) => {
      c.style.opacity = "1";
      c.style.translate = `${e.clientX}px ${e.clientY}px`;
    });
    addEventListener("mousedown", () => (c.style.scale = "0.8"));
    addEventListener("mouseup", () => (c.style.scale = "1"));
  };
  if (document.body) add();
  else addEventListener("DOMContentLoaded", add);
};
