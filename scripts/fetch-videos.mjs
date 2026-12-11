// Downloads one short YouTube reference clip per exercise with yt-dlp.
// Every file must stay under 100 MB (GitHub hard limit).
// Usage: node scripts/fetch-videos.mjs [--only=slug] [--limit=3]
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const VIDEO_DIR = path.join(ROOT, "public", "videos");
const POSTER_DIR = path.join(VIDEO_DIR, "posters");
const TMP_DIR = path.join(ROOT, "data", "video-tmp");
const MANIFEST = path.join(ROOT, "lib", "video-manifest.json");
const MAX_BYTES = 100 * 1024 * 1024;
const FETCH_LIMIT = 90 * 1024 * 1024;
const MAX_DURATION = 900;

const args = process.argv.slice(2);
const only = args
  .filter((arg) => arg.startsWith("--only="))
  .flatMap((arg) => arg.split("=")[1].split(","))
  .filter(Boolean);
const limit = Number(args.find((arg) => arg.startsWith("--limit="))?.split("=")[1] ?? 0);
const redo = args.includes("--redo");

// Better search text for clips whose first pick was not the right movement.
const QUERY_OVERRIDES = {
  "band-row": "resistance band row proper form standing",
  "band-pull-apart": "resistance band pull apart exercise proper form upper back",
  "face-pull": "cable face pull proper form rear delts tutorial",
  "wall-slides": "wall slides shoulder exercise proper form",
};

const TRUSTED = [
  "jeff nippard", "renaissance periodization", "squat university", "athlean", "jeremy ethier",
  "built with science", "scott herman", "buff dudes", "mind pump", "nasm", "ace fitness",
  "mayo clinic", "cleveland clinic", "physiopedia", "hybrid calisthenics", "calisthenicmovement",
  "andi fitness", "bob and brad", "e3 rehab", "precision movement", "gmb fitness",
  "red delta project", "body project", "hasfit", "musclewiki", "stefan becker", "exrx",
  "physical therapy", "puregym", "pure gym", "life fitness", "bowflex", "hammer strength",
  "technogym", "exercise library", "rehab science", "upright health", "tone and tighten",
  "well+good", "sweat", "nike training", "peloton", "silver sneakers", "virtual fitness",
];

const BAD = [
  "#shorts", "compilation", "reaction", "podcast", "vlog", "day in the life", "prank", "fail",
  "motivation", "asmr", "1 hour", "music", "tiktok", "movie", "game", "challenge", "1 rep max",
  "powerlifting meet", "vs ", "ripped", "shredded", "beast mode", "gym fail", "funny",
];

function normalize(text) {
  return String(text ?? "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

function loadExercises() {
  const source = fs.readFileSync(path.join(ROOT, "lib", "exercises.ts"), "utf8");
  const blocks = [...source.matchAll(/slug: "([^"]+)"[\s\S]*?youtubeQuery: "([^"]+)"/g)];
  return blocks.map((match) => ({ slug: match[1], query: match[2] }));
}

function score(entry, exercise) {
  const title = normalize(entry.title);
  const channel = normalize(entry.channel);
  const duration = Number(entry.duration ?? 0);
  let value = 0;

  const words = normalize(exercise.query).split(" ").filter((word) => word.length > 2);
  const hits = words.filter((word) => title.includes(word)).length;
  if (hits / Math.max(words.length, 1) < 0.5) return -100;
  if (BAD.some((bad) => title.includes(bad))) return -100;
  if (duration && duration < 45) return -100;

  if (TRUSTED.some((name) => channel.includes(name))) value += 35;
  if (title.includes("how to")) value += 6;
  if (title.includes("proper form")) value += 8;
  if (title.includes("tutorial")) value += 6;
  if (title.includes("beginner")) value += 6;
  if (title.includes("technique")) value += 5;
  if (title.includes("form")) value += 3;
  if (title.includes("mistake") || title.includes("wrong")) value -= 8;
  if (title.includes("advanced")) value -= 10;
  if (title.includes("heavy")) value -= 10;
  if (duration > 600) value -= 6;
  if (duration > 0 && duration <= 420) value += 4;
  const views = Number(entry.view_count ?? 0);
  if (views > 1_000_000) value += 5;
  else if (views > 100_000) value += 3;
  return value;
}

function run(command, argv, options = {}) {
  return spawnSync(command, argv, { encoding: "utf8", maxBuffer: 128 * 1024 * 1024, ...options });
}

function ytSearch(query) {
  const result = run("yt-dlp", [
    "-J", "--flat-playlist", "--no-warnings", "--no-update", `ytsearch12:${query}`,
  ]);
  if (result.status !== 0) {
    console.error("  search failed:", (result.stderr || "").trim().split("\n").slice(-2).join(" "));
    return [];
  }
  try {
    return JSON.parse(result.stdout).entries ?? [];
  } catch {
    return [];
  }
}

function download(url, slug) {
  const output = path.join(TMP_DIR, `${slug}.%(ext)s`);
  const result = run("yt-dlp", [
    "--no-playlist", "--no-warnings", "--no-update", "--newline",
    "--max-filesize", String(FETCH_LIMIT),
    "-f", "18/bv*[height<=480]+ba/b[height<=480]/b",
    "--merge-output-format", "mp4",
    "--write-info-json",
    "-o", output,
    url,
  ]);
  if (result.status !== 0) {
    console.error("  download failed:", (result.stderr || result.stdout || "").trim().split("\n").slice(-2).join(" "));
    return null;
  }
  const files = fs.readdirSync(TMP_DIR);
  const mp4 = files.find((file) => file.startsWith(`${slug}.`) && file.endsWith(".mp4"));
  const infoFile = files.find((file) => file.startsWith(`${slug}.`) && file.endsWith(".info.json"));
  if (!mp4) {
    console.error("  no mp4 produced");
    return null;
  }
  const fullPath = path.join(TMP_DIR, mp4);
  const size = fs.statSync(fullPath).size;
  if (size > MAX_BYTES) {
    console.error(`  file too large (${(size / 1048576).toFixed(1)} MB), skipped`);
    fs.rmSync(fullPath, { force: true });
    return null;
  }
  const info = infoFile ? JSON.parse(fs.readFileSync(path.join(TMP_DIR, infoFile), "utf8")) : {};
  return { fullPath, size, info };
}

// Re-encode to H.264 so every browser can play it, and keep the file small.
function toH264(file) {
  const tmp = file.replace(/\.mp4$/, ".h264.mp4");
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
    console.error("  H.264 conversion failed, keeping the original file");
    fs.rmSync(tmp, { force: true });
    return fs.statSync(file).size;
  }
  const size = fs.statSync(tmp).size;
  fs.rmSync(file, { force: true });
  fs.renameSync(tmp, file);
  return size;
}

function savePoster(videoId, slug) {
  const posterPath = path.join(POSTER_DIR, `${slug}.jpg`);
  if (fs.existsSync(posterPath) && fs.statSync(posterPath).size > 1000) return true;
  const result = run("curl", [
    "-sSL", "--fail", "-o", posterPath, `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  ]);
  return result.status === 0 && fs.existsSync(posterPath) && fs.statSync(posterPath).size > 1000;
}

function readManifest() {
  try {
    const parsed = JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
    return parsed.videos ?? {};
  } catch {
    return {};
  }
}

function writeManifest(videos) {
  const sorted = Object.fromEntries(Object.entries(videos).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(
    MANIFEST,
    JSON.stringify({ generatedAt: new Date().toISOString(), videos: sorted }, null, 2) + "\n",
  );
}

function main() {
  fs.mkdirSync(VIDEO_DIR, { recursive: true });
  fs.mkdirSync(POSTER_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  const all = loadExercises();
  if (all.length === 0) {
    console.error("No exercises parsed from lib/exercises.ts");
    process.exit(1);
  }
  const videos = readManifest();
  const usedIds = new Set(Object.values(videos).map((video) => video.videoId));
  let targets = redo ? [...all] : all.filter((exercise) => !exercisesDone(videos, exercise.slug));
  if (only.length > 0) targets = targets.filter((exercise) => only.includes(exercise.slug));
  if (limit > 0) targets = targets.slice(0, limit);
  if (targets.length === 0) {
    console.log("All exercises already have a video.");
    return;
  }

  console.log(`Downloading ${targets.length} reference video(s)…`);

  for (const exercise of targets) {
    console.log(`\n▶ ${exercise.slug}`);
    const query = QUERY_OVERRIDES[exercise.slug] ?? exercise.query;
    const searchExercise = { ...exercise, query };
    const entries = ytSearch(query)
      .map((entry) => ({ entry, value: score(entry, searchExercise) }))
      .filter((item) => item.value > 0 && item.entry.id && !usedIds.has(item.entry.id))
      .sort((a, b) => b.value - a.value)
      .slice(0, 4);

    if (entries.length === 0) {
      console.error("  no suitable candidate found");
      continue;
    }

    for (const { entry, value } of entries) {
      const url = `https://www.youtube.com/watch?v=${entry.id}`;
      console.log(`  try: ${entry.title} [${entry.channel}] score ${value}`);
      const file = download(url, exercise.slug);
      if (!file) continue;

      const target = path.join(VIDEO_DIR, `${exercise.slug}.mp4`);
      fs.rmSync(target, { force: true });
      fs.copyFileSync(file.fullPath, target);
      const finalSize = toH264(target);
      const poster = savePoster(entry.id, exercise.slug);
      videos[exercise.slug] = {
        file: `/videos/${exercise.slug}.mp4`,
        poster: poster ? `/videos/posters/${exercise.slug}.jpg` : null,
        title: file.info.title || entry.title,
        channel: file.info.channel || entry.channel || "YouTube",
        videoId: entry.id,
        duration: Math.round(Number(file.info.duration ?? entry.duration ?? 0)),
        sizeMB: Number((finalSize / 1048576).toFixed(1)),
        sourceUrl: url,
        query,
      };
      usedIds.add(entry.id);
      for (const name of fs.readdirSync(TMP_DIR)) {
        if (name.startsWith(`${exercise.slug}.`)) fs.rmSync(path.join(TMP_DIR, name), { force: true });
      }
      writeManifest(videos);
      console.log(`  saved ${finalSize} bytes (${videos[exercise.slug].sizeMB} MB)`);
      break;
    }
  }

  writeManifest(videos);
  const total = Object.values(videos).reduce((sum, video) => sum + (video.sizeMB ?? 0), 0);
  console.log(`\nDone. ${Object.keys(videos).length} videos, ${total.toFixed(1)} MB total.`);
  fs.rmSync(TMP_DIR, { recursive: true, force: true });
}

function exercisesDone(videos, slug) {
  const video = videos[slug];
  if (!video) return false;
  return fs.existsSync(path.join(ROOT, "public", video.file.replace("/videos/", "videos/")));
}

main();
