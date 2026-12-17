// Generates the narration (one MP3 per scene) and the music bed with ElevenLabs.
//   ELEVENLABS_API_KEY=... node scripts/generate-audio.mjs [--music]
// The key is read from the environment only; it is never written to disk by this script.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";

const key = process.env.ELEVENLABS_API_KEY;
if (!key) throw new Error("ELEVENLABS_API_KEY is not set");

const src = readFileSync(new URL("../src/script.ts", import.meta.url), "utf8");
const voice = src.match(/VOICE_ID = "([^"]+)"/)[1];
const lines = Object.fromEntries(
  [...src.matchAll(/^\s+(\w+):\s*\n?\s*"([^"]+)",?$/gm)].map((m) => [m[1], m[2]]),
);
mkdirSync("public/voice", { recursive: true });

for (const [id, text] of Object.entries(lines)) {
  const out = `public/voice/${id}.mp3`;
  if (existsSync(out) && !process.argv.includes("--force")) continue;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_192`, {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json", Accept: "audio/mpeg" },
    body: JSON.stringify({
      text,
      model_id: "eleven_multilingual_v2",
      voice_settings: { stability: 0.55, similarity_boost: 0.8, style: 0.15, use_speaker_boost: true },
    }),
  });
  if (!res.ok) throw new Error(`${id}: ${res.status} ${await res.text()}`);
  writeFileSync(out, Buffer.from(await res.arrayBuffer()));
  console.log(`voice ${id}`);
}

if (process.argv.includes("--music")) {
  const res = await fetch("https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192", {
    method: "POST",
    headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      prompt:
        "Calm, confident instrumental background for a fintech product demo. Soft analog synth pads, warm felt piano, light minimal electronic pulse at 92 BPM, no drums fills, no vocals. Steady, understated, trustworthy; gentle build in the first 10 seconds and a soft resolved ending.",
      music_length_ms: 180000,
      force_instrumental: true,
    }),
  });
  if (!res.ok) throw new Error(`music: ${res.status} ${await res.text()}`);
  writeFileSync("public/music.mp3", Buffer.from(await res.arrayBuffer()));
  console.log("music");
}

// Durations for the composition's timeline.
const { execFileSync } = await import("node:child_process");
const durations = Object.fromEntries(
  Object.keys(lines).map((id) => [
    id,
    Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", `public/voice/${id}.mp3`]).toString().trim()),
  ]),
);
writeFileSync("src/voice-durations.json", JSON.stringify(durations, null, 1) + "\n");
console.log(durations);
