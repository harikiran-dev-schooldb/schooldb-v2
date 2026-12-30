import { NextResponse } from "next/server";
import { z } from "zod";

import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { consumeRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const DEFAULT_TTS_MODEL = "gemini-2.5-flash-preview-tts";
const FALLBACK_TTS_MODEL = "gemini-2.5-flash-tts";

const BODY_SCHEMA = z.object({
  text: z.string().trim().min(1).max(600),
  persona: z.enum(["jarvis", "siri"]).default("jarvis"),
  lang: z.enum(["en-IN", "hi-IN", "te-IN"]).default("en-IN"),
  schoolSlug: z.string().trim().min(1).max(120).optional(),
});

const VOICE_MAP: Record<"jarvis" | "siri", string> = {
  jarvis: "Puck",
  siri: "Kore",
};

/** Wraps raw 16-bit signed little-endian mono PCM into a playable RIFF/WAV buffer. */
function wrapPcmAsWav(pcm: Buffer, sampleRate = 24_000, channels = 1, bitsPerSample = 16): Buffer {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16); // PCM chunk size
  header.writeUInt16LE(1, 20); // linear PCM
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

function parseSampleRate(mimeType: string): number {
  const match = mimeType.match(/rate=(\d+)/i);
  const parsed = match ? Number(match[1]) : 24_000;
  return Number.isFinite(parsed) && parsed >= 8_000 && parsed <= 48_000 ? parsed : 24_000;
}

async function callGeminiTts(params: {
  apiKey: string;
  model: string;
  text: string;
  voiceName: string;
  styleHint: string;
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`;
  return fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": params.apiKey,
    },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      contents: [{ parts: [{ text: `${params.styleHint}${params.text}` }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: params.voiceName },
          },
        },
      },
    }),
  });
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = BODY_SCHEMA.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid voice request." }, { status: 400 });
    }

    const { text, persona, lang, schoolSlug } = parsed.data;
    const headerSlug = request.headers.get("x-school-slug") ?? undefined;
    const actor = await requireMembership(schoolSlug ?? headerSlug);

    const rate = await consumeRateLimit(
      "jarvis-tts",
      `${actor.schoolId}:${actor.userId}`,
      25,
      60_000,
    ).catch(() => ({ allowed: true, remaining: 1, retryAfterSeconds: 1 }));
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many voice synthesis requests. Please wait a moment." },
        { status: 429 },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini voice is not configured yet. Add GEMINI_API_KEY to enable neural voice." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    const primaryModel = process.env.GEMINI_TTS_MODEL?.trim() || DEFAULT_TTS_MODEL;
    const voiceName = VOICE_MAP[persona];
    const styleHint =
      persona === "jarvis"
        ? `Speak calmly and crisply like a composed executive AI assistant (${lang}): `
        : `Speak warmly and naturally like a helpful modern voice assistant (${lang}): `;

    let upstream = await callGeminiTts({
      apiKey,
      model: primaryModel,
      text,
      voiceName,
      styleHint,
    });

    if (upstream.status === 404 && primaryModel !== FALLBACK_TTS_MODEL) {
      upstream = await callGeminiTts({
        apiKey,
        model: FALLBACK_TTS_MODEL,
        text,
        voiceName,
        styleHint,
      });
    }

    if (!upstream.ok) {
      const errSnippet = (await upstream.text().catch(() => "")).slice(0, 240);
      console.error(`[jarvis-tts] Gemini failed (${upstream.status}): ${errSnippet}`);
      return NextResponse.json(
        {
          error: "Gemini voice synthesis failed.",
          upstreamStatus: upstream.status,
        },
        { status: 502 },
      );
    }

    const data = (await upstream.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            inlineData?: { mimeType?: string; data?: string };
          }>;
        };
      }>;
    };

    const inline = data.candidates?.[0]?.content?.parts?.find((part) => part.inlineData?.data)?.inlineData;
    if (!inline?.data) {
      return NextResponse.json({ error: "Gemini returned no audio data." }, { status: 502 });
    }

    const mimeType = (inline.mimeType || "audio/L16;rate=24000").toLowerCase();
    const rawBytes = Buffer.from(inline.data, "base64");
    const isAlreadyWav = mimeType.includes("wav") || mimeType.includes("mpeg") || mimeType.includes("ogg");
    const audioBuffer = isAlreadyWav ? rawBytes : wrapPcmAsWav(rawBytes, parseSampleRate(mimeType));
    const responseMime = isAlreadyWav ? (inline.mimeType || "audio/wav") : "audio/wav";

    return new NextResponse(new Uint8Array(audioBuffer), {
      status: 200,
      headers: {
        "Content-Type": responseMime,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[jarvis-tts] unexpected error:", error);
    return NextResponse.json(
      {
        error: "Voice service error.",
        detail: error instanceof Error ? error.message.slice(0, 140) : "unknown",
      },
      { status: 500 },
    );
  }
}
