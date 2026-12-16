import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { accountUrl, txUrl } from "../lib/config";
import { groupId } from "../lib/format";

/**
 * An address or hash in full, in groups of four on a mono grid so two values compare row by row.
 * Never shortened: shortened IDs invite address poisoning. Screen readers get one plain copy.
 */
export function Id({ value, kind = "account", copy = true, className = "" }: { value: string; kind?: "account" | "tx" | "none"; copy?: boolean; className?: string }) {
  const [copied, setCopied] = useState(false);
  const groups = groupId(value);
  const href = kind === "tx" ? txUrl(value) : kind === "account" ? accountUrl(value) : null;
  const body = (
    <span className="ledger text-caption leading-[1.55] text-ink">
      <span aria-hidden="true" className="inline-flex flex-wrap gap-x-[0.55ch]">
        {groups.map((g, i) => (
          <span key={i}>{g}</span>
        ))}
      </span>
      <span className="sr-only">{value}</span>
    </span>
  );
  return (
    <span className={`inline-flex min-w-0 max-w-full items-start gap-1.5 ${className}`}>
      {href ? (
        <a href={href} target="_blank" rel="noreferrer noopener" className="min-w-0 underline decoration-line-strong underline-offset-3 hover:decoration-accent" title="Open in Stellar Expert (testnet)">
          {body}
        </a>
      ) : (
        <span className="min-w-0">{body}</span>
      )}
      {copy && (
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText(value).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}
          className="-m-2 grid size-9 flex-none place-items-center rounded-sm text-muted hover:text-ink"
          aria-label={copied ? "Copied" : "Copy in full"}
        >
          {copied ? <Check size={14} strokeWidth={1.75} /> : <Copy size={14} strokeWidth={1.75} />}
        </button>
      )}
    </span>
  );
}
