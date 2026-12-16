import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Reads the token file itself, so a token change that breaks contrast fails here (premium-product-ui 3.1).
const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
const token = (name: string): string => {
  const m = new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`, "i").exec(css);
  if (!m?.[1]) throw new Error(`no token ${name}`);
  return m[1];
};
const lum = (hex: string) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(token(a)), lum(token(b))].sort((p, q) => q - p);
  return (x! + 0.05) / (y! + 0.05);
};

describe("contrast", () => {
  it("body text is at least 7:1 on the page", () => expect(ratio("ink", "bg")).toBeGreaterThanOrEqual(7));
  for (const surface of ["bg", "surface", "surface-2"]) {
    it(`ink, muted and accent text pass 4.5:1 on ${surface}`, () => {
      for (const t of ["ink", "muted", "accent"]) expect(ratio(t, surface)).toBeGreaterThanOrEqual(4.5);
    });
  }
  it("text on the accent passes 4.5:1", () => expect(ratio("accent-ink", "accent")).toBeGreaterThanOrEqual(4.5));
  it("state text passes 4.5:1 on its own ground", () => {
    expect(ratio("ok", "ok-bg")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("due", "due-bg")).toBeGreaterThanOrEqual(4.5);
    expect(ratio("danger", "danger-bg")).toBeGreaterThanOrEqual(4.5);
  });
  it("control borders and the focus ring reach 3:1", () => {
    expect(ratio("line-strong", "bg")).toBeGreaterThanOrEqual(3);
    expect(ratio("accent", "bg")).toBeGreaterThanOrEqual(3);
  });
  it("inverse text passes on the dark ground", () => {
    expect(ratio("inv-ink", "inv")).toBeGreaterThanOrEqual(7);
    expect(ratio("inv-muted", "inv-surface")).toBeGreaterThanOrEqual(4.5);
  });
});
