import { AlertTriangle, RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import type { Explained } from "../lib/format";
import { Button } from "./Button";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-sm bg-surface motion-safe:animate-pulse ${className}`} />;
}

export function Empty({ title, children, action, as: H = "h2" }: { title: string; children: ReactNode; action?: ReactNode; as?: "h2" | "h3" }) {
  return (
    <div className="rounded-md border border-dashed border-line-strong px-5 py-8 sm:px-8">
      <svg aria-hidden="true" viewBox="0 0 120 10" className="mb-4 h-2.5 w-28">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect key={i} x={i * 20} width="17" height="10" rx="1.5" className="fill-surface-2" />
        ))}
      </svg>
      <H className="text-title">{title}</H>
      <div className="mt-2 max-w-[60ch] text-muted">{children}</div>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBox({ error, onRetry }: { error: Explained; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-md bg-danger-bg px-4 py-4 text-danger sm:px-5">
      <div className="flex items-start gap-3">
        <AlertTriangle aria-hidden="true" size={18} strokeWidth={1.75} className="mt-0.5 flex-none" />
        <div className="min-w-0">
          <p className="font-medium">{error.title}</p>
          <p className="mt-1 text-small text-ink">{error.hint}</p>
          {error.code && <p className="ledger mt-2 text-caption">Contract error {error.code}</p>}
          {onRetry && (
            <Button variant="tonal" className="mt-3" onClick={onRetry}>
              <RotateCw aria-hidden="true" size={15} strokeWidth={1.75} /> Try again
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
