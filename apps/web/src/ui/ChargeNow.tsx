import type { Plan, Subscription } from "../lib/api";
import { chain } from "../lib/chain";
import { formatAmount, tokenLabel } from "../lib/format";
import { connect, useSession } from "../lib/session";
import { useTx } from "../lib/tx";
import { Button } from "./Button";
import { Receipt } from "./Receipt";
import { ErrorBox } from "./States";

/**
 * A due charge, sent from whichever account is connected. Any account may send it: the sender pays the
 * network fee and the contract moves one period from the subscriber to the plan's payout address.
 */
export function ChargeNow({ s, plan }: { s: Subscription; plan: Plan | undefined }) {
  const { address, connecting } = useSession();
  const tx = useTx<boolean>();
  const sym = plan ? tokenLabel(plan.token) : "";

  if (tx.receipt) {
    const paid = tx.receipt.result;
    return (
      <div className="mt-4">
        <Receipt title={paid ? `Period ${s.periodsPaid + 1} of subscription ${s.id} is paid` : `The charge on subscription ${s.id} did not go through`} hash={tx.receipt.hash} ledger={tx.receipt.ledger}>
          {paid ? (
            <p>
              {plan ? `${formatAmount(plan.amount)} ${sym}` : "One period"} moved from the subscriber to the plan's payout address. Your account paid only the network fee.
            </p>
          ) : (
            <p>The subscriber's balance or allowance did not cover it, so the contract marked the subscription past due. It can be retried after the waiting time.</p>
          )}
        </Receipt>
      </div>
    );
  }
  return (
    <div className="mt-4 rounded-sm bg-surface p-4">
      <p className="text-small">
        This period is due. Any account can send the charge: it pays only the network fee, and the contract checks the time, the cap and the allowance.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {address ? (
          <Button
            disabled={Boolean(tx.busy)}
            onClick={() => void tx.run("Charge sent", (on) => chain().then((c) => c.charge({ caller: address, subscriptionId: BigInt(s.id) }, on)))}
          >
            <span aria-live="polite">{tx.busy ?? "Send this charge"}</span>
          </Button>
        ) : (
          <Button onClick={() => void connect()} disabled={connecting}>
            Connect Freighter to send it
          </Button>
        )}
      </div>
      {tx.error && (
        <div className="mt-3">
          <ErrorBox error={tx.error} />
        </div>
      )}
    </div>
  );
}
