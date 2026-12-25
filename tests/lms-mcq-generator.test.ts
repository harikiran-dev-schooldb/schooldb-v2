import assert from "node:assert/strict";
import test from "node:test";
import {
  extractStudyTextFromFile,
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
