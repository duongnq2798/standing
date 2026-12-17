// Turns a recording made by apps/web/e2e/record-demo.spec.ts into public/footage.mp4 (30 fps, each screencast
// frame held until the next one) and copies its scene markers to src/markers.json.
//   node scripts/frames-to-mp4.mjs <RECORD_DIR>
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const dir = resolve(process.argv[2] ?? "");
const rec = JSON.parse(readFileSync(join(dir, "markers.json"), "utf8"));
const fr = rec.frames;
const end = rec.markers.find((m) => m.name === "end").t;
const lines = ["ffconcat version 1.0"];
fr.forEach((f, i) => {
  const next = i + 1 < fr.length ? fr[i + 1].t : end;
  lines.push(`file 'frames/${f.file}'`, `duration ${Math.max(next - f.t, 0.001).toFixed(4)}`);
});
lines.push(`file 'frames/${fr[fr.length - 1].file}'`);
writeFileSync(join(dir, "list.ffconcat"), lines.join("\n"));

execFileSync(
  "ffmpeg",
  ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", join(dir, "list.ffconcat"),
    "-vf", "fps=30,scale=1920:1200:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-crf", "14", "-preset", "slow",
    "-g", "15", "-movflags", "+faststart", "public/footage.mp4"],
  { stdio: "inherit" },
);
const { frames, ...rest } = rec;
writeFileSync("src/markers.json", JSON.stringify({ ...rest, duration: end }, null, 1) + "\n");
console.log(`footage ${end.toFixed(1)} s, ${frames.length} frames`);
