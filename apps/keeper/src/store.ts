import { DatabaseSync } from "node:sqlite";
import type { BillingEvent } from "@standing/core";
import { fromStored, toStored } from "./json.js";

export interface Gap {
  /** The ledger the indexer needed to read from. */
  fromLedger: number;
  /** The oldest ledger the RPC still holds: events between the two are lost to this indexer. */
  oldestAvailable: number;
}

export interface StoreStatus {
  events: number;
  lastLedger: number | null;
  cursor: string | null;
  gap: Gap | null;
}

export interface Store {
  /** Adds an event; false when it was already stored (events are keyed by their RPC id). */
  add(e: BillingEvent): boolean;
  events(): BillingEvent[];
  /** Events stored after the one with this id, in chain order. */
  eventsAfter(id: string): BillingEvent[];
  /** Ties the file to one contract; throws if it already holds another contract's events. */
  bindContract(contractId: string): void;
  cursor(): string | null;
  setCursor(cursor: string): void;
  setGap(gap: Gap): void;
  status(): StoreStatus;
  close(): void;
}

/** An event log in SQLite (node:sqlite). Pass ":memory:" for a throwaway store. */
export function openStore(path: string): Store {
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS events (id TEXT PRIMARY KEY, ledger INTEGER NOT NULL, body TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS events_order ON events (ledger, id);
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  `);
  const insert = db.prepare("INSERT OR IGNORE INTO events (id, ledger, body) VALUES (?, ?, ?)");
  const all = db.prepare("SELECT body FROM events ORDER BY ledger, id");
  const after = db.prepare(
    "SELECT body FROM events WHERE (ledger, id) > (SELECT ledger, id FROM events WHERE id = ?) ORDER BY ledger, id",
  );
  const getMeta = db.prepare("SELECT value FROM meta WHERE key = ?");
  const setMeta = db.prepare("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
  const stats = db.prepare("SELECT COUNT(*) AS n, MAX(ledger) AS last FROM events");

  const meta = (key: string): string | null => (getMeta.get(key) as { value: string } | undefined)?.value ?? null;
  const rows = (r: unknown[]) => r.map((x) => fromStored<BillingEvent>((x as { body: string }).body));

  return {
    add: (e) => insert.run(e.id, e.ledger, toStored(e)).changes > 0,
    events: () => rows(all.all()),
    eventsAfter: (id) => rows(after.all(id)),
    bindContract(contractId) {
      const bound = meta("contract");
      if (bound && bound !== contractId) throw new Error(`This store holds events of contract ${bound}, not ${contractId}. Use another DB_PATH.`);
      if (!bound) setMeta.run("contract", contractId);
    },
    cursor: () => meta("cursor"),
    setCursor: (c) => void setMeta.run("cursor", c),
    setGap: (g) => void setMeta.run("gap", JSON.stringify(g)),
    status: () => {
      const s = stats.get() as { n: number; last: number | null };
      const gap = meta("gap");
      return { events: s.n, lastLedger: s.last, cursor: meta("cursor"), gap: gap ? (JSON.parse(gap) as Gap) : null };
    },
    close: () => db.close(),
  };
}
