import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decodeEvent, type RawEvent } from "../src/index.js";

// Real events emitted by the testnet deployment CC3GLBPG…LHLC on 2026-12-16
// (create plan #1 → subscribe #1 → charge → charge → cancel), as returned by RPC getEvents.
const raw: RawEvent[] = JSON.parse(
  readFileSync(new URL("./fixtures/raw-events.json", import.meta.url), "utf8"),
).result.events;

const MERCHANT = "GDRO5KTVZ4A5CY3QC5A3N3D33G7L7EGE7DDK44EKAJQL2RB6IFOHM55B";
const ALICE = "GDGCO27AWWEWUZUNXVNL5NJRKBADB7CCRQJXI7VURVRZ3ODQE45UXQXR";

describe("decodeEvent on real testnet events", () => {
  it("decodes plan_created with its topics and data", () => {
    const e = decodeEvent(raw[0]!);
    expect(e).toMatchObject({
      type: "plan_created",
      planId: 1n,
      merchant: MERCHANT,
      amount: 10_000_000n,
      period: 60n,
      name: "Demo plan: 1 XLM / minute",
      txHash: "319bad12fde2e1d3924ebef6dba1a2b5073fb6ef2469ff7681a519f1d22fa41e",
      ledger: 6271666,
    });
    expect(e?.at).toEqual(new Date("2026-12-16T00:46:23Z"));
  });

  it("decodes subscribed with the approved allowance", () => {
    expect(decodeEvent(raw[1]!)).toMatchObject({
      type: "subscribed",
      subscriptionId: 1n,
      planId: 1n,
      subscriber: ALICE,
      cycles: 3,
      allowance: 30_000_000n,
    });
  });

  it("decodes both charges with their period index", () => {
    expect(decodeEvent(raw[2]!)).toMatchObject({ type: "charged", subscriptionId: 1n, amount: 10_000_000n, period: 1 });
    expect(decodeEvent(raw[3]!)).toMatchObject({
      type: "charged",
      subscriptionId: 1n,
      period: 2,
      txHash: "b48cf56154e2b67ed4d6c1a5b7c4d84b3c436de9f125a36e10651995ec3a6175",
    });
  });

  it("decodes the subscriber's cancellation", () => {
    expect(decodeEvent(raw[4]!)).toMatchObject({ type: "subscription_cancelled", subscriptionId: 1n, by: ALICE });
  });

  it("returns null for an event it does not know", () => {
    const unknown = { ...raw[2]!, topic: ["AAAADwAAAAR4eHh4", ...raw[2]!.topic.slice(1)] };
    expect(decodeEvent(unknown)).toBeNull();
  });
});
