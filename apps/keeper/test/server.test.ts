import { decodeEvent, type BillingEvent } from "@standing/core";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { createApi, openStore } from "../src/index.js";
import { realRaw } from "./helpers.js";

const servers: { close: () => void }[] = [];
afterEach(() => servers.splice(0).forEach((s) => s.close()));

async function start() {
  const store = openStore(":memory:");
  for (const r of realRaw) store.add(decodeEvent(r)!);
  const api = createApi({ store, now: () => 1797382200n });
  await new Promise<void>((r) => api.server.listen(0, "127.0.0.1", r));
  servers.push(api.server);
  const base = `http://127.0.0.1:${(api.server.address() as AddressInfo).port}`;
  return { api, base, store };
}

describe("REST", () => {
  it("serves a subscription with ids and amounts as strings", async () => {
    const { base } = await start();
    const res = await fetch(`${base}/v1/subscriptions/1`);
    expect(res.status).toBe(200);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ id: "1", planId: "1", status: "cancelled", periodsPaid: 2, cycles: 3, chargeState: "cancelled" });
    expect(body.charges).toHaveLength(2);
  });

  it("lists plans, subscriptions, the due list and revenue", async () => {
    const { base } = await start();
    const plans = await (await fetch(`${base}/v1/plans`)).json();
    expect(plans).toMatchObject([{ id: "1", amount: "10000000", period: "60", active: true }]);
    expect(await (await fetch(`${base}/v1/subscriptions`)).json()).toHaveLength(1);
    expect(await (await fetch(`${base}/v1/due`)).json()).toEqual([]);
    expect(await (await fetch(`${base}/v1/revenue`)).json()).toEqual({});
  });

  it("answers 404 for an unknown subscription or path", async () => {
    const { base } = await start();
    expect((await fetch(`${base}/v1/subscriptions/99`)).status).toBe(404);
    expect((await fetch(`${base}/nope`)).status).toBe(404);
  });
});

describe("SSE", () => {
  it("streams each new event to a connected client", async () => {
    const { api, base } = await start();
    const ctrl = new AbortController();
    const res = await fetch(`${base}/v1/stream`, { signal: ctrl.signal });
    expect(res.headers.get("content-type")).toMatch(/^text\/event-stream/);
    const reader = res.body!.getReader();

    const e: BillingEvent = { ...decodeEvent(realRaw[3]!)!, id: "new-1" };
    api.publish([e]);

    let text = "";
    const done = () => text.includes("event: charged") && text.includes("\n\n", text.indexOf("event: charged"));
    while (!done()) {
      const { value } = await reader.read();
      text += new TextDecoder().decode(value);
    }
    ctrl.abort();
    expect(text).toContain("event: charged");
    expect(text).toContain('"subscriptionId":"1"');
    expect(text).toContain("id: new-1");
  });
});
