import manifest from "./video-manifest.json";
import links from "./video-links.json";

export type VideoMeta = {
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

const videos = (manifest as { videos: Record<string, VideoMeta> }).videos ?? {};
const external = links as Record<string, unknown>;

/** Turn a normal Google Drive share link into a direct stream link. */
export function driveToDirect(url: string) {
  const match = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (match) return `https://drive.google.com/uc?export=download&id=${match[1]}`;
  return url;
}

export function videoMeta(slug: string): VideoMeta | undefined {
  return videos[slug];
}

/**
 * Where the clip comes from:
 *  1. a direct URL in lib/video-links.json
 *  2. NEXT_PUBLIC_VIDEO_BASE/<slug>.mp4 on a static host
 *  3. the local file in public/videos/
 */
export function videoSrc(slug: string): string | null {
  const custom = typeof external[slug] === "string" ? driveToDirect(external[slug] as string) : null;
  if (custom) return custom;
  const base = process.env.NEXT_PUBLIC_VIDEO_BASE;
  if (base) return `${base.replace(/\/$/, "")}/${slug}.mp4`;
  return videos[slug]?.file ?? null;
}

export const VIDEO_SLUGS = Object.keys(videos);
