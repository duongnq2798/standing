import type { ChargeState, Subscription } from "../lib/api";

/** State is never colour alone: each pill has its own glyph shape and a word. */
type Kind = "active" | "due" | "past_due" | "off" | "done";
const look: Record<Kind, { cls: string; glyph: string }> = {
  active: { cls: "bg-surface-2 text-ink", glyph: "size-2 rounded-full bg-ink" },
  due: { cls: "bg-accent-soft text-accent", glyph: "size-2 rounded-full border-2 border-accent" },
  past_due: { cls: "bg-due-bg text-due", glyph: "h-2 w-[9px] bg-due-mark [clip-path:polygon(50%_0,100%_100%,0_100%)]" },
  off: { cls: "text-muted shadow-[inset_0_0_0_1px_var(--color-line)]", glyph: "size-2 rotate-45 bg-[linear-gradient(currentColor,currentColor)_center/100%_2px_no-repeat,linear-gradient(currentColor,currentColor)_center/2px_100%_no-repeat]" },
  done: { cls: "bg-ok-bg text-ok", glyph: "h-[7px] w-[4px] -translate-y-px rotate-45 border-r-2 border-b-2 border-ok" },
};

export function Pill({ kind, children }: { kind: Kind; children: string }) {
  const l = look[kind];
  return (
    <span className={`inline-flex h-6 items-center gap-1.5 rounded-sm px-2 text-caption font-medium whitespace-nowrap ${l.cls}`}>
      <span aria-hidden="true" className={`flex-none ${l.glyph}`} />
      {children}
    </span>
  );
}

export function SubStatus({ s }: { s: Pick<Subscription, "status" | "chargeState"> }) {
  if (s.status === "cancelled") return <Pill kind="off">Cancelled</Pill>;
  if (s.chargeState === "completed") return <Pill kind="done">All periods paid</Pill>;
  if (s.status === "past_due") return <Pill kind="past_due">Past due</Pill>;
  if (s.chargeState === "due") return <Pill kind="due">Due now</Pill>;
  return <Pill kind="active">Active</Pill>;
}

export const chargeWords: Record<ChargeState, string> = {
  due: "due now",
  not_due: "scheduled",
  retry_wait: "waiting to retry",
  cancelled: "cancelled",
  completed: "all paid",
  unknown: "unknown",
};
