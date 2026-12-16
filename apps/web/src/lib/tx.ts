import { useCallback, useState } from "react";
import { toast } from "sonner";
import type { Phase } from "./chain";
import { explainError, type Explained } from "./format";
import { refresh } from "./api";

export const phaseWords: Record<Phase, string | null> = {
  idle: null,
  preparing: "Checking with the network",
  wallet: "Now sign in Freighter",
  sent: "Waiting for the network",
  done: null,
  error: null,
};

/**
 * Runs one contract write and keeps its phase honest: the label follows the real state,
 * and "done" exists only together with a transaction hash.
 */
export function useTx<T>() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<Explained | null>(null);
  const [receipt, setReceipt] = useState<{ hash: string; ledger: number | null; result: T } | null>(null);

  const run = useCallback(async (label: string, fn: (onPhase: (p: Phase) => void) => Promise<{ hash: string; ledger: number | null; result: T }>) => {
    const id = toast.loading(phaseWords.preparing);
    setError(null);
    setReceipt(null);
    try {
      const r = await fn((p) => {
        setPhase(p);
        const w = phaseWords[p];
        if (w) toast.loading(w, { id });
      });
      setReceipt(r);
      toast.success(label, { id, description: "Recorded on Stellar testnet." });
      void refresh();
      return r;
    } catch (e) {
      const ex = explainError(e);
      setPhase("error");
      setError(ex);
      toast.error(ex.title, { id, description: ex.code ? `Contract error ${ex.code}` : ex.hint });
      return null;
    }
  }, []);

  const reset = useCallback(() => {
    setPhase("idle");
    setError(null);
    setReceipt(null);
  }, []);

  return { phase, error, receipt, run, reset, busy: phaseWords[phase] };
}
