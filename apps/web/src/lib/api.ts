import { useEffect, useSyncExternalStore } from "react";
import { config } from "./config";

/** The keeper's JSON: bigints arrive as decimal strings, dates as ISO strings. */
export interface Plan {
  id: string;
  merchant: string;
  payout: string;
  token: string;
  amount: string;
  period: string;
  name: string;
  active: boolean;
  createdAt: string;
  createdTx: string;
}
export interface Charge {
  period: number;
  amount: string;
  at: string;
  txHash: string;
}
export type ChargeState = "due" | "not_due" | "retry_wait" | "cancelled" | "completed" | "unknown";
export interface Subscription {
  id: string;
  planId: string;
  subscriber: string;
  cycles: number;
  allowance: string;
  status: "active" | "past_due" | "cancelled";
  periodsPaid: number;
  nextChargeAt: string | null;
  failedAttempts: number;
  lastFailedAt: string | null;
  startedAt: string;
  cancelledBy: string | null;
  charges: Charge[];
  chargeState: ChargeState;
}
export interface Status {
  events: number;
  lastLedger: number | null;
  gap: unknown;
  charging?: boolean;
  /** Set by the hosted read API: events older than this ledger are no longer in the RPC. */
  historyFrom?: number;
  stream?: boolean;
  keeper?: string | null;
  lastTick?: string | null;
  lastError?: string | null;
}
/** One contract event as the stream sends it. */
export interface LiveEvent {
  id: string;
  type: string;
  txHash: string;
  at: string;
  subscriptionId?: string;
  planId?: string;
  amount?: string;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${config.keeperUrl}${path}`, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`The indexer answered ${res.status} for ${path}`);
  return (await res.json()) as T;
}

interface Snapshot {
  phase: "loading" | "ready" | "offline";
  plans: Plan[];
  subs: Subscription[];
  status: Status | null;
  feed: LiveEvent[];
  error: string | null;
  updatedAt: number;
}

let snap: Snapshot = { phase: "loading", plans: [], subs: [], status: null, feed: [], error: null, updatedAt: 0 };
const listeners = new Set<() => void>();
const set = (patch: Partial<Snapshot>) => {
  snap = { ...snap, ...patch };
  for (const l of listeners) l();
};

let inflight: Promise<void> | null = null;
export function refresh(): Promise<void> {
  inflight ??= (async () => {
    try {
      const [plans, subs, status, feed] = await Promise.all([
        get<Plan[]>("/v1/plans"),
        get<Subscription[]>("/v1/subscriptions"),
        get<Status>("/v1/status"),
        config.live === "poll" ? get<LiveEvent[]>("/v1/events") : Promise.resolve(null),
      ]);
      set({ phase: "ready", plans, subs, status, ...(feed ? { feed } : {}), error: null, updatedAt: Date.now() });
    } catch (e) {
      set({ phase: snap.phase === "ready" ? "ready" : "offline", error: e instanceof Error ? e.message : String(e) });
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

let source: EventSource | null = null;
let users = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let poll: ReturnType<typeof setInterval> | undefined;

function open() {
  void refresh();
  if (config.live === "stream" && typeof EventSource !== "undefined") {
    source = new EventSource(`${config.keeperUrl}/v1/stream`);
    const onEvent = (msg: MessageEvent<string>) => {
      try {
        const e = JSON.parse(msg.data) as LiveEvent;
        set({ feed: [e, ...snap.feed.filter((x) => x.id !== e.id)].slice(0, 50) });
      } catch {
        /* a frame that is not JSON is ignored */
      }
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 250);
    };
    for (const t of ["plan_created", "plan_archived", "subscribed", "charged", "charge_failed", "credited", "subscription_cancelled"]) {
      source.addEventListener(t, onEvent as EventListener);
    }
  }
  // with a stream, a slow poll keeps the next-charge clocks honest if it drops; without one, polling is the feed
  poll = setInterval(() => {
    if (config.live === "stream" || document.visibilityState === "visible") void refresh();
  }, config.live === "poll" ? 8_000 : 30_000);
}
function close() {
  source?.close();
  source = null;
  clearInterval(poll);
  clearTimeout(timer);
}

/** Plans, subscriptions and the live feed from the keeper, kept current by its event stream. */
export function useKeeper(): Snapshot {
  useEffect(() => {
    if (users++ === 0) open();
    return () => {
      if (--users === 0) close();
    };
  }, []);
  return useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => snap,
    () => snap,
  );
}

/** Seconds since 1970, ticking once a second, for "next charge in …" clocks. */
export function useNow(): number {
  return useSyncExternalStore(subscribeClock, () => clock, () => clock);
}
let clock = Math.floor(Date.now() / 1000);
const clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | undefined;
function subscribeClock(l: () => void) {
  clockListeners.add(l);
  clockTimer ??= setInterval(() => {
    clock = Math.floor(Date.now() / 1000);
    for (const x of clockListeners) x();
  }, 1000);
  return () => {
    clockListeners.delete(l);
    if (clockListeners.size === 0) {
      clearInterval(clockTimer);
      clockTimer = undefined;
    }
  };
}

/** Subscriptions that can still charge come first, newest first within each group. */
export const byRelevance = (a: Subscription, b: Subscription): number => {
  const live = (s: Subscription) => (s.status !== "cancelled" && s.periodsPaid < s.cycles ? 0 : 1);
  return live(a) - live(b) || Number(b.id) - Number(a.id);
};
