import { accountUrl, config } from "../lib/config";

const items: Array<[string, string]> = [
  ["Testnet only", "This build runs on Stellar testnet. Its tokens have no value. Nothing here has been tried with real money."],
  ["Not audited", "The billing contract has unit tests, an invariant test and a recorded testnet run. No third party has audited it."],
  ["The allowance expires", "Your signature sets a token allowance that ends about 170 days ahead, the furthest the network allows. It is shared by your subscriptions in that token. A subscription that runs longer stops charging when it ends, until you subscribe again."],
  ["Charges need someone to send them", "The contract never acts on its own. A charge happens when any account sends it once a period has started. A keeper sends them, and any account can send a due charge from the merchant dashboard. If no one does, the period is simply charged later."],
  ["The indexer can fall behind", "Lists and dashboards come from the keeper, which reads contract events. If it is down, the screens say so; the chain stays the source of truth, and every receipt links to it."],
  ["Your wallet can still revoke", "You can lower or remove the allowance in your wallet at any time. The next charge then fails, the subscription shows past due, and it is retried later. \"Can still take\" on your list is what a subscription may take under its cap, not the token's live allowance."],
  ["Prices are per plan, fixed", "A published plan cannot change its price, period, token or payout address. Merchants archive a plan and publish a new one instead."],
  ["Token support", "Publishing offers XLM and Circle's USDC on testnet. The contract accepts any Stellar asset contract; other tokens need their contract id added to the app."],
  ["What Standing can see", "No trackers, no cookies. The app keeps only the connected address in memory. Your keys stay in your wallet."],
];

export function Limits() {
  return (
    <div className="wrap py-10 sm:py-16">
      <h1 className="text-h1">Where the guarantees stop</h1>
      <p className="mt-4 max-w-[60ch] text-lead text-muted">
        The rules below are enforced by the billing contract, which anyone can read. This page lists what it does not promise.
      </p>
      <dl className="mt-10 grid max-w-4xl gap-x-12 gap-y-8 sm:grid-cols-2">
        {items.map(([t, d]) => (
          <div key={t}>
            <dt className="text-title">{t}</dt>
            <dd className="mt-2 text-muted">{d}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-12 text-small">
        Contract:{" "}
        <a className="ledger break-all text-caption underline decoration-line-strong underline-offset-3" href={accountUrl(config.contractId)} target="_blank" rel="noreferrer noopener">
          {config.contractId}
        </a>
      </p>
    </div>
  );
}
