import type { BillingEvent } from "./events.js";

/** Seconds in the 30-day month used to normalise revenue. */
export const MONTH_SECONDS = 2_592_000n;
const DAY_SECONDS = 86_400n;

export interface PlanView {
  id: bigint;
  merchant: string;
  payout: string;
  token: string;
  amount: bigint;
  period: bigint;
  name: string;
  active: boolean;
  createdAt: Date | null;
  createdTx: string | null;
}

export interface ChargeRecord {
  period: number;
  amount: bigint;
  at: Date;
  txHash: string;
}

export type SubscriptionStatus = "active" | "past_due" | "cancelled";

export interface SubscriptionView {
  id: bigint;
  planId: bigint;
  subscriber: string;
  cycles: number;
  allowance: bigint;
  status: SubscriptionStatus;
  periodsPaid: number;
  /** Unix seconds when the next period starts, as last written by the contract. */
  nextChargeAt: bigint | null;
  failedAttempts: number;
  /** Unix seconds of the last failed charge, null when the last attempt succeeded. */
  lastFailedAt: bigint | null;
  startedAt: Date;
  cancelledBy: string | null;
  charges: ChargeRecord[];
}

export interface BillingState {
  plans: Map<bigint, PlanView>;
  subscriptions: Map<bigint, SubscriptionView>;
}

const seconds = (d: Date): bigint => BigInt(Math.floor(d.getTime() / 1000));

/** Order events as the chain did: by ledger, then by event id within a ledger. */
const chainOrder = (a: BillingEvent, b: BillingEvent): number =>
  a.ledger - b.ledger || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Fold the contract's events into the current plans and subscriptions. */
export function project(events: readonly BillingEvent[]): BillingState {
  const plans = new Map<bigint, PlanView>();
  const subscriptions = new Map<bigint, SubscriptionView>();

  for (const e of [...events].sort(chainOrder)) {
    switch (e.type) {
      case "plan_created":
        plans.set(e.planId, {
          id: e.planId,
          merchant: e.merchant,
          payout: e.payout,
          token: e.token,
          amount: e.amount,
          period: e.period,
          name: e.name,
          active: true,
          createdAt: e.at,
          createdTx: e.txHash,
        });
        break;
      case "plan_archived": {
        const p = plans.get(e.planId);
        if (p) p.active = false;
        break;
      }
      case "subscribed":
        subscriptions.set(e.subscriptionId, {
          id: e.subscriptionId,
          planId: e.planId,
          subscriber: e.subscriber,
          cycles: e.cycles,
          allowance: e.allowance,
          status: "active",
          periodsPaid: 0,
          nextChargeAt: null,
          failedAttempts: 0,
          lastFailedAt: null,
          startedAt: e.at,
          cancelledBy: null,
          charges: [],
        });
        break;
      case "charged":
      case "credited": {
        const s = subscriptions.get(e.subscriptionId);
        if (!s) break;
        s.periodsPaid = e.period;
        s.nextChargeAt = e.nextChargeAt;
        s.status = "active";
        s.failedAttempts = 0;
        s.lastFailedAt = null;
        if (e.type === "charged") {
          s.charges.push({ period: e.period, amount: e.amount, at: e.at, txHash: e.txHash });
          s.allowance = s.allowance > e.amount ? s.allowance - e.amount : 0n;
        }
        break;
      }
      case "charge_failed": {
        const s = subscriptions.get(e.subscriptionId);
        if (!s) break;
        s.status = "past_due";
        s.failedAttempts = e.attempt;
        s.lastFailedAt = seconds(e.at);
        break;
      }
      case "subscription_cancelled": {
        const s = subscriptions.get(e.subscriptionId);
        if (!s) break;
        s.status = "cancelled";
        s.cancelledBy = e.by;
        s.allowance = 0n;
        break;
      }
    }
  }
  return { plans, subscriptions };
}

/** The contract's retry rule: a quarter of the period, at most one day. */
export const retryInterval = (period: bigint): bigint => {
  const quarter = period / 4n;
  return quarter < DAY_SECONDS ? quarter : DAY_SECONDS;
};

export type ChargeState = "due" | "not_due" | "retry_wait" | "cancelled" | "completed" | "unknown";

/**
 * Whether `charge(id)` would go through at `now` (unix seconds), mirroring the
 * contract's `check_due`. "completed" means every authorised period is paid, so the
 * allowance is spent and a charge would only record a failure.
 */
export function chargeState(state: BillingState, id: bigint, now: bigint): ChargeState {
  const s = state.subscriptions.get(id);
  const plan = s && state.plans.get(s.planId);
  if (!s || !plan || s.nextChargeAt === null) return "unknown";
  if (s.status === "cancelled") return "cancelled";
  if (s.periodsPaid >= s.cycles) return "completed";
  if (now < s.nextChargeAt) return "not_due";
  if (s.status === "past_due" && s.lastFailedAt !== null && now < s.lastFailedAt + retryInterval(plan.period)) {
    return "retry_wait";
  }
  return "due";
}

/** Subscriptions a keeper can charge right now, the longest overdue first. */
export function dueList(state: BillingState, now: bigint): SubscriptionView[] {
  return [...state.subscriptions.values()]
    .filter((s) => chargeState(state, s.id, now) === "due")
    .sort((a, b) => (a.nextChargeAt! < b.nextChargeAt! ? -1 : a.nextChargeAt! > b.nextChargeAt! ? 1 : 0));
}

/**
 * Recurring revenue per token, every live subscription normalised to a 30-day month
 * (floored to the token's smallest unit). Cancelled and completed subscriptions count 0.
 */
export function monthlyRevenue(state: BillingState): Map<string, bigint> {
  const out = new Map<string, bigint>();
  for (const s of state.subscriptions.values()) {
    const plan = state.plans.get(s.planId);
    if (!plan || s.status === "cancelled" || s.periodsPaid >= s.cycles) continue;
    out.set(plan.token, (out.get(plan.token) ?? 0n) + (plan.amount * MONTH_SECONDS) / plan.period);
  }
  return out;
}
