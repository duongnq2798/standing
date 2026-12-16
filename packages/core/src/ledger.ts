import { Address, scValToNative, xdr } from "@stellar/stellar-sdk";
import type { BillingEvent } from "./events.js";
import type { BillingState, PlanView, SubscriptionStatus, SubscriptionView } from "./state.js";

/**
 * The billing contract's state read straight from its storage, without replaying events.
 *
 * Events are the indexer's source, but Stellar RPC keeps them for about 7 days. Storage keeps the
 * current plans and subscriptions for as long as their TTL lasts, so a stateless reader (a serverless
 * function) can always show what is true now. Events still in the RPC window add what storage does not
 * hold: transaction hashes, charge history and who cancelled.
 */

/** A plan as the contract stores it (`Plan` in lib.rs). */
export interface LedgerPlan {
  merchant: string;
  payout: string;
  token: string;
  amount: bigint;
  period: bigint;
  name: string;
  active: boolean;
}

/** A subscription as the contract stores it (`Subscription` in lib.rs). */
export interface LedgerSubscription {
  plan_id: bigint;
  subscriber: string;
  status: [string];
  started_at: bigint;
  next_charge_at: bigint;
  periods_paid: number;
  cycles: number;
  failed_attempts: number;
  last_failed_at: bigint;
}

export interface LedgerSnapshot {
  planCount: bigint;
  subscriptionCount: bigint;
  plans: Map<bigint, LedgerPlan>;
  subscriptions: Map<bigint, LedgerSubscription>;
}

const dataKey = (contractId: string, key: xdr.ScVal): string =>
  xdr.LedgerKey.contractData(
    new xdr.LedgerKeyContractData({
      contract: Address.fromString(contractId).toScAddress(),
      key,
      durability: xdr.ContractDataDurability.persistent,
    }),
  ).toXDR("base64");

/** The ledger key of the contract instance, whose storage holds the plan and subscription counters. */
export const instanceKey = (contractId: string): string => dataKey(contractId, xdr.ScVal.scvLedgerKeyContractInstance());

/** The ledger key of `DataKey::Plan(id)` or `DataKey::Subscription(id)`. */
export const entryKey = (contractId: string, kind: "Plan" | "Subscription", id: bigint): string =>
  dataKey(contractId, xdr.ScVal.scvVec([xdr.ScVal.scvSymbol(kind), xdr.ScVal.scvU64(id)]));

const contractData = (entryXdr: string) => {
  const d = xdr.LedgerEntryData.fromXdr(entryXdr, "base64");
  return d.type === "contractData" ? d.contractData : null;
};

/** Reads the counters from the instance entry (`LedgerEntryData`, base64, as getLedgerEntries returns it). */
export function decodeInstance(entryXdr: string): { planCount: bigint; subscriptionCount: bigint } {
  const data = contractData(entryXdr);
  const storage = data?.val.type === "scvContractInstance" ? (data.val.instance.storage ?? []) : [];
  const out = { planCount: 0n, subscriptionCount: 0n };
  for (const e of storage) {
    const [name] = scValToNative(e.key) as [string];
    if (name === "PlanCount") out.planCount = BigInt(scValToNative(e.val) as bigint);
    if (name === "SubscriptionCount") out.subscriptionCount = BigInt(scValToNative(e.val) as bigint);
  }
  return out;
}

/** Decodes a `Plan(id)` or `Subscription(id)` entry. Returns null for any other entry. */
export function decodeEntry(
  entryXdr: string,
): { kind: "Plan"; id: bigint; value: LedgerPlan } | { kind: "Subscription"; id: bigint; value: LedgerSubscription } | null {
  const data = contractData(entryXdr);
  if (!data) return null;
  const key = scValToNative(data.key) as unknown;
  if (!Array.isArray(key) || key.length !== 2) return null;
  const [kind, id] = key as [string, bigint];
  const value = scValToNative(data.val) as LedgerPlan & LedgerSubscription;
  if (kind === "Plan") return { kind, id: BigInt(id), value };
  if (kind === "Subscription") return { kind, id: BigInt(id), value };
  return null;
}

const STATUS: Record<string, SubscriptionStatus> = { Active: "active", PastDue: "past_due", Cancelled: "cancelled" };

/**
 * The same `BillingState` that `project` builds from events, but taken from storage. Fields storage
 * does not hold come from `events` (usually only the RPC's recent window): `createdAt`/`createdTx` are
 * null and `charges` lists only the charges still in that window.
 */
export function fromLedger(snapshot: LedgerSnapshot, events: readonly BillingEvent[]): BillingState {
  const plans = new Map<bigint, PlanView>();
  const subscriptions = new Map<bigint, SubscriptionView>();

  for (const [id, p] of snapshot.plans) {
    plans.set(id, {
      id,
      merchant: p.merchant,
      payout: p.payout,
      token: p.token,
      amount: BigInt(p.amount),
      period: BigInt(p.period),
      name: p.name,
      active: p.active,
      createdAt: null,
      createdTx: null,
    });
  }
  for (const [id, s] of snapshot.subscriptions) {
    const plan = plans.get(BigInt(s.plan_id));
    const status = STATUS[s.status[0]] ?? "active";
    const unpaid = BigInt(Math.max(0, s.cycles - s.periods_paid));
    subscriptions.set(id, {
      id,
      planId: BigInt(s.plan_id),
      subscriber: s.subscriber,
      cycles: s.cycles,
      // what this subscription may still take under its own cap (the contract enforces it, D-013)
      allowance: status === "cancelled" || !plan ? 0n : plan.amount * unpaid,
      status,
      periodsPaid: s.periods_paid,
      nextChargeAt: BigInt(s.next_charge_at),
      failedAttempts: s.failed_attempts,
      lastFailedAt: BigInt(s.last_failed_at) === 0n ? null : BigInt(s.last_failed_at),
      startedAt: new Date(Number(s.started_at) * 1000),
      cancelledBy: null,
      charges: [],
    });
  }

  const ordered = [...events].sort((a, b) => a.ledger - b.ledger || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const e of ordered) {
    if (e.type === "plan_created") {
      const p = plans.get(e.planId);
      if (p) Object.assign(p, { createdAt: e.at, createdTx: e.txHash });
    } else if (e.type === "charged") {
      subscriptions.get(e.subscriptionId)?.charges.push({ period: e.period, amount: e.amount, at: e.at, txHash: e.txHash });
    } else if (e.type === "subscription_cancelled") {
      const s = subscriptions.get(e.subscriptionId);
      if (s) s.cancelledBy = e.by;
    }
  }
  return { plans, subscriptions };
}
