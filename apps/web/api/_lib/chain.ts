import {
  decodeEntry,
  decodeEvent,
  decodeInstance,
  entryKey,
  fromLedger,
  instanceKey,
  type BillingEvent,
  type BillingState,
  type LedgerSnapshot,
  type RawEvent,
} from "@standing/core";

/** Server-side settings. The defaults are the testnet deployment the app is built for. */
export const env = {
  rpcUrl: process.env.RPC_URL ?? "https://soroban-testnet.stellar.org",
  contractId: process.env.CONTRACT_ID ?? "CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV",
  startLedger: Number(process.env.START_LEDGER ?? 6275150),
  networkPassphrase: process.env.NETWORK_PASSPHRASE ?? "Test SDF Network ; September 2015",
};

let rpcId = 0;
async function rpc<T>(method: string, params: unknown): Promise<T> {
  const res = await fetch(env.rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: ++rpcId, method, params }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json()) as { result?: T; error?: { message: string } };
  if (!body.result) throw new Error(`${method}: ${body.error?.message ?? `HTTP ${res.status}`}`);
  return body.result;
}

interface Entries {
  entries: Array<{ key: string; xdr: string }> | null;
  latestLedger: number;
}

async function ledgerEntries(keys: string[]): Promise<Entries> {
  const out: Entries = { entries: [], latestLedger: 0 };
  for (let i = 0; i < keys.length; i += 200) {
    const page = await rpc<Entries>("getLedgerEntries", { keys: keys.slice(i, i + 200) });
    out.entries!.push(...(page.entries ?? []));
    out.latestLedger = Math.max(out.latestLedger, page.latestLedger);
  }
  return out;
}

/** Every event of the contract the RPC still keeps (about the last 7 days). */
async function recentEvents(): Promise<{ events: BillingEvent[]; oldestLedger: number }> {
  const health = await rpc<{ oldestLedger: number }>("getHealth", {});
  const startLedger = Math.max(env.startLedger, health.oldestLedger + 1);
  const events: BillingEvent[] = [];
  let cursor: string | undefined;
  for (let round = 0; round < 50; round++) {
    const page = await rpc<{ events: RawEvent[]; cursor?: string }>("getEvents", {
      ...(cursor ? {} : { startLedger }),
      filters: [{ type: "contract", contractIds: [env.contractId] }],
      pagination: { limit: 1000, ...(cursor ? { cursor } : {}) },
    });
    for (const raw of page.events) {
      const e = decodeEvent(raw);
      if (e) events.push(e);
    }
    if (page.events.length < 1000 || !page.cursor) break;
    cursor = page.cursor;
  }
  return { events, oldestLedger: startLedger };
}

export interface Reading {
  state: BillingState;
  events: BillingEvent[];
  latestLedger: number;
  /** Charges and events before this ledger are no longer in the RPC; storage still has the current state. */
  historyFrom: number;
  readAt: number;
}

let cached: { at: number; value: Promise<Reading> } | null = null;

/** The contract's current plans and subscriptions from storage, with the RPC's recent events on top. */
export function read(): Promise<Reading> {
  if (cached && Date.now() - cached.at < 4_000) return cached.value;
  const value = (async (): Promise<Reading> => {
    const [instance, recent] = await Promise.all([ledgerEntries([instanceKey(env.contractId)]), recentEvents()]);
    const counts = instance.entries?.[0] ? decodeInstance(instance.entries[0].xdr) : { planCount: 0n, subscriptionCount: 0n };
    const keys: string[] = [];
    for (let i = 1n; i <= counts.planCount; i++) keys.push(entryKey(env.contractId, "Plan", i));
    for (let i = 1n; i <= counts.subscriptionCount; i++) keys.push(entryKey(env.contractId, "Subscription", i));
    const found = await ledgerEntries(keys);
    const snap: LedgerSnapshot = { ...counts, plans: new Map(), subscriptions: new Map() };
    for (const e of found.entries ?? []) {
      const d = decodeEntry(e.xdr);
      if (d?.kind === "Plan") snap.plans.set(d.id, d.value);
      if (d?.kind === "Subscription") snap.subscriptions.set(d.id, d.value);
    }
    return {
      state: fromLedger(snap, recent.events),
      events: recent.events,
      latestLedger: Math.max(instance.latestLedger, found.latestLedger),
      historyFrom: recent.oldestLedger,
      readAt: Date.now(),
    };
  })();
  cached = { at: Date.now(), value };
  value.catch(() => (cached = null));
  return value;
}

/** JSON with bigints as decimal strings, as the keeper sends them. */
export const json = (body: unknown, status = 200, cache = "public, s-maxage=4, stale-while-revalidate=30"): Response =>
  new Response(JSON.stringify(body, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v)), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache },
  });
