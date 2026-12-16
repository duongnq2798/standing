import { project } from "@standing/core";
import { Networks } from "@stellar/stellar-sdk";
import { rpcEvents, stellarCharger } from "./chain.js";
import { chargeDue } from "./keeper.js";
import { toJson } from "./json.js";
import { createApi } from "./server.js";
import { openStore } from "./store.js";
import { syncOnce } from "./sync.js";
import { deliver } from "./webhooks.js";

/**
 * Configuration, all from the environment:
 *   RPC_URL            Soroban RPC (default: SDF testnet)
 *   CONTRACT_ID        the billing contract (default: the testnet deployment)
 *   START_LEDGER       first ledger to index (default: the deployment's first event)
 *   NETWORK_PASSPHRASE (default: testnet)
 *   KEEPER_SECRET      optional. Without it the keeper only indexes and serves; with it, it also charges.
 *                      The account pays fees only. Never commit it; pass it in the environment.
 *   WEBHOOK_URLS       optional, comma separated; WEBHOOK_SECRET signs every delivery
 *   PORT (8787), DB_PATH (keeper.db), POLL_MS (5000), GRACE_SECONDS (5)
 */
const env = process.env;
const cfg = {
  rpcUrl: env.RPC_URL ?? "https://soroban-testnet.stellar.org",
  contractId: env.CONTRACT_ID ?? "CACOYEDJXWLT6GHW3UTT2WZJ7A5YPPSI5NUOD5GFH6P7IE4HHRK7ACDO",
  startLedger: Number(env.START_LEDGER ?? 6274554),
  networkPassphrase: env.NETWORK_PASSPHRASE ?? Networks.TESTNET,
  port: Number(env.PORT ?? 8787),
  dbPath: env.DB_PATH ?? "keeper.db",
  pollMs: Number(env.POLL_MS ?? 5000),
  graceSeconds: BigInt(env.GRACE_SECONDS ?? 5),
  webhooks: (env.WEBHOOK_URLS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
  webhookSecret: env.WEBHOOK_SECRET ?? "",
};
if (cfg.webhooks.length && !cfg.webhookSecret) throw new Error("WEBHOOK_URLS needs WEBHOOK_SECRET");

const log = (msg: string, data?: unknown) => console.log(`${new Date().toISOString()} ${msg}${data === undefined ? "" : ` ${toJson(data)}`}`);

const store = openStore(cfg.dbPath);
store.bindContract(cfg.contractId);
const rpc = rpcEvents(cfg.rpcUrl, cfg.contractId);
const charger = env.KEEPER_SECRET
  ? stellarCharger({ rpcUrl: cfg.rpcUrl, contractId: cfg.contractId, networkPassphrase: cfg.networkPassphrase, secret: env.KEEPER_SECRET })
  : null;
delete env.KEEPER_SECRET;

let lastTick: string | null = null;
let lastError: string | null = null;
const api = createApi({ store, extraStatus: () => ({ contractId: cfg.contractId, charging: Boolean(charger), keeper: charger?.publicKey ?? null, lastTick, lastError }) });
api.server.listen(cfg.port, () => log(`keeper API on http://localhost:${cfg.port} (charging: ${charger ? charger.publicKey : "off"})`));

async function tick() {
  const res = await syncOnce({ rpc, store, startLedger: cfg.startLedger });
  if (res.gap) log("GAP: the RPC no longer holds some ledgers; check those subscriptions on chain", res.gap);
  if (res.added.length) {
    log(`synced ${res.added.length} event(s)`, res.added.map((e) => `${e.type} ${e.txHash.slice(0, 10)}`));
    api.publish(res.added);
    for (const e of res.added) for (const url of cfg.webhooks) {
      void deliver({ url, secret: cfg.webhookSecret, payload: e }).then((d) => { if (!d.ok) log(`webhook failed ${url}`, d); });
    }
  }
  if (charger) {
    const now = BigInt(Math.floor(Date.now() / 1000));
    for (const o of await chargeDue({ state: project(store.events()), now, charger, graceSeconds: cfg.graceSeconds })) log("charge", o);
  }
}

let stopping = false;
async function loop() {
  while (!stopping) {
    try {
      await tick();
      lastError = null;
    } catch (err) {
      lastError = String(err instanceof Error ? err.message : err).slice(0, 300);
      log("tick failed", lastError);
    }
    lastTick = new Date().toISOString();
    await new Promise((r) => setTimeout(r, cfg.pollMs));
  }
}
for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => { stopping = true; api.server.close(); store.close(); process.exit(0); });
void loop();
