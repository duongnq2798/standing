import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it } from "vitest";
import { deliver, signWebhook, verifyWebhook } from "../src/index.js";

const SECRET = "whsec_test_only";

describe("webhook signatures", () => {
  it("verifies a body it signed", () => {
    const body = '{"type":"charged"}';
    const header = signWebhook(SECRET, body, 1_800_000_000);
    expect(header).toMatch(/^t=1800000000,v1=[0-9a-f]{64}$/);
    expect(verifyWebhook(SECRET, body, header, 1_800_000_010)).toBe(true);
  });

  it("rejects a changed body, a wrong secret and an old timestamp", () => {
    const header = signWebhook(SECRET, "{}", 1_800_000_000);
    expect(verifyWebhook(SECRET, '{"x":1}', header, 1_800_000_000)).toBe(false);
    expect(verifyWebhook("other", "{}", header, 1_800_000_000)).toBe(false);
    expect(verifyWebhook(SECRET, "{}", header, 1_800_000_000 + 301)).toBe(false);
  });
});

describe("deliver", () => {
  it("retries a failing endpoint and stops at the first 2xx, signing every attempt", async () => {
    const seen: { sig: string | undefined; body: string }[] = [];
    const srv = createServer((req, res) => {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        seen.push({ sig: req.headers["x-standing-signature"] as string | undefined, body });
        res.statusCode = seen.length < 3 ? 500 : 204;
        res.end();
      });
    });
    await new Promise<void>((r) => srv.listen(0, "127.0.0.1", r));
    const url = `http://127.0.0.1:${(srv.address() as AddressInfo).port}/hook`;

    const result = await deliver({ url, secret: SECRET, payload: { type: "charged", id: "1" }, attempts: 5, backoffMs: 1 });
    srv.close();

    expect(result).toEqual({ ok: true, attempts: 3, status: 204 });
    expect(seen).toHaveLength(3);
    for (const s of seen) expect(verifyWebhook(SECRET, s.body, s.sig!, Math.floor(Date.now() / 1000))).toBe(true);
  });
});
