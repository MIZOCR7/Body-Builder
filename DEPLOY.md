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

## 4. Videos on your phone

The MP4 files are too large for a normal GitHub repo, so they are not committed. Pick one:

**Option A — Google Drive (what you asked for)**

1. Upload every MP4 to Drive.
2. Share each file: "Anyone with the link".
3. Copy the normal share link and add it to `lib/video-links.json`:

```json
{
  "push-up": "https://drive.google.com/file/d/FILE_ID/view?usp=sharing"
}
```

The app converts it to a direct link. Commit and push; Vercel redeploys.
Drive can hit a download limit on busy files. If a clip stops playing, use Option B.

**Option B — any static host (best for video)**

Upload the files to Cloudflare R2, Backblaze B2, or Bunny, then set one variable:

```
NEXT_PUBLIC_VIDEO_BASE=https://your-bucket.example.com/videos
```

The app loads `<base>/<slug>.mp4`, for example `.../videos/push-up.mp4`.

Until a link exists, the app shows a "Video did not load" card with a YouTube search button.

## 5. The coach

The floating **Coach** button answers questions in text and voice. Voice output uses the phone's
speech engine. Voice input needs Chrome or Safari; Firefox shows a text-only fallback.

The coach reads your saved sessions, streak, schedule, and best reps. It never asks for body weight
or photos.

**Important:** the key you pasted in chat is now public. Delete it and make a new one at
https://aistudio.google.com/apikey. Gemini keys start with `AIza`. Keep the new key in Vercel and in
`.env.local` only; never commit it.

## 6. Check after deploy

- Open `/`, `/workout`, `/library`, `/progress`, `/learn`.
- Mark one set done and reload. The set must still be there.
- Ask the coach "How did my week go?". It must mention your real numbers.
