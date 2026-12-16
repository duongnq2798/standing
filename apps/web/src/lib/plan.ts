import { useEffect, useState } from "react";
import { useKeeper, type Plan } from "./api";
import { chain } from "./chain";

/** A plan from the indexer, or straight from the contract when the indexer is not reachable. */
export function usePlan(id: bigint): { plan: Plan | null; phase: "loading" | "ready" | "missing" | "error"; source: "indexer" | "chain" | null } {
  const k = useKeeper();
  const fromKeeper = k.plans.find((p) => p.id === id.toString()) ?? null;
  const [onChain, setChain] = useState<{ plan: Plan | null; phase: "loading" | "ready" | "missing" | "error" }>({ plan: null, phase: "loading" });

  useEffect(() => {
    if (fromKeeper || k.phase === "loading") return;
    let live = true;
    chain()
      .then((c) => c.readPlan(id))
      .then((p) => {
        if (!live) return;
        if (!p) return setChain({ plan: null, phase: "missing" });
        setChain({
          phase: "ready",
          plan: {
            id: id.toString(), merchant: p.merchant, payout: p.payout, token: p.token, amount: p.amount.toString(), period: p.period.toString(),
            name: p.name, active: p.active, createdAt: "", createdTx: "",
          },
        });
      })
      .catch(() => live && setChain({ plan: null, phase: "error" }));
    return () => {
      live = false;
    };
  }, [id, fromKeeper, k.phase]);

  if (fromKeeper) return { plan: fromKeeper, phase: "ready", source: "indexer" };
  if (k.phase === "loading") return { plan: null, phase: "loading", source: null };
  return { ...onChain, source: onChain.plan ? "chain" : null };
}
