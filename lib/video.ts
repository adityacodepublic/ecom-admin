// Shared by admin and store (kept identical; verified by scripts/check-shared.mjs).
// Strict allowlist parser for Billboard video URLs: YouTube, Vimeo, and direct https:// .mp4/.webm links.

export type ParsedVideo =
  | {
      kind: "youtube";
      id: string;
      embedUrl: string;
      thumbnailUrl: string;
      label: string;
    }
  | {
      kind: "vimeo";
      id: string;
      embedUrl: string;
      thumbnailUrl: null;
      label: string;
    }
  | {
      kind: "direct";
      url: string;
      embedUrl: null;
      thumbnailUrl: null;
      label: string;
    };

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID = /^\d{1,15}$/;
const DIRECT_VIDEO_EXT = /\.(mp4|webm)$/i;

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

function extractYouTubeId(u: URL): string | null {
  const host = u.hostname.toLowerCase();
  const segments = u.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" || host === "www.youtu.be") {
    const id = segments[0] ?? "";
    return YOUTUBE_ID.test(id) ? id : null;
  }

  if (!YOUTUBE_HOSTS.has(host)) return null;

  if (u.pathname === "/watch") {
    const v = u.searchParams.get("v") ?? "";
    return YOUTUBE_ID.test(v) ? v : null;
  }

  if (segments.length >= 2 && (segments[0] === "embed" || segments[0] === "shorts" || segments[0] === "live")) {
    return YOUTUBE_ID.test(segments[1]) ? segments[1] : null;
  }

  return null;
}

function extractVimeoId(u: URL): string | null {
  const host = u.hostname.toLowerCase();
  const segments = u.pathname.split("/").filter(Boolean);

  if (host === "player.vimeo.com") {
    if (segments.length === 2 && segments[0] === "video" && VIMEO_ID.test(segments[1])) {
      return segments[1];
    }
    return null;
  }

  if (host === "vimeo.com" || host === "www.vimeo.com") {
    if (segments.length === 1 && VIMEO_ID.test(segments[0])) return segments[0];
    if (segments.length === 2 && segments[0] === "video" && VIMEO_ID.test(segments[1])) return segments[1];
  }

  return null;
}

/** Parses a supported Billboard video URL (YouTube, Vimeo, or https:// .mp4/.webm), or returns null. */
export function parseVideoUrl(raw: string): ParsedVideo | null {
  const trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;

  let u: URL;
  try {
    u = new URL(trimmed);
  } catch {
    return null;
  }

  if (u.protocol !== "https:" && u.protocol !== "http:") return null;

  const ytId = extractYouTubeId(u);
  if (ytId) {
    return {
      kind: "youtube",
      id: ytId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&rel=0`,
      thumbnailUrl: `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`,
      label: "YouTube",
    };
  }

  const vimeoId = extractVimeoId(u);
  if (vimeoId) {
    return {
      kind: "vimeo",
      id: vimeoId,
      embedUrl: `https://player.vimeo.com/video/${vimeoId}?autoplay=1`,
      thumbnailUrl: null,
      label: "Vimeo",
    };
  }

  if (u.protocol === "https:" && DIRECT_VIDEO_EXT.test(u.pathname)) {
    return {
      kind: "direct",
      url: trimmed,
      embedUrl: null,
      thumbnailUrl: null,
      label: "Video",
    };
  }

  return null;
}

export function isVideoUrl(url: string): boolean {
  return parseVideoUrl(url) !== null;
}
