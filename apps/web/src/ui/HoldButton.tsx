import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";

/** How long a press must last to count. A timer decides, never the animation. */
export const HOLD_MS = 800;

/**
 * The signature interaction: press and hold to sign. Holding fills the bar; letting go early springs it back and
 * shakes once. Enter confirms at once, Space holds, a click from assistive technology (detail 0) confirms.
 * A plain mouse click only shows the hint, so a stray click never starts a transaction.
 */
export function HoldButton({
  children,
  onConfirm,
  disabled = false,
  busy = null,
  hint = "Press and hold",
  tone = "accent",
}: {
  children: ReactNode;
  onConfirm: () => void;
  disabled?: boolean;
  /** The real phase while a transaction is in flight, e.g. "Now sign in Varial". Locks the button. */
  busy?: string | null;
  hint?: string;
  tone?: "accent" | "danger";
}) {
  const [holding, setHolding] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fired = useRef(false);
  const btn = useRef<HTMLButtonElement>(null);
  /** A key already handled this press (Enter confirms, Space holds), so the click the browser adds must not count. */
  const fromKey = useRef(false);
  const locked = disabled || Boolean(busy);

  const start = useCallback(() => {
    if (locked || timer.current) return;
    fired.current = false;
    setHolding(true);
    setShowHint(false);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      fired.current = true;
      setHolding(false);
      if ("vibrate" in navigator) navigator.vibrate?.(12);
      onConfirm();
    }, HOLD_MS);
  }, [locked, onConfirm]);

  const release = useCallback(() => {
    if (!timer.current) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    setHolding(false);
    if (fired.current) return;
    // released early: the bar springs back, the button shakes once, and the hint says what to do
    setShowHint(true);
    const el = btn.current;
    if (el) {
      el.classList.remove("shake");
      void el.offsetWidth;
      el.classList.add("shake");
    }
  }, []);

  useEffect(() => () => clearTimeout(timer.current), []);

  const fill = tone === "danger" ? "bg-danger" : "bg-accent";
  const ground = tone === "danger" ? "bg-danger-bg text-danger" : "bg-accent-soft text-accent";
  return (
    <div className="w-full max-w-[28rem]">
      <button
        type="button"
        disabled={locked}
        aria-disabled={locked}
        aria-describedby="hold-hint"
        ref={btn}
        className={`relative isolate flex min-h-14 w-full items-center justify-center overflow-hidden rounded-sm px-5 text-lead font-medium select-none touch-none ${ground} disabled:cursor-not-allowed ${busy ? "" : "disabled:opacity-55"}`}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          start();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onLostPointerCapture={release}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") fromKey.current = true;
          if (e.key === "Enter") {
            e.preventDefault();
            if (!locked && !e.repeat) onConfirm();
          } else if (e.key === " ") {
            e.preventDefault();
            if (!e.repeat) start();
          }
        }}
        onKeyUp={(e) => e.key === " " && release()}
        onClick={(e) => {
          // a screen reader's activation has no press to hold; the browser's own click after a key press is ignored
          if (fromKey.current) {
            fromKey.current = false;
            return;
          }
          if (e.detail === 0 && !locked) onConfirm();
        }}
        onAnimationEnd={(e) => e.currentTarget.classList.remove("shake")}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-0 -z-10 origin-left ${fill}`}
          style={{
            transform: `scaleX(${holding ? 1 : 0})`,
            transition: holding ? `transform ${HOLD_MS}ms linear` : "transform 420ms var(--ease-spring)",
          }}
        />
        <span className={`transition-colors duration-150 ${holding ? "text-accent-ink" : ""}`} aria-live="polite">
          {busy ?? children}
        </span>
      </button>
      <p id="hold-hint" className={`mt-2 text-caption ${showHint ? "text-ink" : "text-muted"}`}>
        {busy ? "Keep this tab open." : showHint ? `${hint} for under a second. Enter also works.` : `${hint}, or press Enter.`}
      </p>
    </div>
  );
}
