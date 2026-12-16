import { decodeEvent, type BillingEvent, type RawEvent } from "@standing/core";
import type { Gap, Store } from "./store.js";

/** One page of Soroban RPC `getEvents`. */
export interface EventPage {
  events: RawEvent[];
  cursor: string;
  latestLedger: number;
  oldestLedger: number;
}

/** Where events come from: Soroban RPC in production, a stand-in in tests. */
export interface EventSource {
  getEvents(req: { startLedger?: number; cursor?: string }): Promise<EventPage>;
}

export interface SyncResult {
  added: BillingEvent[];
  latestLedger: number | null;
  gap: Gap | null;
}

/**
 * Read every new contract event into the store. Starts at `startLedger` the first time, then
 * from the saved cursor. If the RPC has already dropped ledgers the store still needed (it keeps
 * about a week), the gap is recorded and reported, and syncing goes on from the oldest ledger
 * the RPC still holds; the contract's own records stay the source of truth for those
 * subscriptions.
 */
export async function syncOnce(opts: { rpc: EventSource; store: Store; startLedger: number; maxPages?: number }): Promise<SyncResult> {
  const { rpc, store, startLedger } = opts;
  const saved = store.cursor();
  let req: { startLedger?: number; cursor?: string } = saved ? { cursor: saved } : { startLedger };
  const added: BillingEvent[] = [];
  let gap: Gap | null = null;
  let latestLedger: number | null = null;

  for (let page = 0; page < (opts.maxPages ?? 50); page++) {
    const res = await rpc.getEvents(req);
    latestLedger = res.latestLedger;
    if (page === 0) {
      const from = saved ? (store.status().lastLedger ?? startLedger) : startLedger;
      if (from < res.oldestLedger) {
        gap = { fromLedger: from, oldestAvailable: res.oldestLedger };
        store.setGap(gap);
      }
    }
    for (const raw of res.events) {
      const e = decodeEvent(raw);
      if (e && store.add(e)) added.push(e);
    }
    if (res.cursor) store.setCursor(res.cursor);
    if (res.events.length === 0 || !res.cursor) break;
    req = { cursor: res.cursor };
  }
  return { added, latestLedger, gap };
}
