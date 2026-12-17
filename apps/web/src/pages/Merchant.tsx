import { Check, Link2 } from "lucide-react";
import { useMemo, useState } from "react";
import { config, txUrl } from "../lib/config";
import { DEMO_MERCHANT, useViewedAccount } from "../lib/account";
import { byRelevance, refresh, useKeeper, useNow, type Plan, type Subscription } from "../lib/api";
import { chain } from "../lib/chain";
import { formatAmount, parseAmount, periodPhrase, tokenLabel, untilPhrase } from "../lib/format";
import { connect } from "../lib/session";
import { useTx } from "../lib/tx";
import { Button, ButtonLink } from "../ui/Button";
import { ChargeNow } from "../ui/ChargeNow";
import { Feed } from "../ui/Feed";
import { HoldButton } from "../ui/HoldButton";
import { Id } from "../ui/Id";
import { Meter } from "../ui/Meter";
import { Receipt } from "../ui/Receipt";
import { Empty, ErrorBox, Skeleton } from "../ui/States";
import { SubStatus } from "../ui/Status";

const MONTH = 2_592_000n;
const TOKENS: Array<[string, string]> = [
  ["CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC", "XLM (testnet)"],
  ["CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA", "USDC (testnet, issued by Circle)"],
];

export function Merchant() {
  const { account, canAct, guest, badParam } = useViewedAccount();
  const k = useKeeper();

  if (badParam)
    return (
      <div className="wrap py-12">
        <Empty title="That is not a Stellar account" action={<ButtonLink to="/merchant">Back to the dashboard</ButtonLink>}>
          The link's account should start with G and be 56 characters long.
        </Empty>
      </div>
    );
  if (!account)
    return (
      <div className="wrap py-12">
        <h1 className="text-h1">Merchant dashboard</h1>
        <div className="mt-8 max-w-2xl">
          <Empty
            title="Connect the account that publishes your plans"
            action={
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => void connect()}>Connect Varial</Button>
                <ButtonLink to={`/merchant?account=${DEMO_MERCHANT}`} variant="tonal">
                  View the demo merchant
                </ButtonLink>
              </div>
            }
          >
            Your plans, subscribers and charges come from public contract events. Without a wallet you can still read any merchant's dashboard.
          </Empty>
        </div>
      </div>
    );
  return <Dashboard account={account} canAct={canAct} guest={guest} k={k} />;
}

function Dashboard({ account, canAct, guest, k }: { account: string; canAct: boolean; guest: boolean; k: ReturnType<typeof useKeeper> }) {
  const now = useNow();
  const plans = useMemo(() => k.plans.filter((p) => p.merchant === account).sort((a, b) => Number(b.id) - Number(a.id)), [k.plans, account]);
  const ids = useMemo(() => new Set(plans.map((p) => p.id)), [plans]);
  const subs = useMemo(() => k.subs.filter((s) => ids.has(s.planId)).sort(byRelevance), [k.subs, ids]);
  const byId = useMemo(() => new Map(plans.map((p) => [p.id, p])), [plans]);
  const live = subs.filter((s) => s.status !== "cancelled" && s.periodsPaid < s.cycles);

  const revenue = new Map<string, bigint>();
  const collected = new Map<string, bigint>();
  for (const s of subs) {
    const p = byId.get(s.planId);
    if (!p) continue;
    if (s.status !== "cancelled" && s.periodsPaid < s.cycles) revenue.set(p.token, (revenue.get(p.token) ?? 0n) + (BigInt(p.amount) * MONTH) / BigInt(p.period));
    for (const c of s.charges) collected.set(p.token, (collected.get(p.token) ?? 0n) + BigInt(c.amount));
  }
  const sums = (m: Map<string, bigint>) => (m.size === 0 ? "0.00" : [...m].map(([t, v]) => `${formatAmount(v)} ${tokenLabel(t)}`).join(" + "));

  return (
    <div className="wrap py-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="text-small text-muted">{guest ? "Read-only view of this merchant" : "Your merchant account"}</p>
          <h1 className="mt-2 text-h1">{guest ? "Plans and subscribers" : "Your plans and subscribers"}</h1>
          <div className="mt-3 max-w-xl">
            <Id value={account} />
          </div>
        </div>
      </div>
      {guest && (
        <p className="mt-6 max-w-2xl rounded-sm bg-surface px-4 py-3 text-small">
          You are reading public chain data. To publish or archive plans, connect this account in Varial (formerly Freighter).
        </p>
      )}

      {k.phase === "offline" && (
        <div className="mt-8 max-w-2xl">
          <ErrorBox error={{ code: null, title: config.live === "poll" ? "The contract could not be read" : "The indexer is not reachable", hint: config.live === "poll" ? "The chain could not be read just now. Try again in a moment." : "The dashboard reads plans and charges from the keeper at its API address. Start it, then try again." }} onRetry={() => void refresh()} />
        </div>
      )}

      <dl className="mt-10 grid grid-cols-2 gap-px overflow-hidden rounded-md bg-line lg:grid-cols-4">
        {[
          ["Monthly recurring", k.phase === "loading" ? null : sums(revenue), "every live subscription, normalised to 30 days"],
          ["Collected so far", k.phase === "loading" ? null : sums(collected), config.live === "poll" ? "charges in the last 7 days the public RPC still keeps" : "every charge the contract recorded"],
          ["Live subscriptions", k.phase === "loading" ? null : String(live.length), `${subs.length} in total`],
          ["Due now", k.phase === "loading" ? null : String(subs.filter((s) => s.chargeState === "due").length), "any account may send these charges"],
        ].map(([label, value, note]) => (
          <div key={label} className="bg-bg p-4 sm:p-5">
            <dt className="text-small text-muted">{label}</dt>
            <dd className="mt-2 text-title tnum break-words">{value ?? <Skeleton className="h-[1lh] w-32 max-w-full" />}</dd>
            <dd className="mt-1 text-caption text-muted">{note}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-12 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-12">
          <section aria-labelledby="plans-h">
            <h2 id="plans-h" className="text-title">
              Plans
            </h2>
            {k.phase === "loading" ? (
              <Skeleton className="mt-4 h-24" />
            ) : plans.length === 0 ? (
              <div className="mt-4">
                <Empty as="h3" title={guest ? "This account has published no plans" : "You have no plans yet"}>
                  {guest ? "Plans appear here once the account publishes one." : "Publish your first plan below. A plan cannot be edited once published."}
                </Empty>
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-line border-y border-line">
                {plans.map((p) => (
                  <PlanRow key={p.id} p={p} subs={subs.filter((s) => s.planId === p.id)} canAct={canAct} account={account} />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="subs-h">
            <h2 id="subs-h" className="text-title">
              Subscribers
            </h2>
            {k.phase === "loading" ? (
              <Skeleton className="mt-4 h-40" />
            ) : subs.length === 0 ? (
              <div className="mt-4">
                <Empty as="h3" title="No subscribers yet">
                  Share a plan's subscribe link. Each subscription appears here as soon as it is on chain.
                </Empty>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {subs.map((s) => (
                  <SubscriberRow key={s.id} s={s} plan={byId.get(s.planId)} now={now} />
                ))}
              </ul>
            )}
          </section>

          {canAct && <NewPlan merchant={account} />}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <Feed events={k.feed} status={k.status} />
        </aside>
      </div>
    </div>
  );
}

function PlanRow({ p, subs, canAct, account }: { p: Plan; subs: Subscription[]; canAct: boolean; account: string }) {
  const [copied, setCopied] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const tx = useTx<null>();
  const link = `${location.origin}/app/subscribe/${p.id}`;
  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium">
            <span className="tnum">{formatAmount(p.amount)}</span> {tokenLabel(p.token)} {periodPhrase(p.period)}
            <span className="ml-2 text-small font-normal text-muted">plan {p.id}</span>
          </p>
          <p className="ledger mt-1 text-caption break-words text-muted">{p.name}</p>
          <p className="mt-1 text-small text-muted">
            {subs.filter((s) => s.status !== "cancelled").length} subscribed · {p.active ? "taking new subscribers" : "archived: no new subscribers"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {p.active && (
            <Button variant="tonal" onClick={() => void navigator.clipboard?.writeText(link).then(() => (setCopied(true), setTimeout(() => setCopied(false), 1500)))}>
              {copied ? <Check aria-hidden="true" size={15} strokeWidth={1.75} /> : <Link2 aria-hidden="true" size={15} strokeWidth={1.75} />}
              {copied ? "Link copied" : "Copy subscribe link"}
            </Button>
          )}
          {canAct && p.active && !confirming && !tx.receipt && (
            <Button variant="quiet" onClick={() => setConfirming(true)}>
              Archive
            </Button>
          )}
        </div>
      </div>
      {confirming && !tx.receipt && (
        <div className="mt-4 rounded-sm bg-surface p-4">
          <p className="text-small">Archiving stops new subscriptions to this plan. Existing subscribers keep being charged until they cancel or their periods run out. It cannot be undone.</p>
          <div className="mt-3 flex flex-wrap items-start gap-3">
            <HoldButton tone="danger" busy={tx.busy} onConfirm={() => void tx.run("Plan archived", (on) => chain().then((c) => c.archivePlan({ merchant: account, planId: BigInt(p.id) }, on)))}>
              Hold to archive plan {p.id}
            </HoldButton>
            <Button variant="quiet" onClick={() => setConfirming(false)} disabled={Boolean(tx.busy)}>
              Keep it
            </Button>
          </div>
          {tx.error && (
            <div className="mt-3">
              <ErrorBox error={tx.error} />
            </div>
          )}
        </div>
      )}
      {tx.receipt && (
        <div className="mt-4">
          <Receipt title={`Plan ${p.id} is archived`} hash={tx.receipt.hash} ledger={tx.receipt.ledger}>
            <p>New subscriptions are refused with #2 PlanInactive. Existing ones continue.</p>
          </Receipt>
        </div>
      )}
    </li>
  );
}

function SubscriberRow({ s, plan, now }: { s: Subscription; plan: Plan | undefined; now: number }) {
  const sym = plan ? tokenLabel(plan.token) : "";
  const last = s.charges.at(-1);
  return (
    <li className="rounded-md p-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-small">
          <span className="font-medium">Subscription {s.id}</span> <span className="text-muted">on plan {s.planId}</span>
        </p>
        <SubStatus s={s} />
      </div>
      <div className="mt-2">
        <Id value={s.subscriber} />
      </div>
      <div className="mt-3">
        <Meter cycles={s.cycles} paid={s.periodsPaid} cancelled={s.status === "cancelled"} pastDue={s.status === "past_due"} label={`${s.periodsPaid} of ${s.cycles} periods paid`} />
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-small sm:grid-cols-4">
        <div>
          <dt className="text-caption text-muted">Paid</dt>
          <dd className="tnum">
            {s.periodsPaid} of {s.cycles}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted">Allowance left</dt>
          <dd className="tnum">
            {formatAmount(s.allowance)} {sym}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted">Next charge</dt>
          <dd className="tnum">{s.status === "cancelled" || s.periodsPaid >= s.cycles || !s.nextChargeAt ? "none" : untilPhrase(s.nextChargeAt, now)}</dd>
        </div>
        <div>
          <dt className="text-caption text-muted">Last charge</dt>
          <dd>
            {last ? (
              <a href={txUrl(last.txHash)} target="_blank" rel="noreferrer noopener" className="underline decoration-line-strong underline-offset-3">
                period {last.period}
              </a>
            ) : (
              "none"
            )}
          </dd>
        </div>
      </dl>
      {s.chargeState === "due" && <ChargeNow s={s} plan={plan} />}
    </li>
  );
}

const PERIODS: Array<[string, bigint]> = [
  ["Every minute (for demos)", 60n],
  ["Every hour", 3600n],
  ["Every day", 86_400n],
  ["Every week", 604_800n],
  ["Every 30 days", 2_592_000n],
];

function NewPlan({ merchant }: { merchant: string }) {
  const [name, setName] = useState("");
  const [price, setPrice] = useState("5");
  const [period, setPeriod] = useState("2592000");
  const [payout, setPayout] = useState(merchant);
  const [token, setToken] = useState(TOKENS[0]![0]);
  const tx = useTx<bigint>();
  const amount = parseAmount(price);
  const nameOk = name.trim().length > 0 && new TextEncoder().encode(name).length <= 64;
  const payoutOk = /^G[A-Z2-7]{55}$/.test(payout.trim());
  const ready = amount !== null && nameOk && payoutOk;

  if (tx.receipt)
    return (
      <Receipt
        title={`Plan ${tx.receipt.result.toString()} is published`}
        hash={tx.receipt.hash}
        ledger={tx.receipt.ledger}
        next={
          <ButtonLink to={`/subscribe/${tx.receipt.result.toString()}`} variant="tonal">
            Open its subscribe page
          </ButtonLink>
        }
      >
        <p>
          {formatAmount(amount ?? 0n)} {tokenLabel(token)} {periodPhrase(BigInt(period))}, paid to the address you set. The price and period can no longer change.
        </p>
      </Receipt>
    );

  const field = "mt-1 block min-h-11 w-full rounded-sm bg-bg px-3 shadow-[inset_0_0_0_1px_var(--color-line-strong)] outline-none focus-visible:shadow-[inset_0_0_0_2px_var(--color-accent)]";
  return (
    <section aria-labelledby="new-h" className="rounded-md bg-surface p-4 sm:p-6">
      <h2 id="new-h" className="text-title">
        Publish a plan
      </h2>
      <p className="mt-1 max-w-[60ch] text-small text-muted">A published plan is fixed: there is no call that edits its price, period or payout address. To change terms, archive it and publish another.</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block text-small sm:col-span-2">
          Name subscribers will see
          <input className={field} value={name} maxLength={64} onChange={(e) => setName(e.target.value)} placeholder="Pro plan" aria-invalid={name.length > 0 && !nameOk} />
        </label>
        <label className="block text-small">
          Price per period, in {tokenLabel(token)}
          <input className={`${field} tnum`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={amount === null} aria-describedby="price-err" />
          {amount === null && (
            <span id="price-err" className="mt-1 block text-caption text-danger">
              Enter a price above 0 with at most 7 decimals.
            </span>
          )}
        </label>
        <label className="block text-small sm:col-span-2">
          Token subscribers pay in
          <select className={field} value={token} onChange={(e) => setToken(e.target.value)}>
            {TOKENS.map(([id, l]) => (
              <option key={id} value={id}>
                {l}
              </option>
            ))}
          </select>
          {token !== TOKENS[0]![0] && <span className="mt-1 block text-caption text-muted">Subscribers need a USDC trustline and testnet USDC from Circle's faucet.</span>}
        </label>
        <label className="block text-small">
          Billing period
          <select className={field} value={period} onChange={(e) => setPeriod(e.target.value)}>
            {PERIODS.map(([l, v]) => (
              <option key={v.toString()} value={v.toString()}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-small sm:col-span-2">
          Payout address
          <input className={`${field} ledger text-caption`} value={payout} onChange={(e) => setPayout(e.target.value.trim())} aria-invalid={!payoutOk} aria-describedby="payout-err" spellCheck={false} />
          {!payoutOk && (
            <span id="payout-err" className="mt-1 block text-caption text-danger">
              A Stellar account starts with G and has 56 characters.
            </span>
          )}
        </label>
      </div>
      <div className="mt-6">
        <HoldButton
          disabled={!ready}
          busy={tx.busy}
          onConfirm={() =>
            amount !== null &&
            void tx.run("Plan published", (on) => chain().then((c) => c.createPlan({ merchant, payout: payout.trim(), token, amount, period: BigInt(period), name: name.trim() }, on)))
          }
        >
          Hold to publish plan
        </HoldButton>
        {tx.error && (
          <div className="mt-4">
            <ErrorBox error={tx.error} />
          </div>
        )}
      </div>
    </section>
  );
}
