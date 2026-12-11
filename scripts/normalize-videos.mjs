// Converts every reference clip to H.264 MP4 (max 480p, 30 fps).
// H.264 plays in every modern browser. Lower bitrate keeps the repo light.
// Usage: node scripts/normalize-videos.mjs [--only=slug]
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const VIDEO_DIR = path.join(ROOT, "public", "videos");
const MANIFEST = path.join(ROOT, "lib", "video-manifest.json");
const only = process.argv.find((arg) => arg.startsWith("--only="))?.split("=")[1];

function run(command, args) {
  return spawnSync(command, args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
}

function codecOf(file) {
  const result = run("ffprobe", [
    "-v", "error", "-select_streams", "v:0",
    "-show_entries", "stream=codec_name",
    "-of", "csv=p=0", file,
  ]);
  return (result.stdout || "").trim();
}

function normalize(file) {
  const tmp = file.replace(/\.mp4$/, ".tmp.mp4");
  const result = run("ffmpeg", [
    "-y", "-hide_banner", "-loglevel", "error",
    "-i", file,
    "-vf", "scale=-2:min(480\\,ih)",
    "-r", "30",
    "-c:v", "libx264",
    "-preset", "veryfast",
    "-crf", "27",
    "-pix_fmt", "yuv420p",
    "-c:a", "aac",
    "-b:a", "96k",
    "-movflags", "+faststart",
    tmp,
  ]);
  if (result.status !== 0 || !fs.existsSync(tmp) || fs.statSync(tmp).size < 10000) {
    console.error(`  ffmpeg failed: ${(result.stderr || "").trim().split("\n").slice(-2).join(" ")}`);
    fs.rmSync(tmp, { force: true });
    return null;
  }
  const size = fs.statSync(tmp).size;
  fs.rmSync(file, { force: true });
  fs.renameSync(tmp, file);
  return size;
}

function main() {
  let manifest = { videos: {} };
  try {
    manifest = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  } catch {
    // manifest will be written only if it exists
  }

  const files = fs
    .readdirSync(VIDEO_DIR)
    .filter((name) => name.endsWith(".mp4") && !name.endsWith(".tmp.mp4"))
    .filter((name) => !only || name === `${only}.mp4`)
    .map((name) => path.join(VIDEO_DIR, name));

  let converted = 0;
  for (const file of files) {
    const slug = path.basename(file, ".mp4");
    const codec = codecOf(file);
    if (codec === "h264") {
      console.log(`✓ ${slug} already H.264`);
      continue;
    }
    console.log(`▶ ${slug} (${codec || "unknown"}) → H.264`);
    const size = normalize(file);
    if (!size) continue;
    converted += 1;
    if (manifest.videos[slug]) {
      manifest.videos[slug].sizeMB = Number((size / 1048576).toFixed(1));
    }
    console.log(`  done: ${(size / 1048576).toFixed(1)} MB`);
  }

  if (fs.existsSync(MANIFEST) && manifest.videos) {
    fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  }
  const total = fs
    .readdirSync(VIDEO_DIR)
    .filter((name) => name.endsWith(".mp4"))
    .reduce((sum, name) => sum + fs.statSync(path.join(VIDEO_DIR, name)).size, 0);
  console.log(`\n${converted} converted. Total video size: ${(total / 1048576).toFixed(1)} MB.`);
}

main();
