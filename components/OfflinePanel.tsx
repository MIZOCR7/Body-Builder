"use client";

import { useEffect, useState } from "react";
import {
  downloadVideo,
  requestPersistentStorage,
  savedVideoUrls,
  storageEstimate,
} from "@/lib/offline";
import { VIDEO_SLUGS, videoSrc } from "@/lib/videoSources";

const PAGES = [
  "/workout",
  "/workout/1?mode=gym",
  "/workout/2?mode=gym",
  "/workout/3?mode=gym",
  "/workout/1?mode=home",
  "/workout/2?mode=home",
  "/workout/3?mode=home",
  "/library",
  "/progress",
  "/learn",
];

export function OfflinePanel({ compact = false }: { compact?: boolean }) {
  const [saved, setSaved] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [usage, setUsage] = useState(0);

  useEffect(() => {
    void savedVideoUrls().then(setSaved);
    void storageEstimate().then((value) => setUsage(value.usage));
  }, []);

  const missing = VIDEO_SLUGS.filter((slug) => {
    const src = videoSrc(slug);
    return src ? !saved.includes(src) : false;
  });

  async function downloadAll() {
    setBusy(true);
    setError(null);
    setDone(false);
    await requestPersistentStorage();
    const targets = VIDEO_SLUGS.map((slug) => ({ slug, src: videoSrc(slug) })).filter(
      (item): item is { slug: string; src: string } => Boolean(item.src),
    );

    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      if (saved.includes(target.src)) continue;
      setIndex(i + 1);
      setProgress(0);
      try {
        await downloadVideo(target.src, setProgress);
        setSaved((list) => [...list, target.src]);
      } catch {
        setError(
          "One video could not download. Google Drive blocks downloads. Use a host that allows them (Cloudflare R2, Bunny, or your own server).",
        );
        break;
      }
    }

    try {
      const cache = await caches.open("gc-shell-v2");
      await Promise.all(PAGES.map((url) => cache.add(url).catch(() => undefined)));
    } catch {
      // Pages will cache as you open them.
    }

    setUsage((await storageEstimate()).usage);
    setBusy(false);
    setDone(true);
  }

  const percent = VIDEO_SLUGS.length ? Math.round((saved.length / VIDEO_SLUGS.length) * 100) : 0;
  const mb = (usage / (1024 * 1024)).toFixed(0);

  return (
    <section className={`card ${compact ? "p-3.5" : "p-4 sm:p-5"}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Work without internet</p>
          <p className="mt-1 text-sm font-medium">
            {saved.length} of {VIDEO_SLUGS.length} videos on this phone
          </p>
          <p className="mt-0.5 text-[0.7rem] text-muted">
            {saved.length > 0 ? `${mb} MB used · pages saved too` : "Pages saved. No videos yet."}
          </p>
        </div>
        <span className="chip chip-accent">{percent}%</span>
      </div>

      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/10">
        <div className="h-full bg-accent transition-all" style={{ width: `${percent}%` }} />
      </div>

      {busy && (
        <p className="mt-2 text-[0.72rem] text-muted">
          Saving video {index} · {Math.round(progress * 100)}%
        </p>
      )}
      {done && !busy && (
        <p className="mt-2 text-[0.72rem] text-accent">
          Ready. Open the app in the gym with no internet: videos and sets work.
        </p>
      )}
      {error && <p className="mt-2 text-[0.72rem] text-ember">{error}</p>}

      <button
        type="button"
        onClick={downloadAll}
        disabled={busy || missing.length === 0}
        className="btn btn-accent btn-sm mt-2.5 w-full"
      >
        {busy
          ? "Downloading…"
          : missing.length === 0
            ? "All videos saved"
            : `Save ${missing.length} videos for offline`}
      </button>
      <p className="mt-1.5 text-[0.65rem] leading-snug text-muted">
        Keep this tab open while it downloads. Use Wi-Fi. On iPhone, add the site to your Home Screen
        first.
      </p>
    </section>
  );
}
