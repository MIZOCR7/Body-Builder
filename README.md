# GYM COMPANION

A personal fitness companion for safe, steady strength training. Dark, fast, and built for a phone.
It keeps your progress, plays short reference videos, and answers questions with a built-in coach.

## What is inside

- **Dashboard** — today's workout, big start button, weekly schedule, totals, rest-day indicator, Gym/Home switch.
- **Workout plan** — Push, Pull, Legs & Core, each with a gym and a home version.
- **Workout tracker** — mark sets done, record reps and load, add a note, finish and save the session.
- **Exercise library** — 30 exercises with a video, form cues, mistakes, safety notes, and search plus filters.
- **Progress** — weekly bars, a 12-week grid, best reps per exercise, notes, and expandable session history.
- **Learn & safety** — warm-up, technique, breathing, recovery, sleep and food, progression, and pain signals.
- **Coach** — floating Gemini assistant with voice input and spoken answers. It reads your saved data.
- **Offline** — install it on the phone, save the videos, and train with no internet. Sets sync later.

## Start it

```bash
npm install
npm run dev
```

Open http://localhost:3000. To use another port:

```bash
npm run dev -- --hostname 127.0.0.1 --port 3100
```

Production build:

```bash
npm run build
npm start
```

## Your data

- **On your computer:** SQLite at `data/gym-companion.db`. The app creates it on the first run.
- **On Vercel:** Turso (hosted SQLite). Set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, and the app
  switches driver automatically. See [DEPLOY.md](DEPLOY.md).

Sessions are unique per date, day, and mode, so gym and home progress never mix.

## The coach

Set `GEMINI_API_KEY` in `.env.local` (or in Vercel). Get a key at
https://aistudio.google.com/apikey. New keys start with `AQ.`. The app uses `gemini-3.5-flash-lite`;
change it with `GEMINI_MODEL` if Google retires that name.

The coach receives a small snapshot of your real data: mode, schedule, streak, recent sessions, and
best reps. It answers in short sentences and follows the app safety rules.

> A key pasted into a chat is public. Replace it.

## Videos

Each exercise plays a short MP4. The list is `lib/video-manifest.json`.

- **Local (development):** files in `public/videos/`, downloaded with yt-dlp.
- **Hosted:** add URLs to `lib/video-links.json`, or set `NEXT_PUBLIC_VIDEO_BASE` to a folder of
  `<slug>.mp4` files. The 30 clips currently load from Dropbox direct links. Dropbox and R2 allow
  offline downloads; Google Drive allows online playback only.

MP4 files are ignored by git. Posters (`public/videos/posters/`) are committed.

### Offline on a phone

1. Open the site in Chrome (Android) or Safari (iPhone) and add it to the home screen.
2. Open the app once on Wi-Fi, then go to **Train** and tap **Save N videos for offline**.
3. The app now opens with no internet. Videos play from the phone, and sets save on the phone.
4. When the phone has internet again, the app sends the saved sets to the database.

The video host must allow downloads (CORS). Dropbox direct links, Cloudflare R2, Bunny, and
Backblaze B2 do. **Google Drive does not**, so clips there play online only. See
[DEPLOY.md](DEPLOY.md).

Download or refresh all clips:

```bash
node scripts/fetch-videos.mjs
```

One clip:

```bash
node scripts/fetch-videos.mjs --only=goblet-squat
```

The script needs `yt-dlp` and `ffmpeg` on your PATH. It refuses files above 100 MB, skips shorts and
compilations, and prefers beginner "proper form" tutorials. If a clip is missing, the app shows a
search link instead of a fake player.

> **Personal use:** the clips belong to their creators. Keep the repository private.

## Update exercises

1. Edit `lib/exercises.ts`: name, muscles, sets, reps, resistance, cues, mistakes, safety notes.
2. Add its clip with `node scripts/fetch-videos.mjs --only=<slug>`, or add a link in
   `lib/video-links.json`.
3. Run `npm run build`.

## Safety

The plan is beginner friendly: light resistance, 1–2 sets per exercise, no failure, no maximum lifts,
and rest days between sessions. Resistance exercises need an adult or a qualified coach with you.
The app gives general education, not medical advice.
