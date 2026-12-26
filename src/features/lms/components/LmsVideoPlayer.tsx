"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  ExternalLink,
  Maximize,
  Minimize,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";

import {
  extractBunnyStreamVideo,
  extractYouTubeVideoId,
  isNativeVideoUrl,
  toVideoEmbedUrl,
} from "../lib/video-embed";

type YTPlayerInstance = {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  getCurrentTime: () => number;
  getDuration: () => number;
  setPlaybackRate: (rate: number) => void;
  destroy: () => void;
};

type YTNamespace = {
  Player: new (
    elementId: string,
    config: {
      videoId: string;
      host?: string;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number }) => void;
      };
    },
  ) => YTPlayerInstance;
  PlayerState?: {
    PLAYING: number;
    PAUSED: number;
    ENDED: number;
  };
};

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTNamespace> | null = null;

function loadYouTubeIframeApi(): Promise<YTNamespace> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window unavailable"));
  }
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }
  if (!ytApiPromise) {
    ytApiPromise = new Promise<YTNamespace>((resolve) => {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        if (window.YT) resolve(window.YT);
      };
      if (!document.getElementById("schooldb-yt-iframe-api")) {
        const script = document.createElement("script");
        script.id = "schooldb-yt-iframe-api";
        script.src = "https://www.youtube.com/iframe_api";
        script.async = true;
        document.head.appendChild(script);
      }
    });
  }
  return ytApiPromise;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 2];

type LmsVideoPlayerProps = {
  url: string;
  title: string;
  allowExternalVideoLink?: boolean;
  autoPlay?: boolean;
  onWatchProgress?: (percent: number, watchedSeconds: number) => void;
};

function BunnyStreamPlayer({
  libraryId,
  videoId,
  title,
  autoPlay,
}: {
  libraryId: string;
  videoId: string;
  title: string;
  autoPlay?: boolean;
}) {
  const fallbackSrc = `https://iframe.mediadelivery.net/embed/${encodeURIComponent(libraryId)}/${encodeURIComponent(videoId)}?autoplay=${autoPlay ? "true" : "false"}&loop=false&muted=false&preload=true&responsive=true`;
  const [embedSrc, setEmbedSrc] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const query = new URLSearchParams({
      bunnyEmbed: "1",
      libraryId,
      videoId,
      autoplay: autoPlay ? "true" : "false",
    });

    void fetch(`/api/v1/lms/media/videos?${query.toString()}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const json = (await res.json()) as { data?: { embedUrl?: string } };
        return json.data?.embedUrl ?? null;
      })
      .then((signedUrl) => {
        if (active) setEmbedSrc(signedUrl || fallbackSrc);
      })
      .catch(() => {
        if (active) setEmbedSrc(fallbackSrc);
      });

    return () => {
      active = false;
    };
  }, [libraryId, videoId, autoPlay, fallbackSrc]);

  return (
    <div className="aspect-video w-full overflow-hidden rounded-xl border border-border bg-black">
      {embedSrc ? (
        <iframe
          key={embedSrc}
          src={embedSrc}
          title={title}
          loading="lazy"
          className="size-full border-0"
          allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <div className="grid size-full place-items-center text-xs text-white/70">
          Loading video stream...
        </div>
      )}
    </div>
  );
}

function CustomYouTubePlayer({
  videoId,
  externalUrl,
  allowExternalVideoLink,
  autoPlay,
}: {
  videoId: string;
  externalUrl: string;
  allowExternalVideoLink: boolean;
  autoPlay?: boolean;
}) {
  const reactId = useId().replace(/:/g, "");
  const mountId = `yt-player-${reactId}`;
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let instance: YTPlayerInstance | null = null;

    void loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled) return;
        instance = new YT.Player(mountId, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          playerVars: {
            controls: 0,
            modestbranding: 1,
            rel: 0,
            iv_load_policy: 3,
            disablekb: 1,
            fs: 0,
            playsinline: 1,
            autoplay: autoPlay ? 1 : 0,
          },
          events: {
            onReady: (event) => {
              if (cancelled) return;
              playerRef.current = event.target;
              setReady(true);
              setDuration(event.target.getDuration() || 0);
              setMuted(event.target.isMuted());
            },
            onStateChange: (event) => {
              if (cancelled) return;
              const state = event.data;
              setPlaying(state === 1);
              if (playerRef.current) {
                setDuration(playerRef.current.getDuration() || 0);
              }
            },
          },
        });
      })
      .catch(() => {
        // Ignore API load failure; user can retry or reload.
      });

    return () => {
      cancelled = true;
      playerRef.current = null;
      try {
        instance?.destroy();
      } catch {
        // Ignore teardown errors.
      }
    };
  }, [videoId, mountId, autoPlay]);

  useEffect(() => {
    if (!ready) return;
    const interval = window.setInterval(() => {
      const player = playerRef.current;
      if (!player) return;
      try {
        setCurrentTime(player.getCurrentTime() || 0);
        const d = player.getDuration();
        if (d > 0) setDuration(d);
      } catch {
        // Ignore polling errors during transitions.
      }
    }, 500);
    return () => window.clearInterval(interval);
  }, [ready]);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  function togglePlay() {
    const player = playerRef.current;
    if (!player || !ready) return;
    if (playing) {
      player.pauseVideo();
    } else {
      player.playVideo();
    }
  }

  function toggleMute() {
    const player = playerRef.current;
    if (!player || !ready) return;
    if (muted) {
      player.unMute();
      setMuted(false);
    } else {
      player.mute();
      setMuted(true);
    }
  }

  function handleSeek(e: React.ChangeEvent<HTMLInputElement>) {
    const next = Number(e.target.value);
    setCurrentTime(next);
    playerRef.current?.seekTo(next, true);
  }

  function cycleSpeed() {
    const nextIdx = (speedIndex + 1) % SPEED_OPTIONS.length;
    setSpeedIndex(nextIdx);
    playerRef.current?.setPlaybackRate(SPEED_OPTIONS[nextIdx]);
  }

  async function toggleFullscreen() {
    const container = wrapperRef.current;
    if (!container) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await container.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen rejection.
    }
  }

  return (
    <div className="space-y-2">
      <div
        ref={wrapperRef}
        className="group relative aspect-video w-full overflow-hidden rounded-xl border border-border bg-black select-none"
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* YouTube IFrame mount */}
        <div
          id={mountId}
          className="pointer-events-none size-full [&>iframe]:size-full"
        />

        {/* Transparent click-shield blocks YouTube title/logo/Watch-on-YouTube clicks */}
        <button
          type="button"
          onClick={togglePlay}
          aria-label={playing ? "Pause video" : "Play video"}
          className="absolute inset-0 z-10 flex cursor-pointer items-center justify-center bg-transparent"
        >
          {!playing && (
            <span className="grid size-14 place-items-center rounded-full bg-black/70 text-white shadow-lg backdrop-blur-sm transition-transform group-hover:scale-105">
              <Play className="ml-0.5 size-6 fill-current" />
            </span>
          )}
        </button>

        {/* Custom in-app bottom control bar */}
        <div className="absolute inset-x-0 bottom-0 z-20 flex flex-col gap-1.5 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-3 pt-6 pb-2.5 text-white">
          <input
            type="range"
            min={0}
            max={duration || 100}
            step={0.5}
            value={Math.min(currentTime, duration || 100)}
            onChange={handleSeek}
            aria-label="Seek video"
            className="h-1.5 w-full cursor-pointer accent-primary"
          />

          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={togglePlay}
                className="rounded p-1 hover:bg-white/15"
                aria-label={playing ? "Pause" : "Play"}
              >
                {playing ? (
                  <Pause className="size-4" />
                ) : (
                  <Play className="size-4" />
                )}
              </button>

              <button
                type="button"
                onClick={toggleMute}
                className="rounded p-1 hover:bg-white/15"
                aria-label={muted ? "Unmute" : "Mute"}
              >
                {muted ? (
                  <VolumeX className="size-4" />
                ) : (
                  <Volume2 className="size-4" />
                )}
              </button>

              <span className="tabular-nums text-white/90">
                {formatTime(currentTime)} / {formatTime(duration)}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={cycleSpeed}
                className="rounded px-2 py-0.5 font-medium hover:bg-white/15"
                aria-label="Playback speed"
              >
                {SPEED_OPTIONS[speedIndex]}x
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="rounded p-1 hover:bg-white/15"
                aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
              >
                {isFullscreen ? (
                  <Minimize className="size-4" />
                ) : (
                  <Maximize className="size-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {allowExternalVideoLink && (
        <div className="flex justify-end">
          <a
            href={externalUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            Watch on YouTube <ExternalLink className="size-3.5" />
          </a>
        </div>
      )}
    </div>
  );
}

export function LmsVideoPlayer({
  url,
  title,
  allowExternalVideoLink = false,
  autoPlay = false,
  onWatchProgress,
}: LmsVideoPlayerProps) {
  const progressCbRef = useRef(onWatchProgress);
  useEffect(() => {
    progressCbRef.current = onWatchProgress;
  }, [onWatchProgress]);

  useEffect(() => {
    if (isNativeVideoUrl(url)) return;
    const timer = window.setTimeout(() => {
      progressCbRef.current?.(1, 0);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [url]);

  if (isNativeVideoUrl(url)) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-xl border border-border bg-black">
        <video
          key={url}
          src={url}
          controls
          playsInline
          autoPlay={autoPlay}
          preload="metadata"
          controlsList={allowExternalVideoLink ? undefined : "nodownload"}
          className="size-full"
          onPlay={(e) => {
            const current = Math.floor(e.currentTarget.currentTime || 0);
            const dur = e.currentTarget.duration;
            const pct =
              Number.isFinite(dur) && dur > 0
                ? Math.max(1, Math.min(100, Math.round((current / dur) * 100)))
                : 1;
            progressCbRef.current?.(pct, current);
          }}
          onTimeUpdate={(e) => {
            const current = Math.floor(e.currentTarget.currentTime || 0);
            const dur = e.currentTarget.duration;
            if (!Number.isFinite(dur) || dur <= 0) return;
            const pct = Math.max(1, Math.min(100, Math.round((current / dur) * 100)));
            progressCbRef.current?.(pct, current);
          }}
        />
      </div>
    );
  }

  const bunnyVideo = extractBunnyStreamVideo(url);
  if (bunnyVideo) {
    return (
      <BunnyStreamPlayer
        key={`${bunnyVideo.libraryId}:${bunnyVideo.videoId}`}
        libraryId={bunnyVideo.libraryId}
        videoId={bunnyVideo.videoId}
        title={title}
        autoPlay={autoPlay}
      />
    );
  }

  const youtubeId = extractYouTubeVideoId(url);
  if (youtubeId) {
    return (
      <CustomYouTubePlayer
        key={youtubeId}
        videoId={youtubeId}
        externalUrl={url}
        allowExternalVideoLink={allowExternalVideoLink}
        autoPlay={autoPlay}
      />
    );
  }

  const embedUrl = toVideoEmbedUrl(url);
  if (embedUrl) {
    return (
      <div className="space-y-2">
        <div className="aspect-video w-full overflow-hidden rounded-xl border border-border bg-black">
          <iframe
            src={embedUrl}
            title={title}
            className="size-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        {allowExternalVideoLink && (
          <div className="flex justify-end">
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              Open external video <ExternalLink className="size-3.5" />
            </a>
          </div>
        )}
      </div>
    );
  }

  if (!allowExternalVideoLink) {
    return (
      <div className="rounded-xl border border-border p-6 text-center text-sm text-muted-foreground">
        In-app playback is not supported for this video URL.
      </div>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2.5 text-sm font-medium text-primary hover:bg-secondary/50"
    >
      Open video link
      <ExternalLink className="size-3.5" />
    </a>
  );
}
