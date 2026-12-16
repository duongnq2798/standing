/** Pure formatting and error helpers. No network, no React: unit-tested in test/format.test.ts. */

/** Stellar asset contracts store 7 decimals. */
export const DECIMALS = 7;

/** An amount in the token's smallest unit as text: at least 2 decimals, trailing zeros trimmed, grouped thousands. */
export function formatAmount(units: bigint | string, decimals = DECIMALS): string {
  const v = typeof units === "string" ? BigInt(units) : units;
  const neg = v < 0n;
  const abs = neg ? -v : v;
  const base = 10n ** BigInt(decimals);
  const whole = (abs / base).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  let frac = (abs % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  if (frac.length < 2) frac = frac.padEnd(2, "0");
  return `${neg ? "-" : ""}${whole}.${frac}`;
}

const UNITS: Array<[bigint, string]> = [
  [604_800n, "week"],
  [86_400n, "day"],
  [3_600n, "hour"],
  [60n, "minute"],
];

/** "every minute", "every 30 days", "every 90 seconds". */
export function periodPhrase(seconds: bigint | string): string {
  const s = typeof seconds === "string" ? BigInt(seconds) : seconds;
  if (s === 2_592_000n) return "every 30 days";
  for (const [size, name] of UNITS) {
    if (s % size === 0n) {
      const n = s / size;
      return n === 1n ? `every ${name}` : `every ${n} ${name}s`;
    }
  }
  return `every ${s} seconds`;
}

/** The most a subscription can ever take: the price times the authorised periods. */
export const cap = (amount: bigint, cycles: number): bigint => amount * BigInt(cycles);

/** An address or hash in groups of 4, so two values compare row by row. Never shortened. */
export function groupId(id: string): string[] {
  return id.match(/.{1,4}/g) ?? [];
}

const KNOWN_TOKENS: Record<string, string> = {
  // the native XLM asset contract on testnet (`stellar contract id asset --asset native --network testnet`)
  CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC: "XLM",
  // USDC on testnet, issued by Circle (GBBD47IF…LFLA5); `stellar contract id asset --asset USDC:<issuer> --network testnet`
  CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA: "USDC",
};

/** The token's symbol when we know it; otherwise a neutral word, never a guessed symbol. */
export const tokenLabel = (contractId: string): string => KNOWN_TOKENS[contractId] ?? "tokens";

const ERRORS: Record<number, { name: string; title: string; hint: string }> = {
  1: { name: "PlanNotFound", title: "This plan does not exist", hint: "Check the plan number in the link you were sent." },
  2: { name: "PlanInactive", title: "This plan is archived", hint: "The merchant stopped new subscriptions. Existing ones keep running." },
  3: { name: "SubscriptionNotFound", title: "This subscription does not exist", hint: "Reload the list; the indexer may be behind the chain." },
  4: { name: "SubscriptionCancelled", title: "This subscription is cancelled", hint: "Nothing more can be charged. Subscribe again to restart." },
  5: { name: "NotDue", title: "The next period has not started", hint: "A charge goes through only once the period begins." },
  6: { name: "RetryTooSoon", title: "A retry is not allowed yet", hint: "After a failed charge the contract waits before the next try." },
  7: { name: "InvalidAmount", title: "The price must be above zero", hint: "Enter a price in the token's units, for example 5.00." },
  8: { name: "InvalidPeriod", title: "The billing period is too short", hint: "The shortest period is 60 seconds." },
  9: { name: "InvalidCycles", title: "The number of periods is out of range", hint: "Choose between 1 and 120 periods." },
  10: { name: "NameTooLong", title: "The plan name is too long", hint: "Keep the name to 64 characters." },
  11: { name: "NotAllowed", title: "This account cannot do that", hint: "Only the subscriber or the plan's merchant can cancel; only the merchant can archive." },
  12: { name: "Overflow", title: "The amounts are too large", hint: "Lower the price or the number of periods." },
  13: { name: "SubscriptionComplete", title: "Every period this subscription allowed has been paid", hint: "Nothing more can be charged. The customer can subscribe again to continue." },
};

/** The contract error number inside a simulation or submit error, or null. */
export function contractErrorCode(err: unknown): number | null {
  const text = err instanceof Error ? err.message : String(err);
  const m = /Error\(Contract, #(\d+)\)/.exec(text);
  return m ? Number(m[1]) : null;
}

export interface Explained {
  /** "#5 NotDue", or null when the failure did not come from the contract. */
  code: string | null;
  title: string;
  hint: string;
}

/** What happened and what to do, for any failure of a contract call. */
export function explainError(err: unknown): Explained {
  const n = contractErrorCode(err);
  const known = n === null ? undefined : ERRORS[n];
  if (n !== null && known) return { code: `#${n} ${known.name}`, title: known.title, hint: known.hint };
  if (n !== null) return { code: `#${n}`, title: "The contract refused the call", hint: "Nothing was sent. Check the values and try again." };
  const text = (err instanceof Error ? err.message : String(err)).toLowerCase();
  if (/declin|reject|denied|cancel/.test(text)) {
    return { code: null, title: "The transaction was not signed", hint: "Nothing was sent. Sign in your wallet to continue." };
  }
  if (/balance|underfunded|insufficient/.test(text)) {
    return { code: null, title: "The account cannot pay the network fee", hint: "Fund the account with testnet XLM from Friendbot, then try again." };
  }
  return { code: null, title: "The call did not go through", hint: "Nothing was confirmed. Check your connection and try again." };
}

/** A typed price ("5", "0.5", "1,250.25") in the token's smallest unit; null unless it is a positive amount. */
export function parseAmount(text: string, decimals = DECIMALS): bigint | null {
  const t = text.trim().replace(/,/g, "");
  const m = /^(\d+)(?:\.(\d+))?$/.exec(t);
  if (!m) return null;
  const frac = m[2] ?? "";
  if (frac.length > decimals) return null;
  const v = BigInt(m[1]!) * 10n ** BigInt(decimals) + BigInt(frac.padEnd(decimals, "0") || "0");
  return v > 0n ? v : null;
}

/** "in 42 s", "in 5 min", "in 2 h", "in 3 days", or "now" once the moment has passed. */
export function untilPhrase(at: bigint | string, now: number): string {
  const left = Number(typeof at === "string" ? BigInt(at) : at) - now;
  if (left <= 0) return "now";
  if (left < 60) return `in ${left} s`;
  if (left < 3600) return `in ${Math.floor(left / 60)} min`;
  if (left < 86_400) return `in ${Math.floor(left / 3600)} h`;
  const d = Math.floor(left / 86_400);
  return `in ${d} ${d === 1 ? "day" : "days"}`;
}
