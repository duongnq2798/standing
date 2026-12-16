import { scValToNative, xdr } from "@stellar/stellar-sdk";

/** One contract event as returned by Soroban RPC `getEvents` (XDR fields base64). */
export interface RawEvent {
  id: string;
  ledger: number;
  ledgerClosedAt: string;
  txHash: string;
  topic: string[];
  value: string;
}

/** Where and when an event happened on chain. */
export interface EventMeta {
  id: string;
  ledger: number;
  at: Date;
  txHash: string;
}

export type BillingEvent = EventMeta &
  (
    | {
        type: "plan_created";
        planId: bigint;
        merchant: string;
        payout: string;
        token: string;
        amount: bigint;
        period: bigint;
        name: string;
      }
    | { type: "plan_archived"; planId: bigint }
    | {
        type: "subscribed";
        subscriptionId: bigint;
        planId: bigint;
        subscriber: string;
        cycles: number;
        allowance: bigint;
      }
    | { type: "charged"; subscriptionId: bigint; amount: bigint; period: number; nextChargeAt: bigint }
    | { type: "charge_failed"; subscriptionId: bigint; attempt: number }
    | { type: "credited"; subscriptionId: bigint; period: number; nextChargeAt: bigint }
    | { type: "subscription_cancelled"; subscriptionId: bigint; by: string }
  );

export type BillingEventType = BillingEvent["type"];

const native = (b64: string): unknown => scValToNative(xdr.ScVal.fromXDR(b64, "base64"));

/**
 * Decode one event of the billing contract. Topic 0 is the event name (snake case);
 * the following topics are the `#[topic]` fields in declaration order; the value is a
 * map of the remaining fields. Returns null for any other event.
 */
export function decodeEvent(raw: RawEvent): BillingEvent | null {
  const [nameXdr, ...topicXdr] = raw.topic;
  if (!nameXdr) return null;
  const name = native(nameXdr);
  const t = topicXdr.map(native);
  const d = native(raw.value) as Record<string, unknown>;
  const meta: EventMeta = { id: raw.id, ledger: raw.ledger, at: new Date(raw.ledgerClosedAt), txHash: raw.txHash };

  switch (name) {
    case "plan_created":
      return {
        ...meta,
        type: name,
        planId: t[0] as bigint,
        merchant: t[1] as string,
        payout: d.payout as string,
        token: d.token as string,
        amount: d.amount as bigint,
        period: d.period as bigint,
        name: d.name as string,
      };
    case "plan_archived":
      return { ...meta, type: name, planId: t[0] as bigint };
    case "subscribed":
      return {
        ...meta,
        type: name,
        subscriptionId: t[0] as bigint,
        planId: t[1] as bigint,
        subscriber: t[2] as string,
        cycles: Number(d.cycles),
        allowance: d.allowance as bigint,
      };
    case "charged":
      return {
        ...meta,
        type: name,
        subscriptionId: t[0] as bigint,
        amount: d.amount as bigint,
        period: Number(d.period),
        nextChargeAt: d.next_charge_at as bigint,
      };
    case "charge_failed":
      return { ...meta, type: name, subscriptionId: t[0] as bigint, attempt: Number(d.attempt) };
    case "credited":
      return {
        ...meta,
        type: name,
        subscriptionId: t[0] as bigint,
        period: Number(d.period),
        nextChargeAt: d.next_charge_at as bigint,
      };
    case "subscription_cancelled":
      return { ...meta, type: name, subscriptionId: t[0] as bigint, by: d.by as string };
    default:
      return null;
  }
}
