import type { Page } from "@playwright/test";
import { Keypair, Networks, TransactionBuilder } from "@stellar/stellar-sdk";

/**
 * A wallet for end-to-end runs on testnet. The secret stays in this Node process: the page only receives the
 * signed transaction, exactly as it would from Varial (formerly Freighter). Set STANDING_E2E_SECRET to a testnet key, e.g.
 * STANDING_E2E_SECRET="$(stellar keys show <testnet identity>)". Never a key that holds real funds.
 */
export async function useTestWallet(page: Page): Promise<string> {
  const secret = process.env.STANDING_E2E_SECRET;
  if (!secret) throw new Error("STANDING_E2E_SECRET is not set");
  const kp = Keypair.fromSecret(secret);
  await page.exposeFunction("__e2eAddress", () => kp.publicKey());
  await page.exposeFunction("__e2eSign", (xdr: string) => {
    const tx = TransactionBuilder.fromXDR(xdr, Networks.TESTNET);
    tx.sign(kp);
    return tx.toXDR();
  });
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, (...a: unknown[]) => Promise<string>>;
    (window as unknown as { __standingTestWallet: unknown }).__standingTestWallet = {
      name: "Test wallet",
      connect: () => w.__e2eAddress!(),
      current: () => w.__e2eAddress!(),
      sign: async (xdr: string) => ({ signedTxXdr: await w.__e2eSign!(xdr), signerAddress: await w.__e2eAddress!() }),
    };
  });
  return kp.publicKey();
}

/** Press and hold with the keyboard, as a person holding Space would. */
export async function hold(page: Page, name: RegExp) {
  const b = page.getByRole("button", { name });
  await b.focus();
  await page.keyboard.down(" ");
  await page.waitForTimeout(1000);
  await page.keyboard.up(" ");
}
