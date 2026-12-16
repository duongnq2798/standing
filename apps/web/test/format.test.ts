import { describe, expect, it } from "vitest";
import { cap, contractErrorCode, explainError, formatAmount, groupId, periodPhrase, tokenLabel } from "../src/lib/format";

describe("formatAmount", () => {
  it("shows at least two decimals and trims the rest", () => {
    expect(formatAmount(10_000_000n)).toBe("1.00");
    expect(formatAmount(12_345_678n)).toBe("1.2345678");
    expect(formatAmount(5_000_000n)).toBe("0.50");
    expect(formatAmount(0n)).toBe("0.00");
  });
  it("groups thousands and keeps huge amounts exact", () => {
    expect(formatAmount(12_345_670_000_000n)).toBe("1,234,567.00");
    expect(formatAmount(170141183460469231731687303715884105727n)).toBe("17,014,118,346,046,923,173,168,730,371,588.4105727");
  });
  it("accepts the keeper's string amounts", () => {
    expect(formatAmount("30000000")).toBe("3.00");
  });
});

describe("periodPhrase", () => {
  it("names the common periods", () => {
    expect(periodPhrase(60n)).toBe("every minute");
    expect(periodPhrase(3600n)).toBe("every hour");
    expect(periodPhrase(86_400n)).toBe("every day");
    expect(periodPhrase(604_800n)).toBe("every week");
    expect(periodPhrase(2_592_000n)).toBe("every 30 days");
  });
  it("falls back to the largest whole unit", () => {
    expect(periodPhrase(300n)).toBe("every 5 minutes");
    expect(periodPhrase(90n)).toBe("every 90 seconds");
    expect(periodPhrase(7_200n)).toBe("every 2 hours");
  });
});

describe("cap", () => {
  it("is the price times the authorised periods", () => {
    expect(cap(10_000_000n, 12)).toBe(120_000_000n);
  });
});

describe("groupId", () => {
  it("splits an address into groups of four without dropping a character", () => {
    const a = "GDGCO27AWWEWUZUNXVNL5NJRKBADB7CCRQJXI7VURVRZ3ODQE45UXQXR";
    const g = groupId(a);
    expect(g[0]).toBe("GDGC");
    expect(g.join("")).toBe(a);
    expect(g.every((x) => x.length <= 4)).toBe(true);
  });
});

describe("tokenLabel", () => {
  it("names the testnet XLM contract", () => {
    expect(tokenLabel("CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC")).toBe("XLM");
  });
  it("names Circle's testnet USDC contract", () => {
    expect(tokenLabel("CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA")).toBe("USDC");
  });
  it("never invents a symbol for an unknown token", () => {
    expect(tokenLabel("CAAAA")).toBe("tokens");
  });
});

describe("contract errors", () => {
  it("reads the code from a simulation error", () => {
    expect(contractErrorCode(new Error("HostError: Error(Contract, #5)\n..."))).toBe(5);
    expect(contractErrorCode("Error(Contract, #12)")).toBe(12);
    expect(contractErrorCode(new Error("User declined access"))).toBeNull();
  });
  it("explains each code with what happened and what to do", () => {
    const e = explainError(new Error("Error(Contract, #2)"));
    expect(e.code).toBe("#2 PlanInactive");
    expect(e.title).toMatch(/archived/i);
    expect(e.hint.length).toBeGreaterThan(10);
  });
  it("explains a charge after the last allowed period", () => {
    const e = explainError(new Error("Error(Contract, #13)"));
    expect(e.code).toBe("#13 SubscriptionComplete");
    expect(e.title).toMatch(/every period/i);
  });
  it("explains a declined signature without a contract code", () => {
    const e = explainError(new Error("User declined access"));
    expect(e.code).toBeNull();
    expect(e.title).toMatch(/not signed/i);
  });
});

import { parseAmount, untilPhrase } from "../src/lib/format";

describe("parseAmount", () => {
  it("turns a typed price into the token's smallest unit", () => {
    expect(parseAmount("5")).toBe(50_000_000n);
    expect(parseAmount("0.5")).toBe(5_000_000n);
    expect(parseAmount(" 1,250.25 ")).toBe(12_502_500_000n);
    expect(parseAmount("0.0000001")).toBe(1n);
  });
  it("refuses what is not a positive amount with at most 7 decimals", () => {
    for (const bad of ["", "0", "-1", "abc", "1.00000001", "1.2.3"]) expect(parseAmount(bad)).toBeNull();
  });
});

describe("untilPhrase", () => {
  it("says how long until a moment, in the largest unit", () => {
    expect(untilPhrase(100n, 58)).toBe("in 42 s");
    expect(untilPhrase(400n, 100)).toBe("in 5 min");
    expect(untilPhrase(7300n + 100n, 100)).toBe("in 2 h");
    expect(untilPhrase(100n + 3n * 86_400n, 100)).toBe("in 3 days");
  });
  it("says now once the moment has passed", () => {
    expect(untilPhrase(100n, 100)).toBe("now");
    expect(untilPhrase(100n, 500)).toBe("now");
  });
});
