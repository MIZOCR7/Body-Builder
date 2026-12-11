# Put Gym Companion on Vercel (use it on your phone)

The phone needs a hosted app and a hosted database. A local SQLite file does not work on Vercel,
because Vercel deletes the file system on every deploy. The app already supports both drivers:

- **On your computer:** `data/gym-companion.db` (no setup).
- **On Vercel:** Turso, a hosted SQLite database. Set two environment variables and it switches
  automatically.

## 1. Make the database (Turso, free tier)

1. Open https://turso.tech and sign in with GitHub.
2. Create a database, for example `gym-companion`.
3. Open the database and copy:
   - the **Database URL**, which starts with `libsql://`
   - a **token** (create one under "Tokens")
4. Keep both values ready for step 3.

The app creates the tables on the first request. Nothing else to run.

## 2. Put the code on GitHub

```bash
git add .
git commit -m "Gym Companion"
git push
```

The repository is `https://github.com/MIZOCR7/Body-Builder`.

`.gitignore` keeps `data/`, `.env.local`, and the MP4 files out of git. Keep the repository
**private**, because the clips belong to their creators.

## 3. Import the repo in Vercel

1. Open https://vercel.com/new and pick the repository.
2. Framework: Next.js (detected).
3. Add these environment variables (Settings → Environment Variables):

| Name | Value |
| --- | --- |
| `GEMINI_API_KEY` | your key from https://aistudio.google.com/apikey |
| `TURSO_DATABASE_URL` | `libsql://...` from step 1 |
| `TURSO_AUTH_TOKEN` | the token from step 1 |
| `NEXT_PUBLIC_VIDEO_BASE` | optional, see step 4 |

4. Deploy. Open the `.vercel.app` link on your phone and use **Add to Home Screen**.

## 4. Video hosting (needed for offline)

The MP4 files are too large for a normal GitHub repo, so they are not committed.

**Dropbox works.** The app uses direct file links, which allow playback and offline downloads. The
links are already in `lib/video-links.json` (30 clips from your folder). If you add or replace a
clip:

1. Upload it to the shared folder, name it `<slug>.mp4`.
2. In Dropbox, copy the file's own link (Share → Copy link). It looks like
   `https://www.dropbox.com/scl/fo/<folder>/<fileId>/<name>.mp4?rlkey=<key>&dl=0`.
3. Replace `www.dropbox.com` with `dl.dropboxusercontent.com` and delete `&dl=0`.
4. Put that URL in `lib/video-links.json` under the slug.

A folder link alone is not enough. Each video needs its own direct link.

**Cloudflare R2 is another option.** It is free for 10 GB and does not charge for downloads.

1. Create an R2 bucket, for example `gym-videos`.
2. Upload every MP4 to the root of the bucket (names must stay `<slug>.mp4`).
3. Turn on public access (Settings → Public access, or a custom domain).
4. Add a CORS rule on the bucket:
   - Allowed origins: `*`
   - Allowed methods: `GET`
   - Allowed headers: `*`
5. In Vercel set `NEXT_PUBLIC_VIDEO_BASE` to the public URL, for example
   `https://videos.example.com`.

Bunny Storage and Backblaze B2 work the same way: public bucket, CORS on, base URL in the variable.

**Google Drive does not work for offline saving.** Playback works while online, but Drive blocks the
download request the app needs to store a clip on your phone. Dropbox direct links do not have this
problem.

## 5. Offline mode (no internet in the gym)

The app is a PWA. It saves the pages, the videos, and your sets on the phone.

1. On the phone, open the Vercel link in Chrome (Android) or Safari (iPhone).
2. Add it to the home screen:
   - Android Chrome: menu → **Add to Home screen** → **Install**.
   - iPhone Safari: Share → **Add to Home Screen**.
3. Open the installed app once on Wi-Fi.
4. Go to **Train** → **Save N videos for offline**. Keep the tab open. It takes a few minutes.
5. Turn on airplane mode and check: the plan, the videos, and the set buttons must still work.

After that, open the app in the gym with no signal. Mark your sets. They are stored on the phone.
When you are back online, the app sends them to the database automatically.

Notes:
- Pages you have opened are saved. Open all 3 days once if you want them all ready.
- The phone may remove old offline files if storage is low. Saving the videos again fixes it.
- A private/incognito tab cannot store videos offline.

## 6. The coach

The floating **Coach** button answers questions in text and voice. Voice output uses the phone's
speech engine. Voice input needs Chrome or Safari; Firefox shows a text-only fallback.

The coach reads your saved sessions, streak, schedule, and best reps. It never asks for body weight
or photos.

**Important:** the key you pasted in chat is now public. Delete it and make a new one at
https://aistudio.google.com/apikey. New keys start with `AQ.`; both `AQ.` and `AIza` keys work. Keep
the key in Vercel and in `.env.local` only; never commit it.

**If the coach says the key has no free tier:** the key is valid, but its Google Cloud project has
no free Gemini tier. Fix one of these:

- Turn on billing for the project at https://aistudio.google.com/billing (Gemini 2.5 Flash is cheap).
- Create a key in a project that still has the free tier and use that key.

The app uses `gemini-3.5-flash-lite`. Google retires old model names for new keys. If you see
"model is no longer available", set `GEMINI_MODEL` to a current name.

## 7. Check after deploy

- Open `/`, `/workout`, `/library`, `/progress`, `/learn`.
- Mark one set done and reload. The set must still be there.
- Open the app in airplane mode after saving videos. Videos and set buttons must work.
- Ask the coach "How did my week go?". It must mention your real numbers (internet needed).
