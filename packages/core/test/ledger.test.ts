import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  chargeState,
  decodeEntry,
  decodeEvent,
  decodeInstance,
  entryKey,
  fromLedger,
  instanceKey,
  project,
  type BillingEvent,
  type LedgerSnapshot,
  type RawEvent,
} from "../src/index.js";

// Captured from testnet contract CAYUZGTE…3WIV after the evidence run of 2026-12-16 (see README).
const CONTRACT = "CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV";
const load = <T>(name: string): T => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8")) as T;
const entries = load<Array<{ key: string; xdr: string }>>("ledger-entries.json");
const events = load<RawEvent[]>("ledger-events.json")
  .map(decodeEvent)
  .filter((e): e is BillingEvent => e !== null);

function snapshot(): LedgerSnapshot {
  const snap: LedgerSnapshot = { planCount: 0n, subscriptionCount: 0n, plans: new Map(), subscriptions: new Map() };
  for (const e of entries) {
    if (e.key === instanceKey(CONTRACT)) Object.assign(snap, decodeInstance(e.xdr));
    const d = decodeEntry(e.xdr);
    if (d?.kind === "Plan") snap.plans.set(d.id, d.value);
    if (d?.kind === "Subscription") snap.subscriptions.set(d.id, d.value);
  }
  return snap;
}

describe("contract state from storage", () => {
  it("builds the same keys the RPC returned", () => {
    const keys = new Set(entries.map((e) => e.key));
    expect(keys.has(instanceKey(CONTRACT))).toBe(true);
    expect(keys.has(entryKey(CONTRACT, "Plan", 2n))).toBe(true);
    expect(keys.has(entryKey(CONTRACT, "Subscription", 4n))).toBe(true);
  });

  it("reads the counters, plans and subscriptions", () => {
    const s = snapshot();
    expect(s.planCount).toBe(2n);
    expect(s.subscriptionCount).toBe(4n);
    expect(s.plans.get(1n)).toMatchObject({ amount: 10_000_000n, period: 60n, name: "Demo plan: 1 XLM / minute", active: true });
    expect(s.subscriptions.get(4n)).toMatchObject({ plan_id: 1n, cycles: 3, periods_paid: 2, status: ["Cancelled"] });
  });

  it("agrees with the event projection on everything both can see", () => {
    const fromEvents = project(events);
    const fromStorage = fromLedger(snapshot(), events);
    for (const [id, s] of fromEvents.subscriptions) {
      const l = fromStorage.subscriptions.get(id)!;
      expect({ id, ...pick(l) }).toEqual({ id, ...pick(s) });
      expect(l.charges.map((c) => c.txHash)).toEqual(s.charges.map((c) => c.txHash));
      expect(l.cancelledBy).toBe(s.cancelledBy);
    }
    expect(fromStorage.plans.get(1n)?.createdTx).toBe(fromEvents.plans.get(1n)?.createdTx);
  });

  it("still knows the current state once the events are gone from the RPC", () => {
    const state = fromLedger(snapshot(), []);
    const sub3 = state.subscriptions.get(3n)!;
    expect(sub3).toMatchObject({ status: "active", periodsPaid: 3, cycles: 3, charges: [] });
    expect(state.plans.get(1n)?.createdTx).toBeNull();
    expect(chargeState(state, 3n, 1_900_000_000n)).toBe("completed");
    expect(chargeState(state, 4n, 1_900_000_000n)).toBe("cancelled");
    expect(chargeState(state, 1n, 1_900_000_000n)).toBe("due");
  });

  it("reports what each subscription may still take under its own cap", () => {
    const state = fromLedger(snapshot(), []);
    expect(state.subscriptions.get(1n)!.allowance).toBe(11n * 50_000_000n); // 12 periods of 5 XLM, 1 paid
    expect(state.subscriptions.get(2n)!.allowance).toBe(0n); // finished
    expect(state.subscriptions.get(4n)!.allowance).toBe(0n); // cancelled
  });
});

const pick = (s: { planId: bigint; subscriber: string; cycles: number; status: string; periodsPaid: number; nextChargeAt: bigint | null; failedAttempts: number }) => ({
  planId: s.planId,
  subscriber: s.subscriber,
  cycles: s.cycles,
  status: s.status,
  periodsPaid: s.periodsPaid,
  nextChargeAt: s.nextChargeAt,
  failedAttempts: s.failedAttempts,
});
