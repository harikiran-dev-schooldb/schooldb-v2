import test from "node:test";
import assert from "node:assert/strict";
import { classifyChanges } from "../scripts/ci-change-policy.mjs";
const cases = [
  [
    "web UI",
    [
      "src/components/ui/button.tsx"
    ],
    "pull_request",
    false,
    false
  ],
  [
    "school page",
    [
      "src/app/[schoolSlug]/(app)/students/page.tsx"
    ],
    "pull_request",
    false,
    false
  ],
  [
    "docs",
    [
      "README.md",
      "docs/guide.md"
    ],
    "pull_request",
    false,
    false
  ],
  [
    "main Android",
    [
      "android/app/src/main/Main.kt"
    ],
    "pull_request",
    true,
    false
  ],
  [
    "support Android",
    [
      "school-support-android/app/src/main/Main.kt"
    ],
    "pull_request",
    false,
    true
  ],
  [
    "both Android",
    [
      "android/a",
      "school-support-android/a"
    ],
    "pull_request",
    true,
    true
  ],
  [
    "API",
    [
      "src/app/api/v1/test/route.ts"
    ],
    "pull_request",
    true,
    true
  ],
  [
    "shared feature",
    [
      "src/features/reports/service.ts"
    ],
    "pull_request",
    true,
    true
  ],
  [
    "database",
    [
      "prisma/schema.prisma"
    ],
    "pull_request",
    true,
    true
  ],
  [
    "CI",
    [
      ".github/workflows/ci.yml"
    ],
    "pull_request",
    true,
    true
  ],
  [
    "unknown",
    [
      "package-lock.json"
    ],
    "pull_request",
    true,
    true
  ],
  [
    "mixed",
    [
      "android/a",
      "src/lib/auth.ts"
    ],
    "pull_request",
    true,
    true
  ],
  [
    "empty",
    [],
    "pull_request",
    true,
    true
  ],
  [
    "main push",
    [
      "README.md"
    ],
    "push",
    true,
    true
  ],
  [
    "manual",
    [
      "README.md"
    ],
    "workflow_dispatch",
    true,
    true
  ],
  [
    "merge queue",
    [
      "README.md"
    ],
    "merge_group",
    true,
    true
  ]
] as const;
for (const [name, paths, event, main, support] of cases) {
  test("CI change policy: " + name, () => {
    assert.deepEqual(classifyChanges([...paths], event), { main, support });
  });
}
