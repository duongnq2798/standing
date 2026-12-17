import { Audio, Video } from "@remotion/media";
import { loadFont } from "@remotion/fonts";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import {
  AbsoluteFill,
  Easing,
  Sequence,
  Series,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { FADE, FPS, lines, markers, sceneFrames, scenes, totalFrames, voice, voiceDelayFrames, type Scene } from "./timeline";

loadFont({ family: "Host Grotesk", url: staticFile("fonts/host-grotesk-latin-wght.woff2"), weight: "300 800" });
loadFont({ family: "JetBrains Mono", url: staticFile("fonts/jetbrains-mono-latin-wght.woff2"), weight: "100 800" });

const INK = "#111111";
const MUTED = "#5b5d62";
const ACCENT = "#1a4be0";
const SANS = "'Host Grotesk', system-ui, sans-serif";
const MONO = "'JetBrains Mono', ui-monospace, monospace";
const CONTRACT = "CAYUZGTEJIRLSMCTDRTB57R7XYB4LXSSV74PNTBQLKINNTV7THD53WIV";

// the recording sits in a window: 1920x1200 footage at 0.7
const WIN = { left: 288, top: 104, width: 1344, height: 840 };

const ease = Easing.bezier(0.16, 1, 0.3, 1);
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export const Demo: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#f4f4f4", fontFamily: SANS, color: INK }}>
      <TransitionSeries>
        {scenes.flatMap((s, i) => [
          ...(i > 0
            ? [<TransitionSeries.Transition key={`t-${s.id}`} presentation={fade()} timing={linearTiming({ durationInFrames: FADE })} />]
            : []),
          <TransitionSeries.Sequence key={s.id} name={s.id} durationInFrames={sceneFrames(s)}>
            <SceneView scene={s} index={i} />
          </TransitionSeries.Sequence>,
        ])}
      </TransitionSeries>
      <Audio
        src={staticFile("music.mp3")}
        volume={(f) =>
          interpolate(f, [0, FPS * 1.5, durationInFrames - FPS * 4, durationInFrames], [0, 0.13, 0.13, 0], clamp)
        }
      />
    </AbsoluteFill>
  );
};

const SceneView: React.FC<{ scene: Scene; index: number }> = ({ scene, index }) => (
  <AbsoluteFill>
    {scene.id === "intro" ? <Intro /> : scene.id === "outro" ? <Outro /> : <Footage scene={scene} index={index} />}
    <Sequence from={voiceDelayFrames} layout="none">
      <Audio src={staticFile(`voice/${scene.id}.mp3`)} />
    </Sequence>
    {scene.clips.length > 0 && <Subtitles scene={scene} />}
  </AbsoluteFill>
);

const Background: React.FC = () => (
  <AbsoluteFill
    style={{
      background:
        "radial-gradient(60% 55% at 85% 0%, rgba(26,75,224,.10), transparent 70%), radial-gradient(50% 50% at 0% 100%, rgba(26,75,224,.06), transparent 70%), #f4f4f4",
    }}
  />
);

const Footage: React.FC<{ scene: Scene; index: number }> = ({ scene, index }) => {
  const frame = useCurrentFrame();
  const lapse = scene.clips.find((c) => c.label);
  const lapseFrames = lapse ? Math.round(((lapse.to - lapse.from) / lapse.rate) * FPS) : 0;
  return (
    <AbsoluteFill>
      <Background />
      {/* the chip row */}
      <div
        style={{
          position: "absolute",
          left: WIN.left,
          width: WIN.width,
          top: 40,
          height: 44,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          opacity: interpolate(frame, [0, 14], [0, 1], { ...clamp, easing: ease }),
          translate: interpolate(frame, [0, 14], ["0px 8px", "0px 0px"], { ...clamp, easing: ease }),
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 26, fontWeight: 560, whiteSpace: "nowrap" }}>
          <span style={{ fontFamily: MONO, fontSize: 20, color: ACCENT, fontWeight: 600 }}>{String(index).padStart(2, "0")}</span>
          {scene.title}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 20,
            whiteSpace: "nowrap",
            color: MUTED,
            background: "#fff",
            padding: "8px 16px",
            borderRadius: 999,
            boxShadow: "inset 0 0 0 1px #e2e3e6",
          }}
        >
          <span style={{ width: 9, height: 9, borderRadius: 9, background: "#1f8a4c" }} />
          {scene.signed
            ? "Testnet · signed by a test wallet in place of Varial (formerly Freighter)"
            : "Stellar testnet · recorded live, 17 December 2026"}
        </div>
      </div>
      {/* the window */}
      <div
        style={{
          position: "absolute",
          ...WIN,
          borderRadius: 16,
          overflow: "hidden",
          background: "#fff",
          boxShadow: "0 30px 70px -20px rgba(17,17,17,.28), 0 0 0 1px rgba(17,17,17,.08)",
        }}
      >
        <Series>
          {scene.clips.map((c, i) => (
            <Series.Sequence key={i} durationInFrames={Math.round(((c.to - c.from) / c.rate) * FPS)}>
              <Video
                src={staticFile("footage.mp4")}
                trimBefore={Math.round(c.from * FPS)}
                trimAfter={Math.round(c.to * FPS)}
                playbackRate={c.rate}
                muted
                style={{ width: WIN.width, height: WIN.height }}
              />
            </Series.Sequence>
          ))}
        </Series>
        {lapse && (
          <div
            style={{
              position: "absolute",
              right: 24,
              bottom: 24,
              background: "rgba(17,17,17,.86)",
              color: "#fff",
              fontSize: 22,
              padding: "10px 18px",
              borderRadius: 10,
              display: "flex",
              gap: 12,
              alignItems: "center",
              opacity: interpolate(frame, [6, 16, lapseFrames - 8, lapseFrames], [0, 1, 1, 0], clamp),
            }}
          >
            <span style={{ fontFamily: MONO, fontSize: 18 }}>▶▶</span>
            {lapse.label}
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};

/** The narration as on-screen text, one sentence at a time, timed by its share of the line's characters. */
const Subtitles: React.FC<{ scene: Scene }> = ({ scene }) => {
  const frame = useCurrentFrame() - voiceDelayFrames;
  const text = lines[scene.id];
  const parts = text.match(/[^.:;]+[.:;]?/g)!.map((p) => p.trim()).filter(Boolean);
  const total = voice[scene.id] * FPS;
  const chars = parts.reduce((n, p) => n + p.length, 0);
  let start = 0;
  const timed = parts.map((p) => {
    const len = (p.length / chars) * total;
    const t = { p, start, end: start + len };
    start += len;
    return t;
  });
  const cur = timed.find((t) => frame >= t.start && frame < t.end) ?? (frame >= total && frame < total + 20 ? timed[timed.length - 1] : undefined);
  if (!cur) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: WIN.left,
        width: WIN.width,
        top: WIN.top + WIN.height + 22,
        textAlign: "center",
        fontSize: 32,
        lineHeight: 1.3,
        fontWeight: 450,
        color: INK,
        textWrap: "balance",
      }}
    >
      {cur.p}
    </div>
  );
};

const Logo: React.FC<{ size: number; grow?: number }> = ({ size, grow = 1 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={ACCENT}>
    <rect x="2" y="2.5" width={20 * grow} height="5.5" rx="2.75" />
    <rect x="2" y="9.25" width={14 * Math.min(1, grow * 1.15)} height="5.5" rx="2.75" />
    <rect x="2" y="16" width={8 * Math.min(1, grow * 1.3)} height="5.5" rx="2.75" />
  </svg>
);

const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const inAt = (s: number) => ({
    opacity: interpolate(frame, [s * fps, (s + 0.7) * fps], [0, 1], { ...clamp, easing: ease }),
    translate: interpolate(frame, [s * fps, (s + 0.7) * fps], ["0px 18px", "0px 0px"], { ...clamp, easing: ease }),
  });
  return (
    <AbsoluteFill style={{ background: "#fff", justifyContent: "center", paddingLeft: 200 }}>
      <AbsoluteFill
        style={{ background: "radial-gradient(50% 60% at 90% 10%, rgba(26,75,224,.12), transparent 70%)" }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 28, ...inAt(0.1) }}>
        <Logo size={112} grow={interpolate(frame, [0.1 * fps, 1.1 * fps], [0.25, 1], { ...clamp, easing: ease })} />
        <div style={{ fontSize: 150, fontWeight: 560, letterSpacing: "-0.03em" }}>Standing</div>
      </div>
      <div style={{ fontSize: 60, fontWeight: 450, marginTop: 34, letterSpacing: "-0.01em", ...inAt(0.6) }}>
        Recurring stablecoin billing on Stellar
      </div>
      <div style={{ display: "flex", gap: 16, marginTop: 40, ...inAt(1.1) }}>
        {["Non-custodial", "A cap the customer signs", "Cancel any time"].map((t) => (
          <span
            key={t}
            style={{ fontSize: 30, padding: "12px 24px", borderRadius: 999, background: "#f4f4f4", boxShadow: "inset 0 0 0 1px #e2e3e6" }}
          >
            {t}
          </span>
        ))}
      </div>
      <div style={{ position: "absolute", left: 200, bottom: 110, fontSize: 26, color: MUTED, ...inAt(1.6) }}>
        Product demo · every transaction on Stellar testnet · Stellar Hacks: Full Orbit 2026
      </div>
    </AbsoluteFill>
  );
};

const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const inAt = (s: number) => ({
    opacity: interpolate(frame, [s * fps, (s + 0.7) * fps], [0, 1], { ...clamp, easing: ease }),
    translate: interpolate(frame, [s * fps, (s + 0.7) * fps], ["0px 18px", "0px 0px"], { ...clamp, easing: ease }),
  });
  const rows: [string, string][] = [
    ["Try it", "standing-billing.vercel.app"],
    ["Code", "github.com/duongnq2798/standing · MIT"],
    ["Contract", `${CONTRACT.slice(0, 8)}…${CONTRACT.slice(-6)}`],
  ];
  return (
    <AbsoluteFill style={{ background: "#fff", justifyContent: "center", paddingLeft: 200 }}>
      <AbsoluteFill
        style={{ background: "radial-gradient(50% 60% at 90% 10%, rgba(26,75,224,.12), transparent 70%)" }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 24, ...inAt(0.1) }}>
        <Logo size={88} />
        <div style={{ fontSize: 112, fontWeight: 560, letterSpacing: "-0.03em" }}>Standing</div>
      </div>
      <div style={{ marginTop: 56, display: "grid", gridTemplateColumns: "220px auto", rowGap: 22 }}>
        {rows.map(([k, v], i) => (
          <div key={k} style={{ display: "contents" }}>
            <div style={{ fontSize: 34, color: MUTED, ...inAt(0.5 + i * 0.25) }}>{k}</div>
            <div style={{ fontSize: k === "Contract" ? 36 : 40, fontWeight: 500, fontFamily: k === "Contract" ? MONO : SANS, ...inAt(0.5 + i * 0.25) }}>
              {v}
              {k === "Contract" && <span style={{ fontFamily: SANS, fontSize: 34, color: MUTED, fontWeight: 400 }}> · Stellar testnet</span>}
            </div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", left: 200, bottom: 110, fontSize: 26, color: MUTED, ...inAt(1.5) }}>
        Testnet only: the tokens have no value and the contract is not audited. Subscription {markers.subscription} was made for this recording.
      </div>
    </AbsoluteFill>
  );
};

export const DEMO_FRAMES = totalFrames;
