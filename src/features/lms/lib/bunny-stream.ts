import crypto from "node:crypto";

const MAX_BUNNY_VIDEO_BYTES = 500 * 1024 * 1024; // 500 MB
const ALLOWED_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

function getBunnyConfig() {
  const libraryId = process.env.BUNNY_STREAM_LIBRARY_ID?.trim() || "";
  const apiKey = process.env.BUNNY_STREAM_API_KEY?.trim() || "";
  const cdnHostname = (process.env.BUNNY_STREAM_CDN_HOSTNAME?.trim() || "")
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
  const tokenKey = process.env.BUNNY_STREAM_TOKEN_KEY?.trim() || "";

  return { libraryId, apiKey, cdnHostname, tokenKey };
}

export function isBunnyStreamConfigured(): boolean {
  const { libraryId, apiKey, cdnHostname } = getBunnyConfig();
  return Boolean(libraryId && apiKey && cdnHostname);
}

export function buildBunnyEmbedUrl(
  libraryId: string,
  videoId: string,
  options?: { autoplay?: boolean; ttlSeconds?: number },
): string {
  const { tokenKey } = getBunnyConfig();
  const params = new URLSearchParams({
    autoplay: options?.autoplay ? "true" : "false",
    loop: "false",
    muted: "false",
    preload: "true",
    responsive: "true",
  });

  if (tokenKey) {
    const expires =
      Math.floor(Date.now() / 1000) + (options?.ttlSeconds ?? 4 * 60 * 60);
    const token = crypto
      .createHash("sha256")
      .update(`${tokenKey}${videoId}${expires}`)
      .digest("hex");
    params.set("token", token);
    params.set("expires", String(expires));
  }

  return `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}?${params.toString()}`;
}

export function buildBunnyHlsUrl(videoId: string): string | null {
  const { cdnHostname } = getBunnyConfig();
  if (!cdnHostname || !videoId) return null;
  return `https://${cdnHostname}/${encodeURIComponent(videoId)}/playlist.m3u8`;
}

export type BunnyUploadResult = {
  provider: "bunny";
  libraryId: string;
  videoId: string;
  embedUrl: string;
  hlsUrl: string;
  mimeType: string;
  sizeBytes: number;
};

export async function uploadVideoToBunnyStream(
  file: File,
  title?: string,
): Promise<BunnyUploadResult> {
  const { libraryId, apiKey, cdnHostname } = getBunnyConfig();
  if (!libraryId || !apiKey || !cdnHostname) {
    throw new Error("Bunny Stream is not configured.");
  }

  const mimeType = (file.type || "video/mp4").toLowerCase();
  if (!ALLOWED_VIDEO_MIME_TYPES.has(mimeType)) {
    throw new Error("Unsupported video format. Upload MP4, WebM, or MOV.");
  }

  if (file.size <= 0) {
    throw new Error("Video file is empty.");
  }

  if (file.size > MAX_BUNNY_VIDEO_BYTES) {
    throw new Error("Video file exceeds the 500 MB upload limit.");
  }

  const cleanTitle = (
    title?.trim() ||
    file.name.replace(/\.[^.]+$/, "").trim() ||
    "LMS Lesson Video"
  ).slice(0, 200);

  const createRes = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos`,
    {
      method: "POST",
      headers: {
        AccessKey: apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ title: cleanTitle }),
    },
  );

  if (!createRes.ok) {
    throw new Error(`Bunny Stream video creation failed (${createRes.status}).`);
  }

  const created = (await createRes.json()) as { guid?: string };
  const videoId = created.guid?.trim();
  if (!videoId) {
    throw new Error("Bunny Stream did not return a video ID.");
  }

  const binary = new Uint8Array(await file.arrayBuffer());
  const uploadRes = await fetch(
    `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos/${encodeURIComponent(videoId)}`,
    {
      method: "PUT",
      headers: {
        AccessKey: apiKey,
        "Content-Type": "application/octet-stream",
        Accept: "application/json",
      },
      body: binary,
    },
  );

  if (!uploadRes.ok) {
    // Best-effort cleanup of the empty video entry on upload failure.
    void fetch(
      `https://video.bunnycdn.com/library/${encodeURIComponent(libraryId)}/videos/${encodeURIComponent(videoId)}`,
      {
        method: "DELETE",
        headers: { AccessKey: apiKey },
      },
    ).catch(() => {});
    throw new Error(`Bunny Stream video upload failed (${uploadRes.status}).`);
  }

  return {
    provider: "bunny",
    libraryId,
    videoId,
    embedUrl: `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}`,
    hlsUrl: `https://${cdnHostname}/${encodeURIComponent(videoId)}/playlist.m3u8`,
    mimeType,
    sizeBytes: file.size,
  };
}
