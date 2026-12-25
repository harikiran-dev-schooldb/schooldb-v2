import {
  createLmsQuizQuestionSchema,
  type CreateLmsQuizQuestionInput,
} from "../schemas/lms.schema.ts";
import { extractTextFromDocx, extractTextFromPdf } from "./mcq-parser.ts";

export class McqGeneratorError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const MAX_SOURCE_CHARS = 18_000;

function sanitizeExtractedText(text: string): string {
  return text.replace(/\u0000/g, "").replace(/[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ").trim();
}

export function extractStudyTextFromFile(
  buffer: Buffer,
  fileName: string,
  mimeType = "",
): string {
  const lower = fileName.toLowerCase();
  const mime = mimeType.toLowerCase();

  if (lower.endsWith(".docx") || mime.includes("wordprocessingml.document")) {
    return sanitizeExtractedText(extractTextFromDocx(buffer));
  }
  if (lower.endsWith(".pdf") || mime.includes("pdf")) {
    return sanitizeExtractedText(extractTextFromPdf(buffer));
  }
  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv") ||
    mime.startsWith("text/")
  ) {
    return sanitizeExtractedText(buffer.toString("utf8"));
  }

  throw new McqGeneratorError(
    400,
    "Unsupported file type. Upload a PDF, DOCX, TXT, or Markdown file.",
  );
}

export function parseGeneratedMcqsJson(
  rawText: string,
  defaultMarks = 1,
): CreateLmsQuizQuestionInput[] {
  const trimmed = rawText.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fencedMatch ? fencedMatch[1] : trimmed).trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    const firstBracket = candidate.indexOf("[");
    const lastBracket = candidate.lastIndexOf("]");
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      parsed = JSON.parse(candidate.slice(firstBracket, lastBracket + 1));
    } else {
      throw new McqGeneratorError(502, "AI response could not be parsed as valid MCQ JSON.");
    }
  }

  const rawList = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === "object" && Array.isArray((parsed as { questions?: unknown[] }).questions)
      ? (parsed as { questions: unknown[] }).questions
      : [];

  const valid: CreateLmsQuizQuestionInput[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const rawType =
      record.type === "TRUE_FALSE" ? "TRUE_FALSE" : "SINGLE_CHOICE";
    const options = Array.isArray(record.options)
      ? record.options.map((opt) => String(opt ?? "").trim()).filter(Boolean)
      : rawType === "TRUE_FALSE"
        ? ["True", "False"]
        : [];

    const parsedItem = createLmsQuizQuestionSchema.safeParse({
      prompt: String(record.prompt ?? "").trim(),
      type: rawType,
      options: options.slice(0, 6),
      correctOptionIndex: Number(record.correctOptionIndex ?? 0),
      marks:
        typeof record.marks === "number" && Number.isFinite(record.marks)
          ? Math.max(1, Math.min(100, Math.round(record.marks)))
          : defaultMarks,
      explanation:
        typeof record.explanation === "string" && record.explanation.trim()
          ? record.explanation.trim().slice(0, 2000)
          : null,
    });

    if (parsedItem.success) {
      valid.push(parsedItem.data);
    }
  }

  return valid;
}

const STOPWORDS = new Set([
  "the", "and", "for", "that", "with", "this", "from", "they", "have", "has",
  "had", "were", "was", "are", "is", "been", "being", "will", "would", "could",
  "should", "into", "onto", "upon", "about", "which", "where", "when", "what",
  "who", "whom", "whose", "their", "there", "these", "those", "than", "then",
  "some", "such", "only", "also", "more", "most", "many", "much", "very",
  "each", "every", "other", "another", "between", "through", "during", "before",
  "after", "above", "below", "under", "over", "while", "because", "since",
]);

function extractCandidateTerms(text: string): string[] {
  const counts = new Map<string, number>();
  const matches = text.match(/\b[A-Za-z][A-Za-z0-9-]{3,}\b|\b\d+(?:\.\d+)?%?\b/g) ?? [];
  for (const raw of matches) {
    const clean = raw.trim();
    if (clean.length < 2) continue;
    if (STOPWORDS.has(clean.toLowerCase())) continue;
    counts.set(clean, (counts.get(clean) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
    .map(([term]) => term)
    .slice(0, 80);
}

export function generateMcqsOffline(params: {
  sourceText: string;
  topic?: string;
  count: number;
  questionType: "SINGLE_CHOICE" | "TRUE_FALSE" | "MIXED";
  marksPerQuestion: number;
}): CreateLmsQuizQuestionInput[] {
  const text = params.sourceText.replace(/\s+/g, " ").trim();
  if (text.length < 20) {
    throw new McqGeneratorError(
      400,
      "Offline MCQ generation needs lesson content, pasted notes, or a PDF/DOCX/TXT document (or set OPENAI_API_KEY / GEMINI_API_KEY for topic-only generation).",
    );
  }

  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 30 && s.length <= 260 && /[a-zA-Z]/.test(s));

  const termPool = extractCandidateTerms(text);
  if (sentences.length === 0 || termPool.length < 2) {
    throw new McqGeneratorError(
      400,
      "Could not find enough clear factual sentences in the provided text to build MCQs.",
    );
  }

  const results: CreateLmsQuizQuestionInput[] = [];
  const usedSentences = new Set<string>();

  for (let i = 0; i < sentences.length && results.length < params.count; i++) {
    const sentence = sentences[i];
    if (usedSentences.has(sentence)) continue;

    const wordsInSentence = sentence.match(/\b[A-Za-z][A-Za-z0-9-]{3,}\b|\b\d+(?:\.\d+)?%?\b/g) ?? [];
    const target = wordsInSentence.find(
      (w) => !STOPWORDS.has(w.toLowerCase()) && termPool.includes(w),
    );
    if (!target) continue;

    const wantTrueFalse =
      params.questionType === "TRUE_FALSE" ||
      (params.questionType === "MIXED" && results.length % 3 === 2);

    if (wantTrueFalse) {
      const makeFalse = results.length % 2 === 1;
      const replacement = termPool.find(
        (t) => t.toLowerCase() !== target.toLowerCase(),
      );
      if (makeFalse && replacement) {
        const mutated = sentence.replace(
          new RegExp(`\\b${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`),
          replacement,
        );
        results.push({
          prompt: `True or False: ${mutated}`,
          type: "TRUE_FALSE",
          options: ["True", "False"],
          correctOptionIndex: 1,
          marks: params.marksPerQuestion,
          explanation: `Original statement: ${sentence}`,
        });
      } else {
        results.push({
          prompt: `True or False: ${sentence}`,
          type: "TRUE_FALSE",
          options: ["True", "False"],
          correctOptionIndex: 0,
          marks: params.marksPerQuestion,
          explanation: `Directly stated in the study material.`,
        });
      }
      usedSentences.add(sentence);
      continue;
    }

    const distractors = termPool
      .filter((t) => t.toLowerCase() !== target.toLowerCase())
      .slice(0, 3);
    if (distractors.length < 3) continue;

    const blanked = sentence.replace(
      new RegExp(`\\b${target.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`),
      "_____",
    );
    if (!blanked.includes("_____")) continue;

    const correctIdx = results.length % 4;
    const options = [...distractors];
    options.splice(correctIdx, 0, target);

    results.push({
      prompt: `Fill in the blank: ${blanked}`,
      type: "SINGLE_CHOICE",
      options,
      correctOptionIndex: correctIdx,
      marks: params.marksPerQuestion,
      explanation: `From study notes: ${sentence}`,
    });
    usedSentences.add(sentence);
  }

  if (results.length === 0) {
    throw new McqGeneratorError(
      400,
      "Could not generate MCQs from the provided text. Try pasting clearer factual sentences.",
    );
  }

  return results;
}

export async function generateMcqsWithAi(params: {
  topic?: string;
  sourceText?: string;
  count: number;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  questionType: "SINGLE_CHOICE" | "TRUE_FALSE" | "MIXED";
  marksPerQuestion: number;
}): Promise<{ questions: CreateLmsQuizQuestionInput[]; provider: "openai" | "gemini" | "offline" }> {
  const openAiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;

  const cleanTopic = params.topic?.trim() ?? "";
  const cleanSource = (params.sourceText ?? "").trim().slice(0, MAX_SOURCE_CHARS);
  if (!cleanTopic && cleanSource.length < 20) {
    throw new McqGeneratorError(
      400,
      "Provide a topic, select a lesson with content, or upload/paste study material.",
    );
  }

  if (!openAiKey && !geminiKey) {
    return {
      questions: generateMcqsOffline({
        sourceText: cleanSource,
        topic: cleanTopic,
        count: params.count,
        questionType: params.questionType,
        marksPerQuestion: params.marksPerQuestion,
      }),
      provider: "offline",
    };
  }

  const typeRule =
    params.questionType === "TRUE_FALSE"
      ? 'Every question must have type "TRUE_FALSE" with options ["True", "False"].'
      : params.questionType === "SINGLE_CHOICE"
        ? 'Every question must have type "SINGLE_CHOICE" with 4 distinct options.'
        : 'Mix "SINGLE_CHOICE" (4 options) and "TRUE_FALSE" (options ["True", "False"]).';

  const instructions = [
    "You are an expert school assessment author.",
    `Generate exactly ${params.count} clear, accurate, age-appropriate multiple-choice questions at ${params.difficulty} difficulty.`,
    typeRule,
    `Assign marks: ${params.marksPerQuestion} to each question.`,
    "Return ONLY a JSON object with shape: {\"questions\": [{\"prompt\": string, \"type\": \"SINGLE_CHOICE\" | \"TRUE_FALSE\", \"options\": string[], \"correctOptionIndex\": number, \"marks\": number, \"explanation\": string}]}.",
    "Do not include markdown fences or extra commentary.",
  ].join(" ");

  const inputParts: string[] = [];
  if (cleanTopic) inputParts.push(`Topic: ${cleanTopic}`);
  if (cleanSource) inputParts.push(`Study Material:\n${cleanSource}`);
  const combinedPrompt = inputParts.join("\n\n");

  if (openAiKey) {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openAiKey}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(30_000),
      body: JSON.stringify({
        model:
          process.env.LMS_AI_MODEL ||
          process.env.SUPPORT_AI_MODEL ||
          "gpt-4.1-mini",
        store: false,
        instructions,
        input: combinedPrompt,
        max_output_tokens: 3500,
      }),
    }).catch(() => null);

    if (response?.ok) {
      const result = (await response.json()) as {
        output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
      };
      const outputText = (result.output ?? [])
        .flatMap((item) => item.content ?? [])
        .filter((item) => item.type === "output_text")
        .map((item) => item.text ?? "")
        .join("\n")
        .trim();
      if (outputText) {
        const questions = parseGeneratedMcqsJson(outputText, params.marksPerQuestion);
        if (questions.length > 0) {
          return { questions: questions.slice(0, params.count), provider: "openai" };
        }
      }
    }
  }

  if (geminiKey) {
    const geminiModel = process.env.GEMINI_AI_MODEL || "gemini-2.5-flash";
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent?key=${encodeURIComponent(geminiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(30_000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${instructions}\n\n${combinedPrompt}` }] }],
        }),
      },
    ).catch(() => null);

    if (response?.ok) {
      const result = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const outputText = (result.candidates?.[0]?.content?.parts ?? [])
        .map((p) => p.text ?? "")
        .join("\n")
        .trim();
      if (outputText) {
        const questions = parseGeneratedMcqsJson(outputText, params.marksPerQuestion);
        if (questions.length > 0) {
          return { questions: questions.slice(0, params.count), provider: "gemini" };
        }
      }
    }
  }

  if (cleanSource.length >= 20) {
    return {
      questions: generateMcqsOffline({
        sourceText: cleanSource,
        topic: cleanTopic,
        count: params.count,
        questionType: params.questionType,
        marksPerQuestion: params.marksPerQuestion,
      }),
      provider: "offline",
    };
  }

  throw new McqGeneratorError(
    503,
    "AI MCQ generator is temporarily unavailable. Please try again.",
  );
}
