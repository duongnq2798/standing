import { useMemo, useState } from "react";
import { DEMO_SUBSCRIBER, useViewedAccount } from "../lib/account";
import { byRelevance, refresh, useKeeper, useNow, type Plan, type Subscription } from "../lib/api";
import { config, txUrl } from "../lib/config";
import { chain } from "../lib/chain";
import { formatAmount, periodPhrase, tokenLabel, untilPhrase } from "../lib/format";
import { connect } from "../lib/session";
import { useTx } from "../lib/tx";
import { Button, ButtonLink } from "../ui/Button";
import { HoldButton } from "../ui/HoldButton";
import { Id } from "../ui/Id";
import { Meter } from "../ui/Meter";
import { Receipt } from "../ui/Receipt";
import { Empty, ErrorBox, Skeleton } from "../ui/States";
import { SubStatus } from "../ui/Status";

export function Portal() {
  const { account, canAct, guest, badParam } = useViewedAccount();
  const k = useKeeper();
  const now = useNow();
  const subs = useMemo(() => (account ? k.subs.filter((s) => s.subscriber === account).sort(byRelevance) : []), [k.subs, account]);
  const plans = useMemo(() => new Map(k.plans.map((p) => [p.id, p])), [k.plans]);

  if (badParam)
    return (
      <div className="wrap py-12">
        <Empty title="That is not a Stellar account" action={<ButtonLink to="/me">Back to my subscriptions</ButtonLink>}>
          The link's account should start with G and be 56 characters long.
        </Empty>
      </div>
    );
  if (!account)
    return (
      <div className="wrap py-12">
        <h1 className="text-h1">My subscriptions</h1>
        <div className="mt-8 max-w-2xl">
          <Empty
            title="Connect the account you subscribed with"
            action={
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => void connect()}>Connect Freighter</Button>
                <ButtonLink to={`/me?account=${DEMO_SUBSCRIBER}`} variant="tonal">
                  View the demo subscriber
                </ButtonLink>
              </div>
            }
          >
            Every subscription you signed is listed with what it has taken, what it can still take, and a way to cancel it.
          </Empty>
        </div>
      </div>
    );

  const live = subs.filter((s) => s.status !== "cancelled" && s.periodsPaid < s.cycles);
  return (
    <div className="wrap py-8 sm:py-12">
      <p className="text-small text-muted">{guest ? "Read-only view of this subscriber" : "Your account"}</p>
      <h1 className="mt-2 text-h1">{guest ? "Subscriptions" : "My subscriptions"}</h1>
      <div className="mt-3 max-w-xl">
        <Id value={account} />
      </div>
      {guest && <p className="mt-6 max-w-2xl rounded-sm bg-surface px-4 py-3 text-small">You are reading public chain data. Only this account, or the plan's merchant, can cancel.</p>}
      {k.phase === "offline" && (
        <div className="mt-8 max-w-2xl">
          <ErrorBox error={{ code: null, title: config.live === "poll" ? "The contract could not be read" : "The indexer is not reachable", hint: config.live === "poll" ? "The chain could not be read just now. Try again in a moment." : "This list is read from the keeper. Start it, then try again." }} onRetry={() => void refresh()} />
        </div>
      )}
      {/* the summary lives inside the list, so nothing above the list changes height when the data arrives */}
      <div className="mt-6 max-w-3xl space-y-4">
        {k.phase === "ready" && subs.length > 0 && (
          <p className="pb-4 text-lead">
            {live.length === 0 ? "Nothing can be charged to this account right now." : `${live.length} ${live.length === 1 ? "subscription" : "subscriptions"} can still charge this account.`}
          </p>
        )}
        {k.phase === "loading" ? (
          <>
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </>
        ) : subs.length === 0 && k.phase === "ready" ? (
          <Empty title={guest ? "This account has no subscriptions" : "You have no subscriptions"} action={<ButtonLink to="/subscribe/1">Try the demo plan</ButtonLink>}>
            A subscription appears here as soon as it is on chain.
          </Empty>
        ) : (
          subs.map((s) => <SubCard key={s.id} s={s} plan={plans.get(s.planId)} now={now} canAct={canAct} account={account} />)
        )}
      </div>
    </div>
  );
}

function SubCard({ s, plan, now, canAct, account }: { s: Subscription; plan: Plan | undefined; now: number; canAct: boolean; account: string }) {
  const [open, setOpen] = useState(false);
  const [before, setBefore] = useState(s.allowance);
  const tx = useTx<null>();
  const sym = plan ? tokenLabel(plan.token) : "";
  const ended = s.status === "cancelled" || s.periodsPaid >= s.cycles;
  return (
    <article aria-labelledby={`sub-${s.id}`} className="rounded-md p-4 shadow-[inset_0_0_0_1px_var(--color-line)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`sub-${s.id}`} className="text-title">
            {plan ? (
              <>
                <span className="tnum">{formatAmount(plan.amount)}</span> {sym} {periodPhrase(plan.period)}
              </>
            ) : (
              `Plan ${s.planId}`
            )}
          </h2>
          <p className="mt-1 text-small text-muted">
            Subscription {s.id}
            {plan && (
              <>
                {" · "}
                <span className="ledger break-words">{plan.name}</span>
              </>
            )}
          </p>
        </div>
        <SubStatus s={s} />
      </div>

      <div className="mt-4">
        <Meter cycles={s.cycles} paid={s.periodsPaid} cancelled={s.status === "cancelled"} pastDue={s.status === "past_due"} label={`${s.periodsPaid} of ${s.cycles} periods paid`} />
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-small sm:grid-cols-3">
        <div>
          <dt className="text-caption text-muted">Paid so far</dt>
          <dd className="tnum">
            {s.periodsPaid} of {s.cycles} periods
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted">Can still take</dt>
          <dd className="tnum">
            {formatAmount(s.allowance)} {sym}
          </dd>
        </div>
        <div>
          <dt className="text-caption text-muted">Next charge</dt>
          <dd className="tnum">{ended || !s.nextChargeAt ? "none" : untilPhrase(s.nextChargeAt, now)}</dd>
        </div>
      </dl>
      {plan && (
        <div className="mt-4 text-small">
          <p className="text-caption text-muted">Paid to</p>
          <Id value={plan.payout} />
        </div>
      )}

      {s.charges.length > 0 && (
        <details className="mt-4 group">
          <summary className="flex min-h-11 cursor-pointer items-center text-small text-accent">Charges ({s.charges.length})</summary>
          <ol className="mt-1 divide-y divide-line text-small">
            {s.charges.map((c) => (
              <li key={`${c.period}-${c.txHash}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="tnum">
                  Period {c.period}: {formatAmount(c.amount)} {sym}
                </span>
                <a href={txUrl(c.txHash)} target="_blank" rel="noreferrer noopener" className="tnum text-caption underline decoration-line-strong underline-offset-3">
                  {new Date(c.at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                </a>
              </li>
            ))}
          </ol>
        </details>
      )}

      {canAct && !ended && !tx.receipt && (
        <div className="mt-5 border-t border-line pt-4">
          {!open ? (
            <Button variant="tonal" onClick={() => setOpen(true)}>
              Cancel this subscription
            </Button>
          ) : (
            <div>
              <p className="max-w-[60ch] text-small">
                Cancelling stops every future charge and removes what this subscription could still take from your allowance, in the same call. Periods already paid stay paid. It cannot be undone; subscribe again to restart.
              </p>
              <div className="mt-3 flex flex-wrap items-start gap-3">
                <HoldButton tone="danger" busy={tx.busy} onConfirm={() => (setBefore(s.allowance), void tx.run("Subscription cancelled", (on) => chain().then((c) => c.cancel({ caller: account, subscriptionId: BigInt(s.id) }, on))))}>
                  Hold to cancel
                </HoldButton>
                <Button variant="quiet" onClick={() => setOpen(false)} disabled={Boolean(tx.busy)}>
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
        </div>
      )}
      {tx.receipt && (
        <div className="mt-5">
          <Receipt title={`Subscription ${s.id} is cancelled`} hash={tx.receipt.hash} ledger={tx.receipt.ledger}>
            <p>
              What it could still take: <span className="tnum">{formatAmount(before)}</span> → <span className="tnum">0.00</span> {sym}. A later charge is refused with #4 SubscriptionCancelled.
            </p>
          </Receipt>
        </div>
      )}
    </article>
  );
}
