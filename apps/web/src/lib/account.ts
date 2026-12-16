import { useSearchParams } from "react-router";
import { useSession } from "./session";

/**
 * Whose data a screen shows: `?account=G…` lets anyone read any account (chain data is public), read-only;
 * otherwise the connected wallet's account, which can also act.
 */
export function useViewedAccount(): { account: string | null; canAct: boolean; guest: boolean; badParam: boolean } {
  const [params] = useSearchParams();
  const { address } = useSession();
  const q = params.get("account")?.trim() ?? "";
  if (q) {
    // shape only: the SDK (and its checksum test) loads only when something is signed
    const valid = /^G[A-Z2-7]{55}$/.test(q);
    if (!valid) return { account: null, canAct: false, guest: true, badParam: true };
    return { account: q, canAct: q === address, guest: q !== address, badParam: false };
  }
  return { account: address, canAct: Boolean(address), guest: false, badParam: false };
}

/** The demo merchant and subscriber on the testnet deployment, for read-only tours. */
export const DEMO_MERCHANT = "GDRO5KTVZ4A5CY3QC5A3N3D33G7L7EGE7DDK44EKAJQL2RB6IFOHM55B";
export const DEMO_SUBSCRIBER = "GDGCO27AWWEWUZUNXVNL5NJRKBADB7CCRQJXI7VURVRZ3ODQE45UXQXR";
