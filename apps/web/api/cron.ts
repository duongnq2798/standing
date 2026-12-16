import { Client } from "@standing/billing-client";
import { dueList } from "@standing/core";
import { Keypair } from "@stellar/stellar-sdk";
import { basicNodeSigner } from "@stellar/stellar-sdk/contract";
import { env, json, read } from "./_lib/chain.js";

/**
 * Vercel Cron: sends `charge` for every due subscription, from the account in KEEPER_SECRET. That account
 * pays fees only; the contract moves the subscriber's tokens to the plan's payout. Without the secret it
 * charges nothing (anyone can still send a due charge from the app).
 */
export async function GET(request: Request): Promise<Response> {
  const cron = process.env.CRON_SECRET;
  if (!cron || request.headers.get("authorization") !== `Bearer ${cron}`) return json({ error: "unauthorized" }, 401, "no-store");
  const secret = process.env.KEEPER_SECRET;
  if (!secret) return json({ charged: [], note: "KEEPER_SECRET is not set" }, 200, "no-store");

  const kp = Keypair.fromSecret(secret);
  const client = new Client({
    contractId: env.contractId,
    networkPassphrase: env.networkPassphrase,
    rpcUrl: env.rpcUrl,
    publicKey: kp.publicKey(),
    ...basicNodeSigner(kp, env.networkPassphrase),
  });
  const { state } = await read();
  const results: Array<{ id: string; outcome: string }> = [];
  for (const s of dueList(state, BigInt(Math.floor(Date.now() / 1000))).slice(0, 20)) {
    try {
      const tx = await client.charge({ subscription_id: s.id });
      const sent = await tx.signAndSend();
      results.push({ id: s.id.toString(), outcome: sent.result ? "paid" : "failed" });
    } catch (e) {
      results.push({ id: s.id.toString(), outcome: `refused: ${e instanceof Error ? e.message.slice(0, 120) : "error"}` });
    }
  }
  return json({ charged: results }, 200, "no-store");
}
