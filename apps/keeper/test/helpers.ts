import { readFileSync } from "node:fs";
import type { BillingEvent, RawEvent } from "@standing/core";
import type { EventPage, EventSource } from "../src/index.js";

/** The real testnet events of contract CC3GLBPG…LHLC (create, subscribe, charge, charge, cancel). */
export const realRaw: RawEvent[] = JSON.parse(
  readFileSync(new URL("../../../packages/core/test/fixtures/raw-events.json", import.meta.url), "utf8"),
).result.events;

/** A stand-in for Soroban RPC getEvents that serves `events` in pages of `pageSize`. */
export function fakeRpc(events: RawEvent[], opts: { pageSize?: number; oldestLedger?: number } = {}) {
  const pageSize = opts.pageSize ?? 2;
  const calls: { startLedger?: number; cursor?: string }[] = [];
  const latestLedger = Math.max(...events.map((e) => e.ledger), 0) + 10;
  const source: EventSource = {
    async getEvents(req) {
      calls.push(req);
      let from = 0;
      if (req.cursor) from = events.findIndex((e) => e.id === req.cursor) + 1;
      else if (req.startLedger !== undefined) from = events.findIndex((e) => e.ledger >= req.startLedger!);
      if (from < 0) from = events.length;
      const page = events.slice(from, from + pageSize);
      const cursor = page.length ? page[page.length - 1]!.id : (req.cursor ?? "");
      const out: EventPage = { events: page, cursor, latestLedger, oldestLedger: opts.oldestLedger ?? 1 };
      return out;
    },
  };
  return { source, calls };
}

let seq = 0;
const meta = (atSec: bigint) => ({ id: `e${String(++seq).padStart(6, "0")}`, ledger: seq, at: new Date(Number(atSec) * 1000), txHash: `tx${seq}` });
export const ev = {
  plan: (planId: bigint, amount: bigint, period: bigint): BillingEvent => ({
    ...meta(0n), type: "plan_created", planId, merchant: "GM", payout: "GP", token: "CUSDC", amount, period, name: `plan ${planId}`,
  }),
  sub: (subscriptionId: bigint, planId: bigint, cycles: number): BillingEvent => ({
    ...meta(0n), type: "subscribed", subscriptionId, planId, subscriber: `GS${subscriptionId}`, cycles, allowance: 0n,
  }),
  charged: (subscriptionId: bigint, period: number, nextChargeAt: bigint): BillingEvent => ({
    ...meta(0n), type: "charged", subscriptionId, amount: 5n, period, nextChargeAt,
  }),
};
