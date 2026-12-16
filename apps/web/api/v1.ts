import { chargeState, dueList, monthlyRevenue, type BillingEvent, type BillingState, type SubscriptionView } from "@standing/core";
import { env, json, read } from "./_lib/chain.js";

/**
 * The keeper's read API, served without a keeper: the same JSON for /v1/plans, /v1/subscriptions,
 * /v1/subscriptions/:id, /v1/due, /v1/revenue and /v1/status, plus /v1/events (recent events, newest
 * first) in place of the event stream. vercel.json rewrites /v1/* here.
 */
const sub = (state: BillingState, s: SubscriptionView, t: bigint) => ({ ...s, chargeState: chargeState(state, s.id, t) });

const live = (e: BillingEvent) => ({
  id: e.id,
  type: e.type,
  txHash: e.txHash,
  at: e.at,
  ...("subscriptionId" in e ? { subscriptionId: e.subscriptionId } : {}),
  ...("planId" in e ? { planId: e.planId } : {}),
  ...("amount" in e ? { amount: e.amount } : {}),
});

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const path = `/${(url.searchParams.get("path") ?? "").replace(/^\/+|\/+$/g, "")}`;
  try {
    const r = await read();
    const t = BigInt(Math.floor(Date.now() / 1000));
    const { state } = r;
    switch (path) {
      case "/status":
        return json({
          source: "contract storage",
          contractId: env.contractId,
          events: r.events.length,
          lastLedger: r.latestLedger,
          historyFrom: r.historyFrom,
          gap: null,
          stream: false,
          charging: Boolean(process.env.KEEPER_SECRET),
          readAt: new Date(r.readAt).toISOString(),
        });
      case "/plans":
        return json([...state.plans.values()]);
      case "/subscriptions":
        return json([...state.subscriptions.values()].map((s) => sub(state, s, t)));
      case "/due":
        return json(dueList(state, t).map((s) => sub(state, s, t)));
      case "/revenue":
        return json(Object.fromEntries(monthlyRevenue(state)));
      case "/events":
        return json([...r.events].reverse().slice(0, 50).map(live));
    }
    const m = /^\/subscriptions\/(\d{1,20})$/.exec(path);
    if (m) {
      const s = state.subscriptions.get(BigInt(m[1]!));
      return s ? json(sub(state, s, t)) : json({ error: "subscription not found" }, 404);
    }
    return json({ error: "not found" }, 404);
  } catch (e) {
    console.error(e);
    return json({ error: "The chain could not be read just now" }, 502, "no-store");
  }
}
