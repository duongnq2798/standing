import NumberFlow from "@number-flow/react";
import { DECIMALS, formatAmount } from "../lib/format";

/** An amount that changes on the visitor's input animates its digits; under reduced motion it simply changes. */
export function Amount({ units, symbol, className = "" }: { units: bigint; symbol: string; className?: string }) {
  const exact = formatAmount(units);
  const n = Number(units) / 10 ** DECIMALS;
  const safe = Number.isFinite(n) && Math.abs(n) < 1e12 && formatAmount(BigInt(Math.round(n * 10 ** DECIMALS))) === exact;
  return (
    <span className={`tnum whitespace-nowrap ${className}`}>
      {safe ? (
        <NumberFlow value={n} format={{ minimumFractionDigits: 2, maximumFractionDigits: 7 }} locales="en-US" respectMotionPreference />
      ) : (
        exact
      )}
      <span className="ml-[0.3ch] text-[0.72em] font-normal text-muted">{symbol}</span>
    </span>
  );
}
