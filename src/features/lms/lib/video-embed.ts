export type BunnyStreamVideoRef = {
  libraryId: string;
  videoId: string;
};

export function extractBunnyStreamVideo(
  url: string | null | undefined,
): BunnyStreamVideoRef | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host !== "iframe.mediadelivery.net") return null;
    const segments = parsed.pathname.split("/").filter(Boolean);
    if (
      segments.length >= 3 &&
      (segments[0] === "embed" || segments[0] === "play") &&
      /^\d+$/.test(segments[1]) &&
      /^[a-zA-Z0-9_-]{8,64}$/.test(segments[2])
    ) {
      return { libraryId: segments[1], videoId: segments[2] };
    }
    return null;
  } catch {
    return null;
  }
}

export function isBunnyStreamUrl(url: string | null | undefined): boolean {
  return Boolean(extractBunnyStreamVideo(url));
}

export function isLocalUploadedVideoUrl(url: string | null | undefined): boolean {
  return Boolean(url && url.startsWith("/api/v1/lms/media/videos?key="));
}

export function isUploadedVideoUrl(url: string | null | undefined): boolean {
  return isLocalUploadedVideoUrl(url) || isBunnyStreamUrl(url);
}

export function isNativeVideoUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (isLocalUploadedVideoUrl(url)) return true;
  return /\.(mp4|webm|mov)(?:\?.*)?$/i.test(url);
}

export function extractYouTubeVideoId(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();

    if (
      host === "youtube.com" ||
      host === "m.youtube.com" ||
      host === "youtube-nocookie.com"
    ) {
      const watchId = parsed.searchParams.get("v");
      if (watchId && /^[a-zA-Z0-9_-]{6,20}$/.test(watchId)) {
        return watchId;
      }
      const segments = parsed.pathname.split("/").filter(Boolean);
      if (
        segments.length >= 2 &&
        ["embed", "shorts", "live", "v"].includes(segments[0]) &&
        /^[a-zA-Z0-9_-]{6,20}$/.test(segments[1])
      ) {
        return segments[1];
      }
    }

    if (host === "youtu.be") {
      const id = parsed.pathname.split("/").filter(Boolean)[0];
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return id;
      }
    }

    return null;
  } catch {
    return null;
  }
}

export function toVideoEmbedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const bunny = extractBunnyStreamVideo(url);
  if (bunny) {
    return `https://iframe.mediadelivery.net/embed/${bunny.libraryId}/${bunny.videoId}?autoplay=false&loop=false&muted=false&preload=true&responsive=true`;
  }
  const ytId = extractYouTubeVideoId(url);
  if (ytId) {
    return `https://www.youtube-nocookie.com/embed/${ytId}?rel=0&modestbranding=1&iv_load_policy=3`;
  }
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    if (host === "vimeo.com" || host === "player.vimeo.com") {
      const segments = parsed.pathname.split("/").filter(Boolean);
      const id = segments[0] === "video" ? segments[1] : segments[0];
      if (id && /^\d+$/.test(id)) {
        return `https://player.vimeo.com/video/${id}`;
      }
    }
    return null;
  } catch {
    return null;
  }
}
