// The narration, one line per scene. Every claim here is shown on screen in the same scene, or is in the
// README with a test or a testnet transaction behind it.
export const VOICE_ID = "cjVigY5qzO86Huf0OWal"; // ElevenLabs "Eric - Smooth, Trustworthy"

export const lines = {
  intro:
    "This is Standing: recurring billing for stablecoins on Stellar. The customer signs a cap, a Soroban contract enforces it, and nobody ever holds the money.",
  landing:
    "A merchant publishes a plan once. Its price, period, token and payout address can never change after that. A new price needs a new plan, and each customer opts in again.",
  merchant:
    "The merchant dashboard reads everything from the chain: the plans, the subscribers, what has been collected, and what is due right now.",
  subscribe:
    "A customer chooses how many periods to allow, and sees the most this can ever take before signing. One signature approves that cap and pays period one. The receipt shows the transaction hash and the ledger.",
  me: "In My subscriptions, the customer sees what has been paid, and what can still be taken.",
  charge:
    "When the next period starts, nobody presses anything. The keeper sends the charge. Any account could; the contract decides whether it is due. It arrives live on the merchant's feed.",
  cancel:
    "Cancelling takes effect in the same transaction. What this subscription could still take drops to zero, and any later charge is refused by the contract.",
  limits:
    "Standing runs on testnet and has not been audited. The limits page says plainly what the contract does not promise.",
  explorer: "Every step you just saw is a real Stellar testnet transaction, and you can check each one yourself.",
  outro: "Standing. Open source, and live on Stellar testnet.",
} as const;

export type SceneId = keyof typeof lines;
