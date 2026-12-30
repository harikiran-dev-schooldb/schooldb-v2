"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AudioLines,
  Bot,
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  ShieldCheck,
  Sparkles,
  Volume2,
  Wrench,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  VOICE_PERSONAS,
  VOICE_PERSONA_IDS,
  type VoicePersonaId,
  type VoiceSessionPayload,
  type VoiceToolExecutionResult,
} from "./types";

type SessionState = "idle" | "connecting" | "listening" | "speaking" | "running_tool";

type TranscriptItem = {
  id: string;
  speaker: "user" | "assistant" | "tool";
  text: string;
  at: string;
};

type GeminiLiveServerMessage = {
  setupComplete?: Record<string, unknown>;
  serverContent?: {
    interrupted?: boolean;
    turnComplete?: boolean;
    inputTranscription?: { text?: string };
    outputTranscription?: { text?: string };
    modelTurn?: {
      parts?: Array<{
        text?: string;
        inlineData?: { mimeType?: string; data?: string };
      }>;
    };
  };
  toolCall?: {
    functionCalls?: Array<{
      id?: string;
      name?: string;
      args?: Record<string, unknown>;
    }>;
  };
};

function downsampleTo16kPcm(input: Float32Array, inputSampleRate: number): ArrayBuffer {
  const targetRate = 16000;
  if (inputSampleRate === targetRate) {
    const buffer = new ArrayBuffer(input.length * 2);
    const view = new DataView(buffer);
    for (let i = 0; i < input.length; i++) {
      const s = Math.max(-1, Math.min(1, input[i]));
      view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return buffer;
  }

  const ratio = inputSampleRate / targetRate;
  const outputLength = Math.max(1, Math.floor(input.length / ratio));
  const buffer = new ArrayBuffer(outputLength * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < outputLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = start; j < end; j++) {
      sum += input[j];
      count++;
    }
    const sample = count > 0 ? sum / count : 0;
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  return buffer;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToInt16Array(base64: string): Int16Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

function nowTimeLabel(): string {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());
}

export function VoiceAssistantPanel({
  schoolSlug,
  voiceConfigured,
}: {
  schoolSlug: string;
  voiceConfigured: boolean;
}) {
  const [persona, setPersona] = useState<VoicePersonaId>("jarvis");
  const [state, setState] = useState<SessionState>("idle");
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState("");
  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [activeTool, setActiveTool] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const captureContextRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playbackContextRef = useRef<AudioContext | null>(null);
  const nextPlayTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);
  const mutedRef = useRef<boolean>(false);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const appendTranscript = useCallback(
    (speaker: TranscriptItem["speaker"], text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      setTranscripts((prev) => [
        ...prev.slice(-24),
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          speaker,
          text: trimmed,
          at: nowTimeLabel(),
        },
      ]);
    },
    [],
  );

  const stopPlayback = useCallback(() => {
    for (const source of activeSourcesRef.current) {
      try {
        source.stop();
      } catch {
        // Ignore already-stopped audio nodes.
      }
    }
    activeSourcesRef.current = [];
    if (playbackContextRef.current) {
      nextPlayTimeRef.current = playbackContextRef.current.currentTime;
    } else {
      nextPlayTimeRef.current = 0;
    }
  }, []);

  const enqueuePcmAudio = useCallback((base64Pcm: string) => {
    let ctx = playbackContextRef.current;
    if (!ctx) {
      ctx = new AudioContext({ sampleRate: 24000 });
      playbackContextRef.current = ctx;
      nextPlayTimeRef.current = ctx.currentTime;
    }
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const int16 = base64ToInt16Array(base64Pcm);
    if (int16.length === 0) return;

    const audioBuffer = ctx.createBuffer(1, int16.length, 24000);
    const channelData = audioBuffer.getChannelData(0);
    for (let i = 0; i < int16.length; i++) {
      channelData[i] = int16[i] / 0x8000;
    }

    const source = ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.01, nextPlayTimeRef.current);
    source.start(startAt);
    nextPlayTimeRef.current = startAt + audioBuffer.duration;
    activeSourcesRef.current.push(source);
    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((item) => item !== source);
      if (activeSourcesRef.current.length === 0) {
        setState((current) => (current === "speaking" ? "listening" : current));
      }
    };
  }, []);

  const cleanupSession = useCallback(() => {
    stopPlayback();

    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (captureContextRef.current) {
      void captureContextRef.current.close();
      captureContextRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    if (playbackContextRef.current) {
      void playbackContextRef.current.close();
      playbackContextRef.current = null;
    }
    if (wsRef.current) {
      if (
        wsRef.current.readyState === WebSocket.OPEN ||
        wsRef.current.readyState === WebSocket.CONNECTING
      ) {
        wsRef.current.close();
      }
      wsRef.current = null;
    }
    setActiveTool(null);
    setMuted(false);
    setState("idle");
  }, [stopPlayback]);

  useEffect(() => {
    return () => {
      cleanupSession();
    };
  }, [cleanupSession]);

  const handleToolCalls = useCallback(
    async (
      ws: WebSocket,
      functionCalls: Array<{ id?: string; name?: string; args?: Record<string, unknown> }>,
    ) => {
      setState("running_tool");
      const functionResponses: Array<{
        id?: string;
        name: string;
        response: Record<string, unknown>;
      }> = [];

      for (const call of functionCalls) {
        if (!call.name) continue;
        setActiveTool(call.name);
        appendTranscript("tool", `Checking ${call.name.replaceAll("_", " ")}…`);
        try {
          const res = await fetch("/api/v1/voice-assistant/tools", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              schoolSlug,
              name: call.name,
            }),
          });
          const payload = (await res.json()) as {
            success?: boolean;
            message?: string;
            data?: VoiceToolExecutionResult;
          };
          if (!res.ok || !payload.success || !payload.data) {
            functionResponses.push({
              id: call.id,
              name: call.name,
              response: {
                ok: false,
                error: payload.message ?? "Tool execution denied or failed.",
              },
            });
          } else {
            functionResponses.push({
              id: call.id,
              name: call.name,
              response: {
                ok: payload.data.ok,
                summary: payload.data.summary,
                data: payload.data.data,
              },
            });
          }
        } catch {
          functionResponses.push({
            id: call.id,
            name: call.name,
            response: { ok: false, error: "Network error while reading school metrics." },
          });
        }
      }

      setActiveTool(null);
      if (ws.readyState === WebSocket.OPEN && functionResponses.length > 0) {
        ws.send(JSON.stringify({ toolResponse: { functionResponses } }));
      }
      setState("listening");
    },
    [appendTranscript, schoolSlug],
  );

  const startSession = useCallback(async () => {
    if (state !== "idle") return;
    setError("");
    setState("connecting");

    try {
      const response = await fetch("/api/v1/voice-assistant/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolSlug, persona }),
      });
      const json = (await response.json()) as {
        success?: boolean;
        message?: string;
        data?: VoiceSessionPayload;
      };
      if (!response.ok || !json.success || !json.data) {
        throw new Error(json.message ?? "Unable to start voice session.");
      }

      const session = json.data;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      mediaStreamRef.current = stream;

      const ws = new WebSocket(session.websocketUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        const setupPayload = {
          setup: {
            model: session.model,
            generationConfig: {
              responseModalities: ["AUDIO"],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: session.voiceName,
                  },
                },
              },
            },
            systemInstruction: {
              parts: [{ text: session.systemInstruction }],
            },
            tools: [{ functionDeclarations: session.tools }],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        };
        ws.send(JSON.stringify(setupPayload));
      };

      ws.onmessage = async (event) => {
        try {
          const raw =
            typeof event.data === "string"
              ? event.data
              : await (event.data as Blob).text();
          const msg = JSON.parse(raw) as GeminiLiveServerMessage;

          if (msg.setupComplete) {
            setState("listening");
            const captureCtx = new AudioContext();
            captureContextRef.current = captureCtx;
            const source = captureCtx.createMediaStreamSource(stream);
            const processor = captureCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (audioEvent) => {
              if (mutedRef.current || ws.readyState !== WebSocket.OPEN) return;
              const input = audioEvent.inputBuffer.getChannelData(0);
              const pcm16 = downsampleTo16kPcm(input, captureCtx.sampleRate);
              ws.send(
                JSON.stringify({
                  realtimeInput: {
                    audio: {
                      data: arrayBufferToBase64(pcm16),
                      mimeType: "audio/pcm;rate=16000",
                    },
                  },
                }),
              );
            };

            source.connect(processor);
            processor.connect(captureCtx.destination);
            return;
          }

          if (msg.toolCall?.functionCalls?.length) {
            void handleToolCalls(ws, msg.toolCall.functionCalls);
            return;
          }

          if (msg.serverContent?.interrupted) {
            stopPlayback();
            setState("listening");
            return;
          }

          if (msg.serverContent?.inputTranscription?.text) {
            appendTranscript("user", msg.serverContent.inputTranscription.text);
          }
          if (msg.serverContent?.outputTranscription?.text) {
            appendTranscript("assistant", msg.serverContent.outputTranscription.text);
          }

          const parts = msg.serverContent?.modelTurn?.parts ?? [];
          for (const part of parts) {
            if (part.inlineData?.mimeType?.startsWith("audio/pcm") && part.inlineData.data) {
              setState("speaking");
              enqueuePcmAudio(part.inlineData.data);
            }
          }
        } catch {
          // Ignore non-JSON keepalive frames.
        }
      };

      ws.onerror = () => {
        setError("Voice connection interrupted. Check your network and Gemini API configuration.");
        cleanupSession();
      };

      ws.onclose = () => {
        cleanupSession();
      };
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to access microphone or start Gemini Live session.",
      );
      cleanupSession();
    }
  }, [
    appendTranscript,
    cleanupSession,
    enqueuePcmAudio,
    handleToolCalls,
    persona,
    schoolSlug,
    state,
    stopPlayback,
  ]);

  const activePersona = VOICE_PERSONAS[persona];
  const isLive = state !== "idle";

  const statusLabel: Record<SessionState, string> = {
    idle: "Ready",
    connecting: "Connecting to Gemini Live…",
    listening: muted ? "Mic muted" : "Listening",
    speaking: `${activePersona.label} speaking`,
    running_tool: activeTool ? `Running ${activeTool.replaceAll("_", " ")}…` : "Checking SchoolDB…",
  };

  return (
    <Card className="overflow-hidden border-border/80 bg-card shadow-xs print:hidden">
      <CardHeader className="flex flex-wrap items-start justify-between gap-3 border-b border-border/70 bg-card px-5 py-4 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className={`flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 ${activePersona.toneClass}`}>
            <AudioLines className="size-5" />
          </div>
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
              <Sparkles className="size-3.5" />
              Gemini Live API · gemini-live-1
            </p>
            <CardTitle className="mt-0.5 text-lg font-extrabold tracking-tight">
              Live Voice Assistant
            </CardTitle>
            <CardDescription className="mt-1 max-w-2xl">
              Hands-free executive voice briefings with real-time barge-in and authorized read-only SchoolDB tools.
            </CardDescription>
          </div>
        </div>
        <Badge
          variant={isLive ? "default" : "outline"}
          className="gap-1.5 px-2.5 py-1 text-xs font-semibold"
        >
          <Activity className={`size-3.5 ${isLive ? "animate-pulse" : ""}`} />
          {statusLabel[state]}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {!voiceConfigured && (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 text-xs leading-5 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <span className="font-bold">Setup required:</span> Add{" "}
            <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono dark:bg-amber-500/20">
              GEMINI_API_KEY
            </code>{" "}
            (and optionally{" "}
            <code className="rounded bg-amber-100/80 px-1 py-0.5 font-mono dark:bg-amber-500/20">
              GEMINI_LIVE_MODEL=gemini-live-1
            </code>
            ) to your environment to enable live voice sessions.
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-3">
          {VOICE_PERSONA_IDS.map((id) => {
            const option = VOICE_PERSONAS[id];
            const selected = persona === id;
            return (
              <button
                key={id}
                type="button"
                disabled={isLive}
                onClick={() => setPersona(id)}
                className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                  selected
                    ? "border-primary bg-primary/[0.04] ring-1 ring-primary/30"
                    : "border-border/80 bg-card hover:border-primary/40 hover:bg-muted/25"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="text-sm font-bold text-foreground">
                    {option.label}
                  </span>
                  <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ring-1 ${option.toneClass}`}>
                    {option.voiceName}
                  </span>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {option.tagline}
                </p>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isLive ? (
            <Button
              type="button"
              onClick={() => void startSession()}
              disabled={!voiceConfigured}
            >
              <Mic className="size-4" />
              Start {activePersona.label} Voice
            </Button>
          ) : (
            <>
              <Button
                type="button"
                variant="destructive"
                onClick={cleanupSession}
              >
                <PhoneOff className="size-4" />
                End Session
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setMuted((prev) => !prev)}
                disabled={state === "connecting"}
              >
                {muted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                {muted ? "Unmute Mic" : "Mute Mic"}
              </Button>
            </>
          )}

          {state === "connecting" && (
            <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Minting ephemeral token &amp; opening audio stream…
            </span>
          )}
          {state === "speaking" && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
              <Volume2 className="size-3.5" />
              Speak anytime to interrupt
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
          <ShieldCheck className="size-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>
            Ephemeral session tokens keep your API key server-side. Tools are strictly read-only and scoped to your role.
          </span>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}

        {transcripts.length > 0 && (
          <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl border border-border/75 bg-muted/20 p-3">
            {transcripts.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-2.5 text-xs leading-5"
              >
                <span className="mt-0.5 shrink-0 text-muted-foreground">
                  {item.speaker === "tool" ? (
                    <Wrench className="size-3.5 text-amber-600 dark:text-amber-400" />
                  ) : item.speaker === "assistant" ? (
                    <Bot className="size-3.5 text-primary" />
                  ) : (
                    <Mic className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <span className="font-semibold text-foreground">
                    {item.speaker === "user"
                      ? "You"
                      : item.speaker === "assistant"
                        ? activePersona.label
                        : "SchoolDB Tool"}
                  </span>
                  <span className="ml-2 text-[10px] tabular-nums text-muted-foreground">
                    {item.at}
                  </span>
                  <p className="text-foreground/90">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
