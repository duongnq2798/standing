import { dueList, type BillingState } from "@standing/core";

/** Sends `charge(id)`: "paid" when it moved one period's price, "failed" when the contract recorded a failed pull. */
export interface Charger {
  charge(subscriptionId: bigint): Promise<"paid" | "failed">;
}

export type ChargeOutcome =
  | { subscriptionId: bigint; outcome: "paid" | "failed" }
  | { subscriptionId: bigint; outcome: "refused" | "error"; error: string };

/** The contract's error codes (contracts/billing/src/lib.rs `Error`). */
export const CONTRACT_ERRORS: Record<number, string> = {
  1: "PlanNotFound", 2: "PlanInactive", 3: "SubscriptionNotFound", 4: "SubscriptionCancelled",
  5: "NotDue", 6: "RetryTooSoon", 7: "InvalidAmount", 8: "InvalidPeriod", 9: "InvalidCycles",
  10: "NameTooLong", 11: "NotAllowed", 12: "Overflow",
};

/** "#5 NotDue" from an error whose text carries `Error(Contract, #5)`, else null. */
export function contractError(err: unknown): string | null {
  const m = /Error\(Contract, #(\d+)\)/.exec(String(err instanceof Error ? err.message : err));
  if (!m) return null;
  const code = Number(m[1]);
  return `#${code} ${CONTRACT_ERRORS[code] ?? "Unknown"}`;
}

/**
 * Charge every subscription that is due at `now` (unix seconds), the longest overdue first.
 * `graceSeconds` waits that long past each boundary, because the contract checks ledger time,
 * which can trail the keeper's clock by a few seconds. A refusal (the contract said no in
 * simulation, so no fee was paid) is reported and the loop goes on.
 */
export async function chargeDue(opts: { state: BillingState; now: bigint; charger: Charger; graceSeconds?: bigint }): Promise<ChargeOutcome[]> {
  const out: ChargeOutcome[] = [];
  for (const s of dueList(opts.state, opts.now - (opts.graceSeconds ?? 0n))) {
    try {
      out.push({ subscriptionId: s.id, outcome: await opts.charger.charge(s.id) });
    } catch (err) {
      const code = contractError(err);
      out.push(
        code
          ? { subscriptionId: s.id, outcome: "refused", error: code }
          : { subscriptionId: s.id, outcome: "error", error: String(err instanceof Error ? err.message : err).slice(0, 300) },
      );
    }
  }
  return out;
}
