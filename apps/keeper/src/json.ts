/** JSON for the API: bigints (ids, amounts, unix seconds) as decimal strings, dates as ISO strings. */
export const toJson = (value: unknown): string =>
  JSON.stringify(value, (_k, v: unknown) => (typeof v === "bigint" ? v.toString() : v));

/** JSON for storage: bigints tagged so they come back as bigints, dates revived by key. */
export const toStored = (value: unknown): string =>
  JSON.stringify(value, (_k, v: unknown) => (typeof v === "bigint" ? { $n: v.toString() } : v));

export const fromStored = <T>(text: string): T =>
  JSON.parse(text, (k, v: unknown) => {
    if (v && typeof v === "object" && "$n" in v && typeof (v as { $n: unknown }).$n === "string") {
      return BigInt((v as { $n: string }).$n);
    }
    if (k === "at" && typeof v === "string") return new Date(v);
    return v;
  }) as T;
