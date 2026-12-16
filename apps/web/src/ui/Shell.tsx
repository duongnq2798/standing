import { Wallet as WalletIcon, X } from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, Link } from "react-router";
import { Toaster } from "sonner";
import { accountUrl, config } from "../lib/config";
import { connect, disconnect, useSession } from "../lib/session";
import { Button } from "./Button";
import { Id } from "./Id";

export function Mark({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 22 12" className={className}>
      <rect x="0" y="1" width="5" height="10" rx="1" className="fill-ink" />
      <rect x="6" y="1" width="5" height="10" rx="1" className="fill-ink" />
      <rect x="12.75" y="1.75" width="3.5" height="8.5" rx="0.75" className="fill-accent-soft stroke-accent" strokeWidth="1.5" />
      <rect x="17.5" y="1" width="4.5" height="10" rx="1" className="fill-surface-2" />
    </svg>
  );
}

function ProofLine() {
  return (
    <div className="bg-inv text-inv-ink">
      <p className="wrap ledger flex h-7 items-center gap-2 text-caption text-inv-muted">
        <span className="hidden sm:inline">Stellar testnet. The billing rules run in a contract anyone can read:</span>
        <span className="sm:hidden">Stellar testnet · rules on chain</span>
        <a href={accountUrl(config.contractId)} target="_blank" rel="noreferrer noopener" className="hidden text-inv-ink underline decoration-inv-muted underline-offset-2 lg:inline">
          {config.contractId}
        </a>
        <Link to="/limits" className="ml-auto text-inv-ink underline decoration-inv-muted underline-offset-2">
          Limits
        </Link>
      </p>
    </div>
  );
}

function Account() {
  const { address, connecting, error } = useSession();
  const [open, setOpen] = useState(false);
  if (!address)
    return (
      <div className="relative">
        <Button variant="tonal" onClick={() => void connect()} disabled={connecting} aria-describedby={error ? "wallet-err" : undefined}>
          <WalletIcon aria-hidden="true" size={16} strokeWidth={1.75} />
          {connecting ? "Waiting for Freighter" : "Connect wallet"}
        </Button>
        {error && (
          <p id="wallet-err" role="alert" className="absolute right-0 top-full z-20 mt-2 w-72 rounded-sm bg-bg p-3 text-small shadow-[0_12px_32px_-12px_rgb(17_17_17/0.35),inset_0_0_0_1px_var(--color-line)]">
            {error}
          </p>
        )}
      </div>
    );
  return (
    <div className="relative">
      <Button variant="tonal" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span aria-hidden="true" className="size-2 rounded-full bg-ok" /> Connected
      </Button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-2 w-[19rem] rounded-sm bg-bg p-4 shadow-[0_12px_32px_-12px_rgb(17_17_17/0.35),inset_0_0_0_1px_var(--color-line)]">
          <div className="flex items-center justify-between">
            <p className="text-caption text-muted">Your account (Freighter, testnet)</p>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="-m-2 grid size-9 place-items-center text-muted hover:text-ink">
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>
          <Id value={address} className="mt-2" />
          <Button variant="quiet" className="mt-3 -ml-2" onClick={() => (disconnect(), setOpen(false))}>
            Disconnect
          </Button>
        </div>
      )}
    </div>
  );
}

const nav = [
  { to: "/subscribe/1", label: "Subscribe" },
  { to: "/merchant", label: "Merchant" },
  { to: "/me", label: "My subscriptions" },
];

export function Shell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-sm focus:bg-bg focus:px-3 focus:py-2">
        Skip to content
      </a>
      <ProofLine />
      <header className="sticky top-0 z-30 border-b border-line bg-bg">
        <div className="wrap flex h-16 items-center gap-4">
          <a href="/" className="flex items-center gap-2 text-[19px] font-medium tracking-[-0.03em]">
            <Mark className="h-3 w-[22px]" /> Standing
          </a>
          <nav aria-label="App" className="ml-4 hidden items-center gap-1 md:flex">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} className={({ isActive }) => `rounded-sm px-3 py-2 text-small ${isActive ? "bg-surface text-ink" : "text-muted hover:text-ink"}`}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto">
            <Account />
          </div>
        </div>
        <nav aria-label="App" className="wrap flex gap-1 overflow-x-auto pb-2 md:hidden">
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => `flex min-h-11 items-center rounded-sm px-3 text-small whitespace-nowrap ${isActive ? "bg-surface text-ink" : "text-muted"}`}>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <footer className="mt-24 bg-inv text-inv-ink">
        <div className="wrap flex flex-col gap-6 py-10 text-small sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="flex items-center gap-2 text-[19px] font-medium tracking-[-0.03em]">Standing</p>
            <p className="mt-2 max-w-[48ch] text-inv-muted">Recurring billing on Stellar. Testnet build; the contract is not audited. No trackers, no cookies.</p>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            <li><a className="underline decoration-inv-muted underline-offset-2" href={accountUrl(config.contractId)} target="_blank" rel="noreferrer noopener">Contract on Stellar Expert</a></li>
            <li><Link className="underline decoration-inv-muted underline-offset-2" to="/limits">Limits</Link></li>
            <li><a className="underline decoration-inv-muted underline-offset-2" href="/">About Standing</a></li>
          </ul>
        </div>
      </footer>
      <Toaster position="bottom-right" toastOptions={{ className: "font-sans" }} />
    </div>
  );
}
