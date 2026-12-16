import { ExternalLink } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { txUrl } from "../lib/config";
import { Id } from "./Id";

/** "Done" always carries proof: what changed, the transaction, the time, a link to check it, and the next step. */
export function Receipt({ title, hash, ledger, children, next }: { title: string; hash: string; ledger: number | null; children: ReactNode; next?: ReactNode }) {
  const h = useRef<HTMLHeadingElement>(null);
  useEffect(() => h.current?.focus(), []);
  const now = new Date();
  return (
    <section aria-labelledby="receipt-h" className="rounded-md bg-ok-bg/60 px-4 py-5 shadow-[inset_0_0_0_1px_#cfe3d6] sm:px-6">
      <h2 id="receipt-h" ref={h} tabIndex={-1} className="text-title outline-none">
        {title}
      </h2>
      <div className="mt-3 space-y-2 text-small">{children}</div>
      <dl className="mt-4 grid gap-x-6 gap-y-3 text-small sm:grid-cols-[auto_1fr]">
        <dt className="text-muted">Transaction</dt>
        <dd className="min-w-0">
          <Id value={hash} kind="tx" />
        </dd>
        <dt className="text-muted">Recorded</dt>
        <dd className="tnum">
          {ledger ? `Ledger ${ledger.toLocaleString("en-US")} · ` : ""}
          {now.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "medium" })} your time ({now.toISOString().slice(11, 19)} UTC)
        </dd>
      </dl>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a href={txUrl(hash)} target="_blank" rel="noreferrer noopener" className="btn inline-flex min-h-11 items-center gap-2 rounded-sm bg-bg px-4 text-small font-medium shadow-[inset_0_0_0_1px_var(--color-line)]">
          Check it on Stellar Expert <ExternalLink aria-hidden="true" size={14} strokeWidth={1.75} />
        </a>
        {next}
      </div>
    </section>
  );
}
