import { ExternalLink } from "lucide-react";
import type { LiveEvent, Status } from "../lib/api";
import { config, txUrl } from "../lib/config";
import { formatAmount } from "../lib/format";

const words: Record<string, (e: LiveEvent) => string> = {
  plan_created: (e) => `Plan ${e.planId} published`,
  plan_archived: (e) => `Plan ${e.planId} archived`,
  subscribed: (e) => `Subscription ${e.subscriptionId} started`,
  charged: (e) => `Subscription ${e.subscriptionId} charged ${e.amount ? formatAmount(e.amount) : ""}`.trim(),
  charge_failed: (e) => `Charge failed on subscription ${e.subscriptionId}`,
  credited: (e) => `Period credited on subscription ${e.subscriptionId}`,
  subscription_cancelled: (e) => `Subscription ${e.subscriptionId} cancelled`,
};

/** What the chain just did, as the indexer streams it. */
export function Feed({ events, status }: { events: LiveEvent[]; status: Status | null }) {
  return (
    <section aria-labelledby="feed-h" className="rounded-md bg-surface p-4 sm:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="feed-h" className="text-small font-medium">
          Live from the chain
        </h2>
        <p className="tnum text-caption text-muted">{status?.lastLedger ? `ledger ${status.lastLedger.toLocaleString("en-US")}` : "waiting for the indexer"}</p>
      </div>
      {events.length === 0 ? (
        <p className="mt-3 text-small text-muted">
          {config.live === "poll"
            ? "No contract events in the last 7 days, which is as far back as the public RPC keeps them."
            : "New events appear here the moment the indexer reads them. This list starts empty on each visit."}
        </p>
      ) : (
        <ol className="mt-3 space-y-1" aria-live="polite">
          {events.slice(0, 8).map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-3 text-small">
              <span className="min-w-0 truncate">{(words[e.type] ?? ((x: LiveEvent) => x.type))(e)}</span>
              <a href={txUrl(e.txHash)} target="_blank" rel="noreferrer noopener" className="grid size-9 flex-none place-items-center text-muted hover:text-ink" aria-label="Open the transaction">
                <ExternalLink size={14} strokeWidth={1.75} />
              </a>
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 border-t border-line pt-3 text-caption text-muted">
        {config.live === "poll"
          ? `Read from the contract every few seconds. ${status?.charging ? "A daily job charges what is due; any account can send a due charge sooner." : "Any account can send a due charge from this dashboard."}`
          : status?.charging
            ? "The keeper is charging due subscriptions automatically."
            : "The indexer here is read-only; any account can still send a due charge."}
      </p>
    </section>
  );
}
