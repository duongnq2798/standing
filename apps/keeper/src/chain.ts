import { Client } from "@standing/billing-client";
import { Keypair } from "@stellar/stellar-sdk";
import { basicNodeSigner } from "@stellar/stellar-sdk/contract";
import type { Charger } from "./keeper.js";
import type { EventPage, EventSource } from "./sync.js";

/** Soroban RPC `getEvents` for one contract, over plain JSON-RPC. */
export function rpcEvents(rpcUrl: string, contractId: string, limit = 100): EventSource {
  let id = 0;
  return {
    async getEvents(req) {
      const params = {
        ...(req.cursor ? {} : { startLedger: req.startLedger }),
        filters: [{ type: "contract", contractIds: [contractId] }],
        pagination: { limit, ...(req.cursor ? { cursor: req.cursor } : {}) },
      };
      const res = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: ++id, method: "getEvents", params }),
        signal: AbortSignal.timeout(20_000),
      });
      const body = (await res.json()) as { result?: EventPage; error?: { code: number; message: string } };
      if (body.error || !body.result) throw new Error(`getEvents: ${body.error?.message ?? `HTTP ${res.status}`}`);
      return body.result;
    },
  };
}

/**
 * Sends `charge` from the keeper's own account. The account only pays fees: the contract moves
 * the subscriber's tokens to the merchant's payout address, never to the keeper.
 */
export function stellarCharger(opts: { rpcUrl: string; contractId: string; networkPassphrase: string; secret: string }): Charger & { publicKey: string } {
  const kp = Keypair.fromSecret(opts.secret);
  const client = new Client({
    contractId: opts.contractId,
    networkPassphrase: opts.networkPassphrase,
    rpcUrl: opts.rpcUrl,
    publicKey: kp.publicKey(),
    ...basicNodeSigner(kp, opts.networkPassphrase),
  });
  return {
    publicKey: kp.publicKey(),
    async charge(subscriptionId) {
      const tx = await client.charge({ subscription_id: subscriptionId });
      const sent = await tx.signAndSend();
      return sent.result ? "paid" : "failed";
    },
  };
}
