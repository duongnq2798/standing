import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { useTestWallet } from "./wallet";

const MERCHANT = "GDRO5KTVZ4A5CY3QC5A3N3D33G7L7EGE7DDK44EKAJQL2RB6IFOHM55B";
const SUBSCRIBER = "GDGCO27AWWEWUZUNXVNL5NJRKBADB7CCRQJXI7VURVRZ3ODQE45UXQXR";
const pages = [
  ["landing", "/"],
  ["subscribe", "/app/subscribe/1"],
  ["merchant", `/app/merchant?account=${MERCHANT}`],
  ["portal", `/app/me?account=${SUBSCRIBER}`],
  ["limits", "/app/limits"],
  ["merchant-empty", "/app/merchant"],
] as const;

for (const [name, path] of pages) {
  for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]] as const) {
    test(`${name} at ${w}: no axe violations, no sideways scroll`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(500);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
      await page.screenshot({ path: `e2e/shots/${name}-${w}.png`, fullPage: true });
    });
  }
}

test("the hold button sits in the first phone screen", async ({ page }) => {
  await useTestWallet(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app/subscribe/1");
  const b = page.getByRole("button", { name: /Hold to subscribe/ });
  await expect(b).toBeVisible();
  const box = (await b.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(844);
});

test("a plain click never starts a transaction", async ({ page }) => {
  await useTestWallet(page);
  await page.goto("/app/subscribe/1");
  await page.getByRole("button", { name: /Hold to subscribe/ }).click();
  await expect(page.getByText(/Press and hold for under a second/)).toBeVisible();
  await expect(page.getByText("Now sign in Freighter")).toHaveCount(0);
});

test("a quick tap of Space does not sign", async ({ page }) => {
  await useTestWallet(page);
  await page.goto("/app/subscribe/1");
  const b = page.getByRole("button", { name: /Hold to subscribe/ });
  await b.focus();
  await page.keyboard.press(" ");
  await page.waitForTimeout(400);
  await expect(page.getByText("Checking with the network")).toHaveCount(0);
  await expect(page.getByText(/Press and hold for under a second/)).toBeVisible();
});
