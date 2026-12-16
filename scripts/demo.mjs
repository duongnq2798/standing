#!/usr/bin/env node
// `pnpm demo`: builds what is missing, then runs the keeper (indexer, read-only unless KEEPER_SECRET is set)
// and the web app together against Stellar testnet. Ctrl+C stops both.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const root = new URL("..", import.meta.url);
const built = ["packages/billing-client/dist/index.js", "packages/core/dist/index.js", "apps/keeper/dist/main.js"].every((f) =>
  existsSync(new URL(f, root)),
);
const shell = process.platform === "win32";

if (!built) {
  console.log("[demo] first run: building the contract client, core and keeper");
  const r = spawnSync("pnpm --filter @standing/billing-client --filter @standing/core --filter @standing/keeper build", {
    cwd: root,
    stdio: "inherit",
    shell: true,
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

const children = [];
// one command string (no argument list), so Node does not warn about unescaped shell arguments
const run = (name, command) => {
  const child = spawn(command, { cwd: root, shell: true, stdio: ["ignore", "pipe", "pipe"] });
  const out = (chunk) => {
    for (const line of chunk.toString().split(/\r?\n/)) if (line.trim()) console.log(`[${name}] ${line}`);
  };
  child.stdout.on("data", out);
  child.stderr.on("data", out);
  child.on("exit", (code) => {
    console.log(`[${name}] exited with ${code}`);
    stop(code ?? 0);
  });
  children.push(child);
};

let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const c of children) {
    if (c.exitCode !== null) continue;
    // with a shell on Windows the server is a grandchild: end the whole tree
    if (shell) spawnSync("taskkill", ["/pid", String(c.pid), "/T", "/F"], { stdio: "ignore" });
    else c.kill();
  }
  setTimeout(() => process.exit(code), 300);
}
process.on("SIGINT", () => stop(0));
process.on("SIGTERM", () => stop(0));

run("keeper", "pnpm --filter @standing/keeper start");
run("web", "pnpm --filter @standing/web dev");
console.log("[demo] open http://localhost:5173 (landing) and http://localhost:5173/app/merchant (dashboard)");
