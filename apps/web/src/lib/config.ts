const env = import.meta.env;

/** Everything the app talks to. Testnet by default; every value can be set at build time with VITE_*. */
export const config = {
  network: "testnet" as const,
  networkPassphrase: (env.VITE_NETWORK_PASSPHRASE as string | undefined) ?? "Test SDF Network ; September 2015",
  rpcUrl: (env.VITE_RPC_URL as string | undefined) ?? "https://soroban-testnet.stellar.org",
  contractId: (env.VITE_CONTRACT_ID as string | undefined) ?? "CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV",
  keeperUrl: ((env.VITE_KEEPER_URL as string | undefined) ?? "http://localhost:8787").replace(/\/$/, ""),
  /**
   * "stream": a running keeper pushes events over SSE. "poll": the hosted read API (Vercel functions over
   * contract storage) has no stream, so the app asks again every few seconds and reads /v1/events.
   */
  live: ((env.VITE_LIVE as string | undefined) === "poll" ? "poll" : "stream") as "poll" | "stream",
  explorer: "https://stellar.expert/explorer/testnet",
  /** The demo plan on the testnet deployment: 1 XLM a minute. */
  demoPlanId: 1n,
};

export const txUrl = (hash: string) => `${config.explorer}/tx/${hash}`;
export const accountUrl = (id: string) => `${config.explorer}/${id.startsWith("C") ? "contract" : "account"}/${id}`;
