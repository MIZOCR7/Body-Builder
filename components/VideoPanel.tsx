"use client";

import { useEffect, useState } from "react";
import { downloadVideo, getSavedVideo } from "@/lib/offline";
import { videoMeta, videoSrc } from "@/lib/videoSources";

function formatDuration(seconds: number) {
  if (!seconds) return "";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function VideoPanel({ slug, name }: { slug: string; name: string }) {
  const video = videoMeta(slug);
  const src = videoSrc(slug);
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState(0);
  const [broken, setBroken] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${name} proper form beginner tutorial`,
  )}`;

  useEffect(() => {
    let url: string | null = null;
    if (!src) return;
    void getSavedVideo(src).then((blob) => {
      if (!blob) return;
      url = URL.createObjectURL(blob);
      setBlobUrl(url);
      setSaved(true);
    });
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);

  async function save() {
    if (!src || saving) return;
    setSaving(true);
    setError(null);
    try {
      await downloadVideo(src, setProgress);
      const blob = await getSavedVideo(src);
      if (blob) setBlobUrl(URL.createObjectURL(blob));
      setSaved(true);
    } catch {
      setError("This host blocks downloads. Use a host that allows them (Cloudflare R2, Bunny).");
    } finally {
      setSaving(false);
    }
  }

  if (!src || (broken && !blobUrl)) {
    return (
      <div className="rounded-xl border border-line bg-panel2/70 p-4">
        <p className="text-sm font-medium">
          {broken ? "Video did not load" : "No video linked yet"}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Add a link in <code className="text-text">lib/video-links.json</code>, or open a search.
        </p>
        <a
          href={searchUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-ghost btn-sm mt-3"
        >
          Search YouTube
        </a>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="relative aspect-video overflow-hidden rounded-xl border border-line bg-black">
        <video
          key={blobUrl ?? src}
          className="h-full w-full object-cover"
          controls
          playsInline
          preload="metadata"
          poster={video?.poster ?? undefined}
          onError={() => setBroken(true)}
        >
          <source src={blobUrl ?? src} type="video/mp4" />
          Your browser cannot play this video file.
        </video>
      </div>

      <div className="min-w-0">
        <p className="text-xs font-medium leading-snug text-text" title={video?.title}>
          {video?.title ?? name}
        </p>
        <p className="mt-0.5 text-[0.7rem] text-muted">
          {video?.channel ?? "Reference video"}
          {video?.duration ? ` · ${formatDuration(video.duration)}` : ""}
          {saved ? " · on this phone" : ""}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving || saved}
          className={`btn btn-sm ${saved ? "btn-ghost" : "btn-accent"}`}
        >
          {saved
            ? "✓ Offline"
            : saving
              ? `Saving ${Math.round(progress * 100)}%`
              : "Save offline"}
        </button>
        {video?.sourceUrl ? (
          <a
            href={video.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-ghost btn-sm"
          >
            Original
          </a>
        ) : null}
        <a href={searchUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
          More
        </a>
      </div>
      {error && <p className="text-[0.68rem] leading-snug text-ember">{error}</p>}
    </div>
  );
}
