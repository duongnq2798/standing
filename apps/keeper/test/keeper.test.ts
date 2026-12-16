import { project } from "@standing/core";
import { describe, expect, it } from "vitest";
import { chargeDue, type Charger } from "../src/index.js";
import { ev } from "./helpers.js";

const DAY = 86_400n;
const state = () =>
  project([
    ev.plan(1n, 5n, 30n * DAY),
    ev.sub(1n, 1n, 12), ev.charged(1n, 1, 1n * DAY),
    ev.sub(2n, 1n, 12), ev.charged(2n, 1, 2n * DAY),
    ev.sub(3n, 1n, 12), ev.charged(3n, 1, 9n * DAY),
  ]);

const charger = (result: (id: bigint) => Promise<"paid" | "failed">): Charger & { seen: bigint[] } => {
  const seen: bigint[] = [];
  return { seen, charge: async (id) => { seen.push(id); return result(id); } };
};

describe("chargeDue", () => {
  it("charges only the subscriptions that are due, the longest overdue first", async () => {
    const c = charger(async () => "paid");
    const out = await chargeDue({ state: state(), now: 5n * DAY, charger: c });
    expect(c.seen).toEqual([1n, 2n]);
    expect(out).toEqual([
      { subscriptionId: 1n, outcome: "paid" },
      { subscriptionId: 2n, outcome: "paid" },
    ]);
  });

  it("waits a few seconds past the boundary, so ledger time has surely reached it", async () => {
    const c = charger(async () => "paid");
    await chargeDue({ state: state(), now: 1n * DAY + 2n, charger: c, graceSeconds: 5n });
    expect(c.seen).toEqual([]);
    await chargeDue({ state: state(), now: 1n * DAY + 5n, charger: c, graceSeconds: 5n });
    expect(c.seen).toEqual([1n]);
  });

  it("keeps going when the contract refuses one charge, and reports it", async () => {
    const c = charger(async (id) => {
      if (id === 1n) throw new Error("HostError: Error(Contract, #5)");
      return "failed";
    });
    const out = await chargeDue({ state: state(), now: 5n * DAY, charger: c });
    expect(out).toEqual([
      { subscriptionId: 1n, outcome: "refused", error: "#5 NotDue" },
      { subscriptionId: 2n, outcome: "failed" },
    ]);
  });
});
