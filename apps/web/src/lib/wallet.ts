import * as freighter from "@stellar/freighter-api";
import type { SignTransaction } from "@stellar/stellar-sdk/contract";
import { config } from "./config";

/**
 * The wallet the user signs with. The app never sees a secret key: it hands the wallet a transaction and gets a
 * signature back. Varial (formerly Freighter) is the wallet in this build, through @stellar/freighter-api; tests swap in their own through `setWallet`.
 */
export interface Wallet {
  name: string;
  /** Asks the wallet for the account. Throws a readable error when there is no wallet or the user says no. */
  connect(): Promise<string>;
  /** The account already shared with this site, if any, without a prompt. */
  current(): Promise<string | null>;
  sign: SignTransaction;
}

export class WalletError extends Error {}

const freighterWallet: Wallet = {
  name: "Varial",
  async connect() {
    const installed = await freighter.isConnected();
    if (!installed.isConnected) throw new WalletError("Varial (formerly Freighter) is not installed. Add the Varial extension, then connect again.");
    const res = await freighter.requestAccess();
    if (res.error || !res.address) throw new WalletError(res.error?.message ?? "Varial did not share an account.");
    const net = await freighter.getNetworkDetails();
    if (net.networkPassphrase && net.networkPassphrase !== config.networkPassphrase) {
      throw new WalletError("Varial is on another network. Switch it to Testnet, then connect again.");
    }
    return res.address;
  },
  async current() {
    const installed = await freighter.isConnected().catch(() => ({ isConnected: false }));
    if (!installed.isConnected) return null;
    const allowed = await freighter.isAllowed().catch(() => ({ isAllowed: false }));
    if (!allowed.isAllowed) return null;
    const res = await freighter.getAddress();
    return res.address || null;
  },
  sign: async (xdr, opts) => {
    const res = await freighter.signTransaction(xdr, {
      networkPassphrase: opts?.networkPassphrase ?? config.networkPassphrase,
      ...(opts?.address ? { address: opts.address } : {}),
    });
    if (res.error) throw new WalletError(res.error.message ?? "The wallet declined to sign.");
    return { signedTxXdr: res.signedTxXdr, signerAddress: res.signerAddress };
  },
};

let active: Wallet = freighterWallet;
export const wallet = (): Wallet => active;
export const setWallet = (w: Wallet) => void (active = w);
