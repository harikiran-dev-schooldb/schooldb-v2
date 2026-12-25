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

export function extractStudyTextFromFile(
  buffer: Buffer,
  fileName: string,
  mimeType = "",
): string {
  const lower = fileName.toLowerCase();
  const mime = mimeType.toLowerCase();

  if (lower.endsWith(".docx") || mime.includes("wordprocessingml.document")) {
    return extractTextFromDocx(buffer).trim();
  }
  if (lower.endsWith(".pdf") || mime.includes("pdf")) {
    return extractTextFromPdf(buffer).trim();
  }
  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv") ||
    mime.startsWith("text/")
  ) {
    return buffer.toString("utf8").trim();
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

export async function generateMcqsWithAi(params: {
  topic?: string;
  sourceText?: string;
  count: number;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  questionType: "SINGLE_CHOICE" | "TRUE_FALSE" | "MIXED";
  marksPerQuestion: number;
}): Promise<CreateLmsQuizQuestionInput[]> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new McqGeneratorError(
      503,
      "AI MCQ generation is not configured (missing OPENAI_API_KEY).",
    );
  }

  const cleanTopic = params.topic?.trim() ?? "";
  const cleanSource = (params.sourceText ?? "").trim().slice(0, MAX_SOURCE_CHARS);
  if (!cleanTopic && cleanSource.length < 20) {
    throw new McqGeneratorError(
      400,
      "Provide a topic, select a lesson with content, or upload/paste study material.",
    );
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

  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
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
      input: inputParts.join("\n\n"),
      max_output_tokens: 3500,
    }),
  }).catch(() => null);

  if (!response?.ok) {
    throw new McqGeneratorError(
      503,
      "AI MCQ generator is temporarily unavailable. Please try again.",
    );
  }

  const result = (await response.json()) as {
    output?: Array<{ content?: Array<{ type?: string; text?: string }> }>;
  };
  const outputText = (result.output ?? [])
    .flatMap((item) => item.content ?? [])
    .filter((item) => item.type === "output_text")
    .map((item) => item.text ?? "")
    .join("\n")
    .trim();

  if (!outputText) {
    throw new McqGeneratorError(502, "AI did not return any questions. Try again.");
  }

  const questions = parseGeneratedMcqsJson(outputText, params.marksPerQuestion);
  if (questions.length === 0) {
    throw new McqGeneratorError(
      502,
      "AI could not produce valid MCQs from the provided material.",
    );
  }

  return questions.slice(0, params.count);
}
