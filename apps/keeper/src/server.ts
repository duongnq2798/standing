import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { chargeState, dueList, monthlyRevenue, project, type BillingEvent, type BillingState, type SubscriptionView } from "@standing/core";
import { toJson } from "./json.js";
import type { Store } from "./store.js";

export interface Api {
  server: Server;
  /** Send events to every connected SSE client. */
  publish(events: BillingEvent[]): void;
}

const nowSeconds = () => BigInt(Math.floor(Date.now() / 1000));

/**
 * Read-only HTTP API over the event log:
 *   GET /v1/plans, /v1/subscriptions, /v1/subscriptions/:id, /v1/due, /v1/revenue, /v1/status
 *   GET /v1/stream  Server-Sent Events, one `event: <type>` per contract event (Last-Event-ID resumes)
 * Every answer is computed from the stored events, so it matches the chain as far as the sync has read.
 */
export function createApi(opts: { store: Store; now?: () => bigint; extraStatus?: () => Record<string, unknown> }): Api {
  const { store } = opts;
  const now = opts.now ?? nowSeconds;
  const clients = new Set<ServerResponse>();

  const sub = (state: BillingState, s: SubscriptionView, t: bigint) => ({ ...s, chargeState: chargeState(state, s.id, t) });

  const send = (res: ServerResponse, status: number, body: unknown) => {
    res.writeHead(status, { "content-type": "application/json; charset=utf-8", "access-control-allow-origin": "*", "cache-control": "no-store" });
    res.end(toJson(body));
  };
  const sse = (e: BillingEvent) => `id: ${e.id}\nevent: ${e.type}\ndata: ${toJson(e)}\n\n`;

  const route = (req: IncomingMessage, res: ServerResponse) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-headers": "last-event-id" });
      return res.end();
    }
    if (req.method !== "GET") return send(res, 405, { error: "method not allowed" });
    const path = new URL(req.url ?? "/", "http://x").pathname.replace(/\/+$/, "");

    if (path === "/v1/stream") {
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", connection: "keep-alive", "access-control-allow-origin": "*" });
      res.write("retry: 3000\n\n");
      const last = req.headers["last-event-id"];
      if (typeof last === "string" && last) for (const e of store.eventsAfter(last)) res.write(sse(e));
      clients.add(res);
      req.on("close", () => clients.delete(res));
      return;
    }
    if (path === "/healthz") return send(res, 200, { ok: true });
    if (path === "/v1/status") return send(res, 200, { ...store.status(), ...(opts.extraStatus?.() ?? {}) });

    const state = project(store.events());
    const t = now();
    if (path === "/v1/plans") return send(res, 200, [...state.plans.values()]);
    if (path === "/v1/subscriptions") return send(res, 200, [...state.subscriptions.values()].map((s) => sub(state, s, t)));
    const m = /^\/v1\/subscriptions\/(\d{1,20})$/.exec(path);
    if (m) {
      const s = state.subscriptions.get(BigInt(m[1]!));
      return s ? send(res, 200, sub(state, s, t)) : send(res, 404, { error: "subscription not found" });
    }
    if (path === "/v1/due") return send(res, 200, dueList(state, t).map((s) => sub(state, s, t)));
    if (path === "/v1/revenue") return send(res, 200, Object.fromEntries(monthlyRevenue(state)));
    return send(res, 404, { error: "not found" });
  };

  const server = createServer((req, res) => {
    try {
      route(req, res);
    } catch (err) {
      send(res, 500, { error: "internal error" });
      console.error(err);
    }
  });
  const heartbeat = setInterval(() => clients.forEach((c) => c.write(": keep-alive\n\n")), 15_000);
  heartbeat.unref();
  server.on("close", () => {
    clearInterval(heartbeat);
    clients.forEach((c) => c.end());
  });

  return { server, publish: (events) => events.forEach((e) => clients.forEach((c) => c.write(sse(e)))) };
}
