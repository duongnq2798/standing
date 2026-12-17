import markers from "./markers.json";
import voice from "./voice-durations.json";
import { lines, type SceneId } from "./script";

export const FPS = 30;
export const FADE = 12; // frames of crossfade between scenes
const VOICE_DELAY = 0.35; // seconds of picture before the narration starts

const at = (name: string) => {
  const m = markers.markers.find((x) => x.name === name);
  if (!m) throw new Error(`no marker ${name}`);
  return m.t;
};

/** A piece of the recording, played at `rate`. */
export type Clip = { from: number; to: number; rate: number; label?: string };

export type Scene = {
  id: SceneId;
  title?: string; // the chip over the footage
  clips: Clip[]; // empty for a card
  seconds: number;
  signed?: boolean; // a transaction is signed in this scene
};

// a page load shows a blank window for a moment: scenes end this long before the next page was opened
const LOAD = 0.9;

/** Fit a recording span into a scene: the narration plus a breath, never faster than maxRate. */
function fit(id: SceneId, from: number, to: number, maxRate: number, extra = 1.1): { clips: Clip[]; seconds: number } {
  const need = VOICE_DELAY + voice[id] + extra;
  const span = to - from;
  const rate = Math.min(maxRate, Math.max(0.75, span / need));
  return { clips: [{ from, to, rate }], seconds: span / rate };
}

const charge = (() => {
  // the wait for period 2 as a time-lapse, then the charge arriving at normal speed
  const waitFrom = at("merchant-waiting");
  const arrived = at("merchant-charged") - 1.2;
  const after = Math.min(at("merchant-charged") + 4.5, at("me-charged"));
  const fastSeconds = Math.max(voice.charge + VOICE_DELAY - 3.5, 6);
  const rate = (arrived - waitFrom) / fastSeconds;
  const clips: Clip[] = [
    { from: waitFrom, to: arrived, rate, label: `${Math.round(rate)}× time-lapse · waiting for period 2` },
    { from: arrived, to: after, rate: 1 },
  ];
  return { clips, seconds: fastSeconds + (after - arrived) };
})();

export const scenes: Scene[] = [
  { id: "intro", clips: [], seconds: VOICE_DELAY + voice.intro + 1.4 },
  { id: "landing", title: "The landing page", ...fit("landing", at("landing") + 0.5, at("merchant") - LOAD, 1.8) },
  { id: "merchant", title: "Merchant dashboard · read from the chain", ...fit("merchant", at("merchant") - 0.3, at("subscribe") - LOAD, 1.4) },
  { id: "subscribe", title: "Subscribe · plan 1, 1 XLM a minute", signed: true, ...fit("subscribe", at("subscribe") + 0.4, at("me") - 1.6, 1.5) },
  { id: "me", title: "My subscriptions", ...fit("me", at("me") - 0.2, at("me") + 4.2, 1, 0.6) },
  { id: "charge", title: "The keeper charges period 2", ...charge },
  { id: "cancel", title: "Cancel", signed: true, ...fit("cancel", at("me-charged") + 0.9, at("limits") - LOAD, 1.6) },
  { id: "limits", title: "Limits", ...fit("limits", at("limits") + 1.2, at("limits") + 8.6, 1.5) },
  { id: "explorer", title: "The cancel transaction on Stellar Expert", ...fit("explorer", at("explorer"), at("end"), 1.2, 1.5) },
  { id: "outro", clips: [], seconds: VOICE_DELAY + voice.outro + 4.2 },
];

export const sceneFrames = (s: Scene) => Math.round(s.seconds * FPS);
export const totalFrames = scenes.reduce((n, s) => n + sceneFrames(s), 0) - FADE * (scenes.length - 1);
export const voiceDelayFrames = Math.round(VOICE_DELAY * FPS);
export { lines, voice, markers };
