import assert from "node:assert/strict";
import test from "node:test";
import {
  extractStudyTextFromFile,
  generateMcqsOffline,
  parseGeneratedMcqsJson,
} from "../src/features/lms/lib/mcq-generator.ts";

test("parseGeneratedMcqsJson parses fenced JSON and filters invalid items", () => {
  const raw = `\`\`\`json
  {
    "questions": [
      {
        "prompt": "Which organelle performs photosynthesis?",
        "type": "SINGLE_CHOICE",
        "options": ["Mitochondria", "Chloroplast", "Ribosome", "Nucleus"],
        "correctOptionIndex": 1,
        "marks": 2,
        "explanation": "Chloroplasts contain chlorophyll."
      },
      {
        "prompt": "Water boils at 100°C at standard pressure.",
        "type": "TRUE_FALSE",
        "options": ["True", "False"],
        "correctOptionIndex": 0
      },
      {
        "prompt": "Invalid",
        "type": "SINGLE_CHOICE",
        "options": ["Only one option"],
        "correctOptionIndex": 0
      }
    ]
  }
  \`\`\``;

  const parsed = parseGeneratedMcqsJson(raw, 3);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0]?.marks, 2);
  assert.equal(parsed[0]?.correctOptionIndex, 1);
  assert.equal(parsed[1]?.type, "TRUE_FALSE");
  assert.equal(parsed[1]?.marks, 3);
});

test("extractStudyTextFromFile reads plain text and markdown files", () => {
  const content = "Photosynthesis converts light energy into chemical energy.";
  const extracted = extractStudyTextFromFile(
    Buffer.from(content, "utf8"),
    "chapter-1.md",
    "text/markdown",
  );
  assert.equal(extracted, content);
});

test("generateMcqsOffline builds single-choice and true/false questions without an API key", () => {
  const studyText = [
    "Photosynthesis occurs inside chloroplasts in green plant cells.",
    "Chlorophyll absorbs sunlight to convert carbon dioxide into glucose.",
    "Mitochondria generate cellular energy through aerobic respiration.",
    "Transpiration releases water vapor through tiny stomata on leaves.",
  ].join(" ");

  const mcqs = generateMcqsOffline({
    sourceText: studyText,
    count: 4,
    questionType: "MIXED",
    marksPerQuestion: 2,
  });

  assert.equal(mcqs.length, 4);
  for (const q of mcqs) {
    assert.equal(q.marks, 2);
    assert.ok(q.correctOptionIndex >= 0 && q.correctOptionIndex < q.options.length);
  }
});
