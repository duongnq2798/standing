import { Buffer } from "buffer";
import { Address } from "@stellar/stellar-sdk";
import {
  AssembledTransaction,
  Client as ContractClient,
  ClientOptions as ContractClientOptions,
  MethodOptions,
  Result,
  Spec as ContractSpec,
} from "@stellar/stellar-sdk/contract";
import type {
  u32,
  i32,
  u64,
  i64,
  u128,
  i128,
  u256,
  i256,
  Option,
  Timepoint,
  Duration,
} from "@stellar/stellar-sdk/contract";
export * from "@stellar/stellar-sdk";
export * as contract from "@stellar/stellar-sdk/contract";
export * as rpc from "@stellar/stellar-sdk/rpc";

if (typeof window !== "undefined") {
  //@ts-ignore Buffer exists
  window.Buffer = window.Buffer || Buffer;
}





export interface Plan {
  /**
 * Archived plans accept no new subscriptions; existing ones continue.
 */
active: boolean;
  /**
 * Price per period, in the token's base units.
 */
amount: i128;
  /**
 * Account that manages the plan and may cancel or credit subscriptions.
 */
merchant: string;
  name: string;
  /**
 * Where charges are paid to (an account or a contract).
 */
payout: string;
  /**
 * Billing period in seconds.
 */
period: u64;
  /**
 * SEP-41 token charged, normally a Stellar Asset Contract like USDC.
 */
token: string;
}

export const Errors = {
  1: {message:"PlanNotFound"},
  2: {message:"PlanInactive"},
  3: {message:"SubscriptionNotFound"},
  /**
   * The subscription was cancelled.
   */
  4: {message:"SubscriptionCancelled"},
  /**
   * The next period has not started yet.
   */
  5: {message:"NotDue"},
  /**
   * A failed charge is waiting for its retry window.
   */
  6: {message:"RetryTooSoon"},
  /**
   * Amounts must be strictly positive.
   */
  7: {message:"InvalidAmount"},
  /**
   * The period is outside `MIN_PERIOD..=MAX_PERIOD`.
   */
  8: {message:"InvalidPeriod"},
  /**
   * `cycles` is outside `1..=MAX_CYCLES`.
   */
  9: {message:"InvalidCycles"},
  /**
   * The plan name is longer than `MAX_NAME_LEN`.
   */
  10: {message:"NameTooLong"},
  /**
   * The caller is neither the subscriber nor the plan's merchant.
   */
  11: {message:"NotAllowed"},
  /**
   * `amount × cycles` does not fit in an i128.
   */
  12: {message:"Overflow"},
  /**
   * Every period the subscriber allowed has been paid.
   */
  13: {message:"SubscriptionComplete"}
}

export type Status = {tag: "Active", values: void} | {tag: "PastDue", values: void} | {tag: "Cancelled", values: void};






export interface Subscription {
  /**
 * Cycles the subscriber pre-authorized.
 */
cycles: u32;
  /**
 * Consecutive failed charge attempts.
 */
failed_attempts: u32;
  /**
 * Ledger timestamp (s) of the last failed attempt, 0 if none.
 */
last_failed_at: u64;
  /**
 * Ledger timestamp (s) from which the next period may be charged.
 */
next_charge_at: u64;
  /**
 * Periods paid so far, by pull or manual credit.
 */
periods_paid: u32;
  plan_id: u64;
  /**
 * Ledger timestamp (s) when the subscription started.
 */
started_at: u64;
  status: Status;
  subscriber: string;
}




export interface Client {
  /**
   * Construct and simulate a plan transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  plan: ({plan_id}: {plan_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Plan>>>

  /**
   * Construct and simulate a cancel transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Cancels a subscription. Callable by the subscriber or the merchant.
   * 
   * When the subscriber cancels, the shared allowance drops in the same
   * call by what this subscription could still take
   * (`amount × (cycles − periods_paid)`), and to zero when nothing else
   * remains. `live_until_ledger` is the expiry for an allowance that stays
   * above zero (other live subscriptions); it is ignored otherwise and when
   * the merchant cancels, since only the subscriber can change their
   * allowance.
   */
  cancel: ({caller, subscription_id, live_until_ledger}: {caller: string, subscription_id: u64, live_until_ledger: u32}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a charge transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Pulls one period's payment if it is due. Anyone may call this (a
   * keeper, the merchant, the subscriber). Returns `true` on success and
   * `false` when the pull failed and the subscription is now past due.
   */
  charge: ({subscription_id}: {subscription_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<boolean>>

  /**
   * Construct and simulate a is_due transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * True when [`Billing::charge`] would attempt a pull right now.
   */
  is_due: ({subscription_id}: {subscription_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<boolean>>

  /**
   * Construct and simulate a subscribe transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Subscribes `subscriber` to `plan_id`, pre-authorizing `cycles`
   * periods and paying the first period.
   * 
   * A token allowance is a single number per (subscriber, spender), shared
   * by all of the subscriber's subscriptions in that token. Subscribing
   * therefore adds `amount × cycles` to the current allowance instead of
   * replacing it, so an earlier subscription keeps what it may still take.
   * 
   * `live_until_ledger` is when the allowance expires. The caller chooses
   * it (usually the network maximum at signing time) because the
   * subscriber's signature covers every argument of the nested `approve`
   * call: a value derived from the current ledger inside the contract
   * would differ between simulation and execution and break the signature.
   */
  subscribe: ({subscriber, plan_id, cycles, live_until_ledger}: {subscriber: string, plan_id: u64, cycles: u32, live_until_ledger: u32}, options?: MethodOptions) => Promise<AssembledTransaction<u64>>

  /**
   * Construct and simulate a plan_count transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  plan_count: (options?: MethodOptions) => Promise<AssembledTransaction<u64>>

  /**
   * Construct and simulate a create_plan transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Publishes a plan. Its price and period can never change.
   */
  create_plan: ({merchant, payout, token, amount, period, name}: {merchant: string, payout: string, token: string, amount: i128, period: u64, name: string}, options?: MethodOptions) => Promise<AssembledTransaction<u64>>

  /**
   * Construct and simulate a archive_plan transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Stops new subscriptions to a plan. Existing subscriptions continue.
   */
  archive_plan: ({plan_id}: {plan_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a subscription transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  subscription: ({subscription_id}: {subscription_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<Option<Subscription>>>

  /**
   * Construct and simulate a credit_period transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   * Records a period paid outside the allowance (for example to the
   * merchant's muxed address). Only pushes `next_charge_at` forward.
   */
  credit_period: ({subscription_id}: {subscription_id: u64}, options?: MethodOptions) => Promise<AssembledTransaction<null>>

  /**
   * Construct and simulate a subscription_count transaction. Returns an `AssembledTransaction` object which will have a `result` field containing the result of the simulation. If this transaction changes contract state, you will need to call `signAndSend()` on the returned object.
   */
  subscription_count: (options?: MethodOptions) => Promise<AssembledTransaction<u64>>

}
export class Client extends ContractClient {
  static async deploy<T = Client>(
    /** Options for initializing a Client as well as for calling a method, with extras specific to deploying. */
    options: MethodOptions &
      Omit<ContractClientOptions, "contractId"> & {
        /** The hash of the Wasm blob, which must already be installed on-chain. */
        wasmHash: Buffer | string;
        /** Salt used to generate the contract's ID. Passed through to {@link Operation.createCustomContract}. Default: random. */
        salt?: Buffer | Uint8Array;
        /** The format used to decode `wasmHash`, if it's provided as a string. */
        format?: "hex" | "base64";
      }
  ): Promise<AssembledTransaction<T>> {
    return ContractClient.deploy(null, options)
  }
  constructor(public readonly options: ContractClientOptions) {
    super(
      new ContractSpec([ "AAAAAQAAAAAAAAAAAAAABFBsYW4AAAAHAAAAQ0FyY2hpdmVkIHBsYW5zIGFjY2VwdCBubyBuZXcgc3Vic2NyaXB0aW9uczsgZXhpc3Rpbmcgb25lcyBjb250aW51ZS4AAAAABmFjdGl2ZQAAAAAAAQAAACxQcmljZSBwZXIgcGVyaW9kLCBpbiB0aGUgdG9rZW4ncyBiYXNlIHVuaXRzLgAAAAZhbW91bnQAAAAAAAsAAABFQWNjb3VudCB0aGF0IG1hbmFnZXMgdGhlIHBsYW4gYW5kIG1heSBjYW5jZWwgb3IgY3JlZGl0IHN1YnNjcmlwdGlvbnMuAAAAAAAACG1lcmNoYW50AAAAEwAAAAAAAAAEbmFtZQAAABAAAAA1V2hlcmUgY2hhcmdlcyBhcmUgcGFpZCB0byAoYW4gYWNjb3VudCBvciBhIGNvbnRyYWN0KS4AAAAAAAAGcGF5b3V0AAAAAAATAAAAGkJpbGxpbmcgcGVyaW9kIGluIHNlY29uZHMuAAAAAAAGcGVyaW9kAAAAAAAGAAAAQlNFUC00MSB0b2tlbiBjaGFyZ2VkLCBub3JtYWxseSBhIFN0ZWxsYXIgQXNzZXQgQ29udHJhY3QgbGlrZSBVU0RDLgAAAAAABXRva2VuAAAAAAAAEw==",
        "AAAABAAAAAAAAAAAAAAABUVycm9yAAAAAAAADQAAAAAAAAAMUGxhbk5vdEZvdW5kAAAAAQAAAAAAAAAMUGxhbkluYWN0aXZlAAAAAgAAAAAAAAAUU3Vic2NyaXB0aW9uTm90Rm91bmQAAAADAAAAH1RoZSBzdWJzY3JpcHRpb24gd2FzIGNhbmNlbGxlZC4AAAAAFVN1YnNjcmlwdGlvbkNhbmNlbGxlZAAAAAAAAAQAAAAkVGhlIG5leHQgcGVyaW9kIGhhcyBub3Qgc3RhcnRlZCB5ZXQuAAAABk5vdER1ZQAAAAAABQAAADBBIGZhaWxlZCBjaGFyZ2UgaXMgd2FpdGluZyBmb3IgaXRzIHJldHJ5IHdpbmRvdy4AAAAMUmV0cnlUb29Tb29uAAAABgAAACJBbW91bnRzIG11c3QgYmUgc3RyaWN0bHkgcG9zaXRpdmUuAAAAAAANSW52YWxpZEFtb3VudAAAAAAAAAcAAAAwVGhlIHBlcmlvZCBpcyBvdXRzaWRlIGBNSU5fUEVSSU9ELi49TUFYX1BFUklPRGAuAAAADUludmFsaWRQZXJpb2QAAAAAAAAIAAAAJWBjeWNsZXNgIGlzIG91dHNpZGUgYDEuLj1NQVhfQ1lDTEVTYC4AAAAAAAANSW52YWxpZEN5Y2xlcwAAAAAAAAkAAAAsVGhlIHBsYW4gbmFtZSBpcyBsb25nZXIgdGhhbiBgTUFYX05BTUVfTEVOYC4AAAALTmFtZVRvb0xvbmcAAAAACgAAAD1UaGUgY2FsbGVyIGlzIG5laXRoZXIgdGhlIHN1YnNjcmliZXIgbm9yIHRoZSBwbGFuJ3MgbWVyY2hhbnQuAAAAAAAACk5vdEFsbG93ZWQAAAAAAAsAAAArYGFtb3VudCDDlyBjeWNsZXNgIGRvZXMgbm90IGZpdCBpbiBhbiBpMTI4LgAAAAAIT3ZlcmZsb3cAAAAMAAAAMkV2ZXJ5IHBlcmlvZCB0aGUgc3Vic2NyaWJlciBhbGxvd2VkIGhhcyBiZWVuIHBhaWQuAAAAAAAUU3Vic2NyaXB0aW9uQ29tcGxldGUAAAAN",
        "AAAAAgAAAAAAAAAAAAAABlN0YXR1cwAAAAAAAwAAAAAAAAA1UGFpZCB1cDsgdGhlIG5leHQgY2hhcmdlIGhhcHBlbnMgYXQgYG5leHRfY2hhcmdlX2F0YC4AAAAAAAAGQWN0aXZlAAAAAAAAAAAAMVRoZSBsYXN0IGNoYXJnZSBhdHRlbXB0IGZhaWxlZDsgcmV0cmllcyBjb250aW51ZS4AAAAAAAAHUGFzdER1ZQAAAAAAAAAAAAAAAAlDYW5jZWxsZWQAAAA=",
        "AAAABQAAAAAAAAAAAAAAB0NoYXJnZWQAAAAAAQAAAAdjaGFyZ2VkAAAAAAQAAAAAAAAAD3N1YnNjcmlwdGlvbl9pZAAAAAAGAAAAAQAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAADExLWJhc2VkIGluZGV4IG9mIHRoZSBwZXJpb2QgdGhpcyBjaGFyZ2UgcGFpZCBmb3IuAAAAAAAABnBlcmlvZAAAAAAABAAAAAAAAAAAAAAADm5leHRfY2hhcmdlX2F0AAAAAAAGAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAACENyZWRpdGVkAAAAAQAAAAhjcmVkaXRlZAAAAAMAAAAAAAAAD3N1YnNjcmlwdGlvbl9pZAAAAAAGAAAAAQAAAAAAAAAGcGVyaW9kAAAAAAAEAAAAAAAAAAAAAAAObmV4dF9jaGFyZ2VfYXQAAAAAAAYAAAAAAAAAAg==",
        "AAAABQAAAAAAAAAAAAAAClN1YnNjcmliZWQAAAAAAAEAAAAKc3Vic2NyaWJlZAAAAAAABQAAAAAAAAAPc3Vic2NyaXB0aW9uX2lkAAAAAAYAAAABAAAAAAAAAAdwbGFuX2lkAAAAAAYAAAABAAAAAAAAAApzdWJzY3JpYmVyAAAAAAATAAAAAQAAAAAAAAAGY3ljbGVzAAAAAAAEAAAAAAAAAAAAAAAJYWxsb3dhbmNlAAAAAAAACwAAAAAAAAAC",
        "AAAABQAAAAAAAAAAAAAAC1BsYW5DcmVhdGVkAAAAAAEAAAAMcGxhbl9jcmVhdGVkAAAABwAAAAAAAAAHcGxhbl9pZAAAAAAGAAAAAQAAAAAAAAAIbWVyY2hhbnQAAAATAAAAAQAAAAAAAAAGcGF5b3V0AAAAAAATAAAAAAAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAAAAAAAAAAAGYW1vdW50AAAAAAALAAAAAAAAAAAAAAAGcGVyaW9kAAAAAAAGAAAAAAAAAAAAAAAEbmFtZQAAABAAAAAAAAAAAg==",
        "AAAAAQAAAAAAAAAAAAAADFN1YnNjcmlwdGlvbgAAAAkAAAAlQ3ljbGVzIHRoZSBzdWJzY3JpYmVyIHByZS1hdXRob3JpemVkLgAAAAAAAAZjeWNsZXMAAAAAAAQAAAAjQ29uc2VjdXRpdmUgZmFpbGVkIGNoYXJnZSBhdHRlbXB0cy4AAAAAD2ZhaWxlZF9hdHRlbXB0cwAAAAAEAAAAO0xlZGdlciB0aW1lc3RhbXAgKHMpIG9mIHRoZSBsYXN0IGZhaWxlZCBhdHRlbXB0LCAwIGlmIG5vbmUuAAAAAA5sYXN0X2ZhaWxlZF9hdAAAAAAABgAAAD9MZWRnZXIgdGltZXN0YW1wIChzKSBmcm9tIHdoaWNoIHRoZSBuZXh0IHBlcmlvZCBtYXkgYmUgY2hhcmdlZC4AAAAADm5leHRfY2hhcmdlX2F0AAAAAAAGAAAALlBlcmlvZHMgcGFpZCBzbyBmYXIsIGJ5IHB1bGwgb3IgbWFudWFsIGNyZWRpdC4AAAAAAAxwZXJpb2RzX3BhaWQAAAAEAAAAAAAAAAdwbGFuX2lkAAAAAAYAAAAzTGVkZ2VyIHRpbWVzdGFtcCAocykgd2hlbiB0aGUgc3Vic2NyaXB0aW9uIHN0YXJ0ZWQuAAAAAApzdGFydGVkX2F0AAAAAAAGAAAAAAAAAAZzdGF0dXMAAAAAB9AAAAAGU3RhdHVzAAAAAAAAAAAACnN1YnNjcmliZXIAAAAAABM=",
        "AAAABQAAAAAAAAAAAAAADENoYXJnZUZhaWxlZAAAAAEAAAANY2hhcmdlX2ZhaWxlZAAAAAAAAAIAAAAAAAAAD3N1YnNjcmlwdGlvbl9pZAAAAAAGAAAAAQAAAAAAAAAHYXR0ZW1wdAAAAAAEAAAAAAAAAAI=",
        "AAAABQAAAAAAAAAAAAAADFBsYW5BcmNoaXZlZAAAAAEAAAANcGxhbl9hcmNoaXZlZAAAAAAAAAEAAAAAAAAAB3BsYW5faWQAAAAABgAAAAEAAAAC",
        "AAAABQAAAAAAAAAAAAAAFVN1YnNjcmlwdGlvbkNhbmNlbGxlZAAAAAAAAAEAAAAWc3Vic2NyaXB0aW9uX2NhbmNlbGxlZAAAAAAAAgAAAAAAAAAPc3Vic2NyaXB0aW9uX2lkAAAAAAYAAAABAAAAAAAAAAJieQAAAAAAEwAAAAAAAAAC",
        "AAAAAAAAAAAAAAAEcGxhbgAAAAEAAAAAAAAAB3BsYW5faWQAAAAABgAAAAEAAAPoAAAH0AAAAARQbGFu",
        "AAAAAAAAAdpDYW5jZWxzIGEgc3Vic2NyaXB0aW9uLiBDYWxsYWJsZSBieSB0aGUgc3Vic2NyaWJlciBvciB0aGUgbWVyY2hhbnQuCgpXaGVuIHRoZSBzdWJzY3JpYmVyIGNhbmNlbHMsIHRoZSBzaGFyZWQgYWxsb3dhbmNlIGRyb3BzIGluIHRoZSBzYW1lCmNhbGwgYnkgd2hhdCB0aGlzIHN1YnNjcmlwdGlvbiBjb3VsZCBzdGlsbCB0YWtlCihgYW1vdW50IMOXIChjeWNsZXMg4oiSIHBlcmlvZHNfcGFpZClgKSwgYW5kIHRvIHplcm8gd2hlbiBub3RoaW5nIGVsc2UKcmVtYWlucy4gYGxpdmVfdW50aWxfbGVkZ2VyYCBpcyB0aGUgZXhwaXJ5IGZvciBhbiBhbGxvd2FuY2UgdGhhdCBzdGF5cwphYm92ZSB6ZXJvIChvdGhlciBsaXZlIHN1YnNjcmlwdGlvbnMpOyBpdCBpcyBpZ25vcmVkIG90aGVyd2lzZSBhbmQgd2hlbgp0aGUgbWVyY2hhbnQgY2FuY2Vscywgc2luY2Ugb25seSB0aGUgc3Vic2NyaWJlciBjYW4gY2hhbmdlIHRoZWlyCmFsbG93YW5jZS4AAAAAAAZjYW5jZWwAAAAAAAMAAAAAAAAABmNhbGxlcgAAAAAAEwAAAAAAAAAPc3Vic2NyaXB0aW9uX2lkAAAAAAYAAAAAAAAAEWxpdmVfdW50aWxfbGVkZ2VyAAAAAAAABAAAAAA=",
        "AAAAAAAAAMhQdWxscyBvbmUgcGVyaW9kJ3MgcGF5bWVudCBpZiBpdCBpcyBkdWUuIEFueW9uZSBtYXkgY2FsbCB0aGlzIChhCmtlZXBlciwgdGhlIG1lcmNoYW50LCB0aGUgc3Vic2NyaWJlcikuIFJldHVybnMgYHRydWVgIG9uIHN1Y2Nlc3MgYW5kCmBmYWxzZWAgd2hlbiB0aGUgcHVsbCBmYWlsZWQgYW5kIHRoZSBzdWJzY3JpcHRpb24gaXMgbm93IHBhc3QgZHVlLgAAAAZjaGFyZ2UAAAAAAAEAAAAAAAAAD3N1YnNjcmlwdGlvbl9pZAAAAAAGAAAAAQAAAAE=",
        "AAAAAAAAAD1UcnVlIHdoZW4gW2BCaWxsaW5nOjpjaGFyZ2VgXSB3b3VsZCBhdHRlbXB0IGEgcHVsbCByaWdodCBub3cuAAAAAAAABmlzX2R1ZQAAAAAAAQAAAAAAAAAPc3Vic2NyaXB0aW9uX2lkAAAAAAYAAAABAAAAAQ==",
        "AAAAAAAAAs5TdWJzY3JpYmVzIGBzdWJzY3JpYmVyYCB0byBgcGxhbl9pZGAsIHByZS1hdXRob3JpemluZyBgY3ljbGVzYApwZXJpb2RzIGFuZCBwYXlpbmcgdGhlIGZpcnN0IHBlcmlvZC4KCkEgdG9rZW4gYWxsb3dhbmNlIGlzIGEgc2luZ2xlIG51bWJlciBwZXIgKHN1YnNjcmliZXIsIHNwZW5kZXIpLCBzaGFyZWQKYnkgYWxsIG9mIHRoZSBzdWJzY3JpYmVyJ3Mgc3Vic2NyaXB0aW9ucyBpbiB0aGF0IHRva2VuLiBTdWJzY3JpYmluZwp0aGVyZWZvcmUgYWRkcyBgYW1vdW50IMOXIGN5Y2xlc2AgdG8gdGhlIGN1cnJlbnQgYWxsb3dhbmNlIGluc3RlYWQgb2YKcmVwbGFjaW5nIGl0LCBzbyBhbiBlYXJsaWVyIHN1YnNjcmlwdGlvbiBrZWVwcyB3aGF0IGl0IG1heSBzdGlsbCB0YWtlLgoKYGxpdmVfdW50aWxfbGVkZ2VyYCBpcyB3aGVuIHRoZSBhbGxvd2FuY2UgZXhwaXJlcy4gVGhlIGNhbGxlciBjaG9vc2VzCml0ICh1c3VhbGx5IHRoZSBuZXR3b3JrIG1heGltdW0gYXQgc2lnbmluZyB0aW1lKSBiZWNhdXNlIHRoZQpzdWJzY3JpYmVyJ3Mgc2lnbmF0dXJlIGNvdmVycyBldmVyeSBhcmd1bWVudCBvZiB0aGUgbmVzdGVkIGBhcHByb3ZlYApjYWxsOiBhIHZhbHVlIGRlcml2ZWQgZnJvbSB0aGUgY3VycmVudCBsZWRnZXIgaW5zaWRlIHRoZSBjb250cmFjdAp3b3VsZCBkaWZmZXIgYmV0d2VlbiBzaW11bGF0aW9uIGFuZCBleGVjdXRpb24gYW5kIGJyZWFrIHRoZSBzaWduYXR1cmUuAAAAAAAJc3Vic2NyaWJlAAAAAAAABAAAAAAAAAAKc3Vic2NyaWJlcgAAAAAAEwAAAAAAAAAHcGxhbl9pZAAAAAAGAAAAAAAAAAZjeWNsZXMAAAAAAAQAAAAAAAAAEWxpdmVfdW50aWxfbGVkZ2VyAAAAAAAABAAAAAEAAAAG",
        "AAAAAAAAAAAAAAAKcGxhbl9jb3VudAAAAAAAAAAAAAEAAAAG",
        "AAAAAAAAADhQdWJsaXNoZXMgYSBwbGFuLiBJdHMgcHJpY2UgYW5kIHBlcmlvZCBjYW4gbmV2ZXIgY2hhbmdlLgAAAAtjcmVhdGVfcGxhbgAAAAAGAAAAAAAAAAhtZXJjaGFudAAAABMAAAAAAAAABnBheW91dAAAAAAAEwAAAAAAAAAFdG9rZW4AAAAAAAATAAAAAAAAAAZhbW91bnQAAAAAAAsAAAAAAAAABnBlcmlvZAAAAAAABgAAAAAAAAAEbmFtZQAAABAAAAABAAAABg==",
        "AAAAAAAAAENTdG9wcyBuZXcgc3Vic2NyaXB0aW9ucyB0byBhIHBsYW4uIEV4aXN0aW5nIHN1YnNjcmlwdGlvbnMgY29udGludWUuAAAAAAxhcmNoaXZlX3BsYW4AAAABAAAAAAAAAAdwbGFuX2lkAAAAAAYAAAAA",
        "AAAAAAAAAAAAAAAMc3Vic2NyaXB0aW9uAAAAAQAAAAAAAAAPc3Vic2NyaXB0aW9uX2lkAAAAAAYAAAABAAAD6AAAB9AAAAAMU3Vic2NyaXB0aW9u",
        "AAAAAAAAAIBSZWNvcmRzIGEgcGVyaW9kIHBhaWQgb3V0c2lkZSB0aGUgYWxsb3dhbmNlIChmb3IgZXhhbXBsZSB0byB0aGUKbWVyY2hhbnQncyBtdXhlZCBhZGRyZXNzKS4gT25seSBwdXNoZXMgYG5leHRfY2hhcmdlX2F0YCBmb3J3YXJkLgAAAA1jcmVkaXRfcGVyaW9kAAAAAAAAAQAAAAAAAAAPc3Vic2NyaXB0aW9uX2lkAAAAAAYAAAAA",
        "AAAAAAAAAAAAAAASc3Vic2NyaXB0aW9uX2NvdW50AAAAAAAAAAAAAQAAAAY=" ]),
      options
    )
  }
  public readonly fromJSON = {
    plan: this.txFromJSON<Option<Plan>>,
        cancel: this.txFromJSON<null>,
        charge: this.txFromJSON<boolean>,
        is_due: this.txFromJSON<boolean>,
        subscribe: this.txFromJSON<u64>,
        plan_count: this.txFromJSON<u64>,
        create_plan: this.txFromJSON<u64>,
        archive_plan: this.txFromJSON<null>,
        subscription: this.txFromJSON<Option<Subscription>>,
        credit_period: this.txFromJSON<null>,
        subscription_count: this.txFromJSON<u64>
  }
}