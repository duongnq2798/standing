/**
 * The product's one picture: the periods a subscriber authorised, as segments.
 * Paid periods are ink, the next one is outlined in the accent, the rest are open, a cancelled run is struck.
 * Above 36 periods the segments become one bar, so the drawing never turns to noise.
 */
export function Meter({ cycles, paid, cancelled = false, pastDue = false, label }: { cycles: number; paid: number; cancelled?: boolean; pastDue?: boolean; label: string }) {
  const many = cycles > 36;
  const next = !cancelled && paid < cycles ? paid : -1;
  return (
    <div role="img" aria-label={label} className="w-full">
      {many ? (
        <div className={`relative h-2.5 overflow-hidden rounded-xs bg-surface-2 ${cancelled ? "opacity-60" : ""}`}>
          <div className="absolute inset-y-0 left-0 bg-ink" style={{ width: `${(paid / cycles) * 100}%` }} />
          {next >= 0 && <div className={`absolute inset-y-0 w-[3px] ${pastDue ? "bg-due-mark" : "bg-accent"}`} style={{ left: `${(paid / cycles) * 100}%` }} />}
        </div>
      ) : (
        <div className={`flex h-2.5 gap-[3px] ${cancelled ? "opacity-60" : ""}`}>
          {Array.from({ length: cycles }, (_, i) => (
            <span
              key={i}
              className={`min-w-[3px] flex-1 rounded-xs ${
                i < paid ? "bg-ink" : i === next ? (pastDue ? "bg-due-bg shadow-[inset_0_0_0_1.5px_var(--color-due-mark)]" : "bg-accent-soft shadow-[inset_0_0_0_1.5px_var(--color-accent)]") : "bg-surface-2"
              }`}
            />
          ))}
        </div>
      )}
      {cancelled && <div aria-hidden="true" className="-mt-[6px] h-[1.5px] w-full bg-muted" />}
    </div>
  );
}
