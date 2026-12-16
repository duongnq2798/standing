/**
 * The Stellar SDK and the contract client are the heaviest part of the app, so they load on intent: when a
 * transaction is about to be built, a plan is read straight from the contract, or a balance is checked.
 * Every screen that only reads comes from the indexer and never loads them.
 */
export type { Phase } from "./contract";
export const chain = () => import("./contract");
