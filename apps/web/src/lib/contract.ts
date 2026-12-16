import { Buffer } from "buffer";
import { Client } from "@standing/billing-client";
import { Account, Address, BASE_FEE, Contract, rpc, scValToNative, TransactionBuilder } from "@stellar/stellar-sdk";
import { config } from "./config";
import { wallet } from "./wallet";

// the Stellar SDK expects Node's Buffer in the browser
(globalThis as { Buffer?: typeof Buffer }).Buffer ??= Buffer;

/** Phases of a write, in the order they really happen. "done" only exists with a transaction hash. */
export type Phase = "idle" | "preparing" | "wallet" | "sent" | "done" | "error";

const server = new rpc.Server(config.rpcUrl);

const client = (publicKey?: string) =>
  new Client({
    contractId: config.contractId,
    networkPassphrase: config.networkPassphrase,
    rpcUrl: config.rpcUrl,
    ...(publicKey ? { publicKey, signTransaction: wallet().sign } : {}),
  });

/**
 * Expiry for the token allowance. The allowance is one number shared by all of a subscriber's subscriptions in a
 * token, so every write sets it to the furthest expiry the network accepts (about 170 days of ledgers at 5 s),
 * staying a little below the limit. A subscription that outlives it stops charging; the limits page says so.
 */
export const ALLOWANCE_LEDGERS = 3_000_000;
const allowanceUntil = async () => (await server.getLatestLedger()).sequence + ALLOWANCE_LEDGERS;

interface Receipt<T> {
  hash: string;
  result: T;
  ledger: number | null;
}

/** Simulate, ask the wallet to sign, send, and wait for the ledger. `onPhase` follows the real state. */
async function run<T>(
  build: () => Promise<import("@stellar/stellar-sdk/contract").AssembledTransaction<T>>,
  onPhase: (p: Phase) => void,
): Promise<Receipt<T>> {
  onPhase("preparing");
  const tx = await build();
  onPhase("wallet");
  await tx.sign();
  onPhase("sent");
  const sent = await tx.send();
  const hash = sent.sendTransactionResponse?.hash ?? "";
  const got = sent.getTransactionResponse;
  const ledger = got && "ledger" in got ? (got.ledger as number) : null;
  onPhase("done");
  return { hash, result: sent.result, ledger };
}

export async function subscribe(a: { subscriber: string; planId: bigint; cycles: number }, onPhase: (p: Phase) => void) {
  return run(async () => client(a.subscriber).subscribe({ subscriber: a.subscriber, plan_id: a.planId, cycles: a.cycles, live_until_ledger: await allowanceUntil() }), onPhase);
}

export const cancel = (a: { caller: string; subscriptionId: bigint }, onPhase: (p: Phase) => void) =>
  run(async () => client(a.caller).cancel({ caller: a.caller, subscription_id: a.subscriptionId, live_until_ledger: await allowanceUntil() }), onPhase);

/** Anyone may send a due charge: the caller pays the fee, the tokens go to the plan's payout. */
export const charge = (a: { caller: string; subscriptionId: bigint }, onPhase: (p: Phase) => void) =>
  run(() => client(a.caller).charge({ subscription_id: a.subscriptionId }), onPhase);

export const createPlan = (
  a: { merchant: string; payout: string; token: string; amount: bigint; period: bigint; name: string },
  onPhase: (p: Phase) => void,
) => run(() => client(a.merchant).create_plan(a), onPhase);

export const archivePlan = (a: { merchant: string; planId: bigint }, onPhase: (p: Phase) => void) =>
  run(() => client(a.merchant).archive_plan({ plan_id: a.planId }), onPhase);

/** Read a plan straight from the contract (no keeper needed). */
export async function readPlan(planId: bigint) {
  const tx = await client().plan({ plan_id: planId });
  return tx.result ?? null;
}

/** The account's balance of a token, in its smallest unit, read by simulating `balance` on the token contract. */
export async function tokenBalance(token: string, account: string): Promise<bigint | null> {
  try {
    const op = new Contract(token).call("balance", new Address(account).toScVal());
    const src = new Account("GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF", "0");
    const tx = new TransactionBuilder(src, { fee: BASE_FEE, networkPassphrase: config.networkPassphrase }).addOperation(op).setTimeout(30).build();
    const sim = await server.simulateTransaction(tx);
    if (rpc.Api.isSimulationSuccess(sim) && sim.result) return BigInt(scValToNative(sim.result.retval) as bigint);
    return null;
  } catch {
    return null;
  }
}
