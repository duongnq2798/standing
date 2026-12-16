import { describe, expect, it } from "vitest";
import { openStore } from "../src/store.js";

describe("store", () => {
  it("binds to one contract and refuses another, so two deployments never mix", () => {
    const store = openStore(":memory:");
    store.bindContract("CAAA");
    expect(() => store.bindContract("CAAA")).not.toThrow();
    expect(() => store.bindContract("CBBB")).toThrow(/CAAA/);
    store.close();
  });
});
