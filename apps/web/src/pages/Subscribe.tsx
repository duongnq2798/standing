import { Minus, Plus } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import { chain } from "../lib/chain";
import { cap, formatAmount, periodPhrase, tokenLabel } from "../lib/format";
import { usePlan } from "../lib/plan";
import { connect, useSession } from "../lib/session";
import { useTx } from "../lib/tx";
import { Amount } from "../ui/Amount";
import { Button, ButtonLink } from "../ui/Button";
import { HoldButton } from "../ui/HoldButton";
import { Id } from "../ui/Id";
import { Meter } from "../ui/Meter";
import { Receipt } from "../ui/Receipt";
import { Empty, ErrorBox, Skeleton } from "../ui/States";

const MAX_CYCLES = 120;

export function Subscribe() {
  const params = useParams();
  const id = /^\d{1,19}$/.test(params.planId ?? "") ? BigInt(params.planId!) : null;
  if (id === null)
    return (
      <div className="wrap py-12">
        <Empty as="h2" title="This link has no plan number" action={<ButtonLink to="/subscribe/1">Open the demo plan</ButtonLink>}>
          A subscribe link ends with the plan's number, for example /app/subscribe/1.
        </Empty>
      </div>
    );
  return <SubscribeTo id={id} />;
}

function SubscribeTo({ id }: { id: bigint }) {
  const { plan, phase } = usePlan(id);
  const { address } = useSession();
  const [cycles, setCycles] = useState(12);
  const [balance, setBalance] = useState<bigint | null>(null);
  const tx = useTx<bigint>();

  useEffect(() => {
    if (!address || !plan) return setBalance(null);
    let live = true;
    void chain().then((c) => c.tokenBalance(plan.token, address)).then((b) => live && setBalance(b));
    return () => {
      live = false;
    };
  }, [address, plan, tx.receipt]);

  const price = plan ? BigInt(plan.amount) : 0n;
  const total = useMemo(() => cap(price, cycles), [price, cycles]);
  const sym = plan ? tokenLabel(plan.token) : "";

  if (phase === "loading")
    return (
      <div key="loading" className="wrap grid gap-8 py-12 lg:grid-cols-[1fr_28rem]" aria-busy="true">
        <div className="space-y-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-14 w-full max-w-xl" />
          <Skeleton className="h-5 w-72" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  if (phase === "missing" || !plan)
    return (
      <div className="wrap py-12">
        <Empty
          title={phase === "missing" ? `Plan ${id} does not exist` : "The plan could not be read"}
          action={phase === "missing" ? <ButtonLink to="/subscribe/1">Open the demo plan</ButtonLink> : <Button onClick={() => location.reload()}>Reload the page</Button>}
        >
          {phase === "missing" ? "The contract has no plan with this number. Check the link the merchant sent you." : "Neither the indexer nor the Stellar testnet RPC answered. Nothing was signed."}
        </Empty>
      </div>
    );

  const short = balance !== null && balance < price;
  const done = tx.receipt;

  return (
    // keyed apart from the placeholder, so the real layout mounts fresh instead of moving the placeholder's boxes
    <div key="plan" className="wrap grid gap-8 py-6 sm:py-10 lg:grid-cols-[minmax(0,1fr)_30rem] lg:grid-rows-[auto_1fr] lg:gap-x-16 lg:gap-y-10 lg:py-16">
      <div className="min-w-0 lg:col-start-1">
        <p className="text-small text-muted">Plan {plan.id} on Stellar testnet</p>
        <h1 className="mt-3 text-h1">
          <span className="tnum">{formatAmount(price)}</span> {sym} {periodPhrase(plan.period)}
        </h1>
        <p className="mt-3 max-w-[52ch] text-body text-muted sm:mt-4 sm:text-lead">
          You choose how many periods to allow. The contract can take one price per period, never more than the cap you sign, and you can cancel at any time.
        </p>
      </div>

      <section aria-labelledby="window-h" className="self-start rounded-md lg:col-start-2 lg:row-span-2 lg:row-start-1 bg-bg p-5 shadow-[0_24px_60px_-36px_rgb(17_17_17/0.45),inset_0_0_0_1px_var(--color-line)] sm:p-6">
        <h2 id="window-h" className="text-title">
          {done ? "You are subscribed" : "What you sign"}
        </h2>
        {!plan.active && !done && (
          <p className="mt-3 rounded-sm bg-due-bg px-3 py-2 text-small text-due">The merchant archived this plan, so it takes no new subscriptions.</p>
        )}

        <div className="mt-4 flex items-center justify-between gap-4">
          <label htmlFor="cycles" className="text-small">
            Periods you allow
          </label>
          <div className="flex items-center rounded-sm shadow-[inset_0_0_0_1px_var(--color-line-strong)]">
            <button type="button" aria-label="One period fewer" disabled={cycles <= 1 || Boolean(done) || Boolean(tx.busy)} onClick={() => setCycles((c) => Math.max(1, c - 1))} className="grid size-11 place-items-center disabled:opacity-40">
              <Minus size={16} strokeWidth={1.75} />
            </button>
            <input
              id="cycles"
              inputMode="numeric"
              value={cycles}
              disabled={Boolean(done) || Boolean(tx.busy)}
              onChange={(e) => {
                const n = Number(e.target.value.replace(/\D/g, ""));
                setCycles(Math.max(1, Math.min(MAX_CYCLES, n || 1)));
              }}
              className="tnum h-11 w-14 border-x border-line bg-transparent text-center text-body outline-none focus-visible:bg-accent-soft"
            />
            <button type="button" aria-label="One period more" disabled={cycles >= MAX_CYCLES || Boolean(done) || Boolean(tx.busy)} onClick={() => setCycles((c) => Math.min(MAX_CYCLES, c + 1))} className="grid size-11 place-items-center disabled:opacity-40">
              <Plus size={16} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        <div className="mt-4">
          <Meter cycles={cycles} paid={done ? 1 : 0} label={`${cycles} periods authorised${done ? ", the first one paid" : ""}`} />
          <p className="mt-2 text-caption text-muted">
            {done ? "Period 1 is paid. " : ""}
            {cycles} {cycles === 1 ? "period" : "periods"}, {periodPhrase(plan.period).replace("every ", "one per ")}
          </p>
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <p className="text-small text-muted">The most this can ever take</p>
          <p className="mt-1 text-h2">
            <Amount units={total} symbol={sym} />
          </p>
          {!done && (
            <p className="mt-2 text-small">
              Signing pays period 1 now: <span className="tnum">{formatAmount(price)}</span> {sym}.
            </p>
          )}
        </div>

        <div className="mt-5">
          {done ? (
            <Receipt
              title={`Subscription ${done.result.toString()} is active`}
              hash={done.hash}
              ledger={done.ledger}
              next={<ButtonLink to="/me" variant="tonal">See it in My subscriptions</ButtonLink>}
            >
              <p>
                You allowed {cycles} periods with a cap of <span className="tnum">{formatAmount(total)}</span> {sym}. Period 1 is paid to the merchant.
              </p>
            </Receipt>
          ) : !address ? (
            <Button className="w-full" onClick={() => void connect()}>
              Connect Freighter to subscribe
            </Button>
          ) : (
            <>
              {balance !== null && (
                <p className={`mb-3 text-small ${short ? "text-danger" : "text-muted"}`}>
                  Your balance: <span className="tnum">{formatAmount(balance)}</span> {sym}
                  {short ? `. That is less than the first period's ${formatAmount(price)} ${sym}.` : ""}
                </p>
              )}
              <HoldButton
                disabled={!plan.active || short}
                busy={tx.busy}
                onConfirm={() => void tx.run("Subscribed", (onPhase) => chain().then((c) => c.subscribe({ subscriber: address, planId: id, cycles }, onPhase)))}
              >
                Hold to subscribe
              </HoldButton>
            </>
          )}
          {tx.error && (
            <div className="mt-4">
              <ErrorBox error={tx.error} />
            </div>
          )}
          {!done && (
          <ul className="mt-5 space-y-1.5 text-small">
            <li>
              <span className="tnum">{formatAmount(price)}</span> {sym} is charged now, with your signature, for period 1.
            </li>
            <li>The rest is charged one period at a time, by anyone, only once each period starts.</li>
            <li>Cancel from My subscriptions; its share of the allowance is removed in the same call.</li>
          </ul>
          )}
          {!done && (
            <p className="mt-4 text-caption text-muted">
              Testnet only: the tokens have no value, and the contract has not been audited. You sign an allowance on the token for the billing contract; it can move at most one price per period, up to the cap above.
            </p>
          )}
        </div>
      </section>

      <div className="min-w-0 lg:col-start-1 lg:row-start-2">
        <h2 className="sr-only">The plan</h2>
        <dl className="grid max-w-xl gap-x-6 gap-y-4 text-small sm:grid-cols-[9rem_1fr]">
          <dt className="text-muted">Name, as written by the merchant</dt>
          <dd className="ledger min-w-0 break-words">{plan.name}</dd>
          <dt className="text-muted">Paid to</dt>
          <dd className="min-w-0">
            <Id value={plan.payout} />
          </dd>
          <dt className="text-muted">Token contract</dt>
          <dd className="min-w-0">
            <Id value={plan.token} />
          </dd>
          <dt className="text-muted">Price changes</dt>
          <dd>None possible. The contract has no call that edits a plan.</dd>
        </dl>
      </div>
    </div>
  );
}
