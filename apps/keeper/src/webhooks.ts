import { createHmac, timingSafeEqual } from "node:crypto";
import { toJson } from "./json.js";

const TOLERANCE_SECONDS = 300;
const hmac = (secret: string, t: number, body: string) => createHmac("sha256", secret).update(`${t}.${body}`).digest("hex");

/** The `x-standing-signature` header: `t=<unix seconds>,v1=<hex HMAC-SHA256 of "t.body">`. */
export function signWebhook(secret: string, body: string, t = Math.floor(Date.now() / 1000)): string {
  return `t=${t},v1=${hmac(secret, t, body)}`;
}

/** What a receiver runs: true only for the exact body, the right secret and a timestamp within 5 minutes. */
export function verifyWebhook(secret: string, body: string, header: string, now = Math.floor(Date.now() / 1000)): boolean {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=", 2) as [string, string]));
  const t = Number(parts.t);
  if (!Number.isInteger(t) || !parts.v1 || Math.abs(now - t) > TOLERANCE_SECONDS) return false;
  const want = Buffer.from(hmac(secret, t, body), "hex");
  const got = Buffer.from(parts.v1, "hex");
  return got.length === want.length && timingSafeEqual(got, want);
}

export interface DeliveryResult {
  ok: boolean;
  attempts: number;
  status: number | null;
}

/** POST one signed event, retrying with exponential backoff until a 2xx or the attempts run out. */
export async function deliver(opts: { url: string; secret: string; payload: unknown; attempts?: number; backoffMs?: number; timeoutMs?: number }): Promise<DeliveryResult> {
  const body = toJson(opts.payload);
  const attempts = opts.attempts ?? 5;
  let status: number | null = null;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fetch(opts.url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-standing-signature": signWebhook(opts.secret, body) },
        body,
        signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
      });
      status = res.status;
      if (res.ok) return { ok: true, attempts: i, status };
    } catch {
      status = null;
    }
    if (i < attempts) await new Promise((r) => setTimeout(r, (opts.backoffMs ?? 500) * 2 ** (i - 1)));
  }
  return { ok: false, attempts, status };
}
