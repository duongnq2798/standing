import { expect, test } from "@playwright/test";
import { hold, useTestWallet } from "./wallet";

// The whole loop on Stellar testnet, through the app: subscribe, the keeper charges the next period on its own,
// the subscriber cancels. Needs the keeper running with KEEPER_SECRET on localhost:8787.
test("subscribe, get charged by the keeper, cancel", async ({ page }) => {
  await useTestWallet(page);
  await page.goto("/app/subscribe/1");
  await page.getByLabel("Periods you allow").fill("3");
  await expect(page.getByRole("img", { name: "3 periods authorised" })).toBeVisible();
  await hold(page, /Hold to subscribe/);

  const receipt = page.getByRole("heading", { name: /Subscription \d+ is active/ });
  await expect(receipt).toBeVisible({ timeout: 90_000 });
  const id = (await receipt.textContent())!.match(/Subscription (\d+)/)![1]!;
  const subscribeTx = await page.getByRole("link", { name: /Check it on Stellar Expert/ }).getAttribute("href");
  console.log(`subscribe ${id}: ${subscribeTx}`);

  await page.goto("/app/me");
  const card = page.locator("article", { has: page.locator(`#sub-${id}`) });
  await expect(card).toBeVisible({ timeout: 60_000 });
  await expect(card.getByText("1 of 3 periods")).toBeVisible();
  // the keeper charges period 2 once it starts (60 s after subscribing)
  await expect(card.getByText("2 of 3 periods")).toBeVisible({ timeout: 150_000 });

  await card.getByRole("button", { name: "Cancel this subscription" }).click();
  await hold(page, /Hold to cancel/);
  const done = card.getByRole("heading", { name: `Subscription ${id} is cancelled` });
  await expect(done).toBeVisible({ timeout: 90_000 });
  await expect(card.getByText(/1\.00\s*→\s*0\.00/)).toBeVisible();
  console.log(`cancel ${id}: ${await card.getByRole("link", { name: /Check it on Stellar Expert/ }).getAttribute("href")}`);
});
