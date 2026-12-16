import { useEffect, useSyncExternalStore } from "react";
import { wallet } from "./wallet";

/** The connected account, shared by every screen. Only the address is kept: the wallet holds the keys. */
interface Session {
  address: string | null;
  connecting: boolean;
  error: string | null;
}
let s: Session = { address: null, connecting: false, error: null };
const ls = new Set<() => void>();
const set = (p: Partial<Session>) => {
  s = { ...s, ...p };
  for (const l of ls) l();
};

export async function connect(): Promise<string | null> {
  set({ connecting: true, error: null });
  try {
    const address = await wallet().connect();
    set({ address, connecting: false });
    return address;
  } catch (e) {
    set({ connecting: false, error: e instanceof Error ? e.message : String(e) });
    return null;
  }
}
export const disconnect = () => set({ address: null, error: null });

let probed = false;
export function useSession(): Session {
  useEffect(() => {
    if (probed) return;
    probed = true;
    void wallet()
      .current()
      .then((address) => address && set({ address }))
      .catch(() => {});
  }, []);
  return useSyncExternalStore((l) => (ls.add(l), () => ls.delete(l)), () => s, () => s);
}
