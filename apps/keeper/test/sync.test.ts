import { describe, expect, it } from "vitest";
import { openStore, syncOnce } from "../src/index.js";
import { fakeRpc, realRaw } from "./helpers.js";

describe("syncOnce", () => {
  it("pages through getEvents and stores every real event once", async () => {
    const store = openStore(":memory:");
    const { source } = fakeRpc(realRaw, { pageSize: 2 });

    const first = await syncOnce({ rpc: source, store, startLedger: 6271666 });
    expect(first.added.map((e) => e.type)).toEqual([
      "plan_created", "subscribed", "charged", "charged", "subscription_cancelled",
    ]);
    expect(store.events()).toHaveLength(5);

    const again = await syncOnce({ rpc: source, store, startLedger: 6271666 });
    expect(again.added).toHaveLength(0);
    expect(store.events()).toHaveLength(5);
  });

  it("resumes from the saved cursor instead of the start ledger", async () => {
    const store = openStore(":memory:");
    const { source, calls } = fakeRpc(realRaw, { pageSize: 10 });
    await syncOnce({ rpc: source, store, startLedger: 6271666 });
    calls.length = 0;
    await syncOnce({ rpc: source, store, startLedger: 6271666 });
    expect(calls[0]).toEqual({ cursor: realRaw[4]!.id });
  });

  it("reports a gap when the RPC no longer holds the ledgers after the cursor", async () => {
    const store = openStore(":memory:");
    const { source } = fakeRpc(realRaw, { oldestLedger: 6_300_000 });
    const res = await syncOnce({ rpc: source, store, startLedger: 6271666 });
    expect(res.gap).toEqual({ fromLedger: 6271666, oldestAvailable: 6_300_000 });
    expect(store.status().gap).toEqual({ fromLedger: 6271666, oldestAvailable: 6_300_000 });
  });
});
