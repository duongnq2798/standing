import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  chargeState,
  decodeEvent,
  dueList,
  monthlyRevenue,
  project,
  type BillingEvent,
  type RawEvent,
} from "../src/index.js";

const real: BillingEvent[] = (
  JSON.parse(readFileSync(new URL("./fixtures/raw-events.json", import.meta.url), "utf8")).result.events as RawEvent[]
)
  .map(decodeEvent)
  .filter((e): e is BillingEvent => e !== null);

const ALICE = "GDGCO27AWWEWUZUNXVNL5NJRKBADB7CCRQJXI7VURVRZ3ODQE45UXQXR";
const USDC = "CUSDC";
const MONTH = 2_592_000n;
const DAY = 86_400n;

// --- synthetic events for paths the testnet run has not exercised yet
let seq = 0;
const meta = (atSec: bigint) => ({ id: `e${++seq}`, ledger: seq, at: new Date(Number(atSec) * 1000), txHash: `tx${seq}` });
const plan = (planId: bigint, amount: bigint, period: bigint, at = 0n, token = USDC): BillingEvent => ({
  ...meta(at), type: "plan_created", planId, merchant: "GM", payout: "GP", token, amount, period, name: `plan ${planId}`,
});
const sub = (subscriptionId: bigint, planId: bigint, cycles: number, at: bigint): BillingEvent => ({
  ...meta(at), type: "subscribed", subscriptionId, planId, subscriber: `GS${subscriptionId}`, cycles, allowance: 0n,
});
const charged = (subscriptionId: bigint, period: number, nextChargeAt: bigint, amount: bigint, at: bigint): BillingEvent => ({
  ...meta(at), type: "charged", subscriptionId, amount, period, nextChargeAt,
});
const failed = (subscriptionId: bigint, attempt: number, at: bigint): BillingEvent => ({
  ...meta(at), type: "charge_failed", subscriptionId, attempt,
});

describe("project() on the real testnet history", () => {
  const state = project(real);

  it("shows subscription #1 cancelled by its subscriber after two paid periods", () => {
    const s = state.subscriptions.get(1n)!;
    expect(s).toMatchObject({ status: "cancelled", periodsPaid: 2, cycles: 3, cancelledBy: ALICE, subscriber: ALICE });
    expect(s.charges.map((c) => c.txHash)).toEqual([
      "e9bf3ef8577a522e2c6fc58f20cfedd64e41d031f7740fd1ecbcb4e400c97cb2",
      "b48cf56154e2b67ed4d6c1a5b7c4d84b3c436de9f125a36e10651995ec3a6175",
    ]);
  });

  it("matches the contract's own record of subscription #1", () => {
    // `stellar contract invoke … -- subscription --subscription_id 1` on 2026-12-16:
    // {"next_charge_at":1797382113,"periods_paid":2,"started_at":1797381993,"status":"Cancelled",…}
    const s = state.subscriptions.get(1n)!;
    expect(s.nextChargeAt).toBe(1797382113n);
    expect(s.periodsPaid).toBe(2);
    expect(Math.floor(s.startedAt.getTime() / 1000)).toBe(1797381993);
  });

  it("keeps plan #1 active and lists it", () => {
    expect(state.plans.get(1n)).toMatchObject({ active: true, amount: 10_000_000n, period: 60n });
  });

  it("gives the same state whatever order the events arrive in", () => {
    expect(project([...real].reverse())).toEqual(state);
  });
});

describe("status after failures", () => {
  it("marks a subscription past due after a failed charge, and active again once paid", () => {
    const evs = [plan(1n, 5n, MONTH), sub(1n, 1n, 12, 0n), charged(1n, 1, MONTH, 5n, 0n), failed(1n, 1, MONTH)];
    expect(project(evs).subscriptions.get(1n)).toMatchObject({ status: "past_due", failedAttempts: 1, lastFailedAt: MONTH });

    const healed = project([...evs, charged(1n, 2, 2n * MONTH, 5n, MONTH + DAY)]).subscriptions.get(1n)!;
    expect(healed).toMatchObject({ status: "active", failedAttempts: 0, lastFailedAt: null, periodsPaid: 2 });
  });
});

describe("chargeState() mirrors the contract's check_due", () => {
  const base = [plan(1n, 5n, MONTH), sub(1n, 1n, 12, 0n), charged(1n, 1, MONTH, 5n, 0n)];

  it("is not due before the next period starts, and due from that second on", () => {
    const s = project(base);
    expect(chargeState(s, 1n, MONTH - 1n)).toBe("not_due");
    expect(chargeState(s, 1n, MONTH)).toBe("due");
  });

  it("waits out the retry interval after a failure: a quarter period, at most one day", () => {
    const s = project([...base, failed(1n, 1, MONTH)]);
    expect(chargeState(s, 1n, MONTH + DAY - 1n)).toBe("retry_wait");
    expect(chargeState(s, 1n, MONTH + DAY)).toBe("due");

    const minute = project([plan(2n, 1n, 60n), sub(2n, 2n, 3, 0n), charged(2n, 1, 60n, 1n, 0n), failed(2n, 1, 60n)]);
    expect(chargeState(minute, 2n, 74n)).toBe("retry_wait");
    expect(chargeState(minute, 2n, 75n)).toBe("due");
  });

  it("never offers a cancelled or fully paid subscription", () => {
    expect(chargeState(project(real), 1n, 10n ** 12n)).toBe("cancelled");
    const done = project([plan(1n, 5n, 60n), sub(1n, 1n, 2, 0n), charged(1n, 1, 60n, 5n, 0n), charged(1n, 2, 120n, 5n, 60n)]);
    expect(chargeState(done, 1n, 10_000n)).toBe("completed");
  });
});

describe("dueList()", () => {
  it("returns only chargeable subscriptions, oldest due first", () => {
    const s = project([
      plan(1n, 5n, MONTH),
      sub(1n, 1n, 12, 0n), charged(1n, 1, 3n * DAY, 5n, 0n),
      sub(2n, 1n, 12, 0n), charged(2n, 1, 1n * DAY, 5n, 0n),
      sub(3n, 1n, 12, 0n), charged(3n, 1, 9n * DAY, 5n, 0n),
    ]);
    expect(dueList(s, 5n * DAY).map((x) => x.id)).toEqual([2n, 1n]);
  });
});

describe("monthlyRevenue()", () => {
  it("normalises every live subscription to a 30-day month, per token", () => {
    const s = project([
      plan(1n, 5_000_000n, MONTH), plan(2n, 1_000_000n, 7n * DAY), plan(3n, 9n, MONTH, 0n, "CXLM"),
      sub(1n, 1n, 12, 0n), charged(1n, 1, MONTH, 5_000_000n, 0n),
      sub(2n, 2n, 12, 0n), charged(2n, 1, 7n * DAY, 1_000_000n, 0n),
      sub(3n, 3n, 12, 0n), charged(3n, 1, MONTH, 9n, 0n),
    ]);
    // 5 + 1 × 30/7 = 9.285714… USDC, floored to the token's 7 decimals
    expect(monthlyRevenue(s)).toEqual(new Map([[USDC, 9_285_714n], ["CXLM", 9n]]));
  });

  it("leaves out cancelled and completed subscriptions", () => {
    expect(monthlyRevenue(project(real)).size).toBe(0);
  });
});

describe("allowance left", () => {
  it("is the approved allowance minus every charge, and 0 once cancelled", () => {
    const events: BillingEvent[] = [
      plan(7n, 10n, 60n),
      { ...sub(70n, 7n, 3, 0n), allowance: 30n } as BillingEvent,
      charged(70n, 1, 60n, 10n, 0n),
      charged(70n, 2, 120n, 10n, 60n),
    ];
    expect(project(events).subscriptions.get(70n)!.allowance).toBe(10n);
    const cancelled = [...events, { ...meta(70n), type: "subscription_cancelled", subscriptionId: 70n, by: "GS70" } as BillingEvent];
    expect(project(cancelled).subscriptions.get(70n)!.allowance).toBe(0n);
  });
});
