"use client";

import { useState } from "react";
import manifest from "@/lib/video-manifest.json";
import links from "@/lib/video-links.json";

type VideoEntry = {
  file: string;
  poster: string | null;
  title: string;
  channel: string;
  videoId: string;
  duration: number;
  sizeMB: number;
  sourceUrl: string;
  query: string;
};

const videos = (manifest as { videos: Record<string, VideoEntry> }).videos ?? {};
const external = links as Record<string, unknown>;

/** Turn a normal Google Drive share link into a direct stream link. */
function resolveLink(url: string) {
  const match = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (match) return `https://drive.google.com/uc?export=download&id=${match[1]}`;
  return url;
}

function formatDuration(seconds: number) {
  if (!seconds) return "";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export function VideoPanel({ slug, name }: { slug: string; name: string }) {
  const [broken, setBroken] = useState(false);
  const video = videos[slug];
  const base = process.env.NEXT_PUBLIC_VIDEO_BASE;
  const custom = typeof external[slug] === "string" ? resolveLink(external[slug] as string) : null;
  const src = custom ?? (base ? `${base.replace(/\/$/, "")}/${slug}.mp4` : video?.file);
  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    `${name} proper form beginner tutorial`,
  )}`;

  if (!src || broken) {
    return (
      <div className="rounded-xl border border-line bg-panel2/70 p-4">
        <p className="text-sm font-medium">{broken ? "Video did not load" : "No video linked yet"}</p>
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
          className="h-full w-full object-cover"
          controls
          playsInline
          preload="metadata"
          poster={video?.poster ?? undefined}
          onError={() => setBroken(true)}
        >
          <source src={src} type="video/mp4" />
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
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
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
          More tutorials
        </a>
      </div>
    </div>
  );
}
