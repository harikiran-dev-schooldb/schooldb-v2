import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { isPublicPath } from "../src/lib/tenant-context.ts";

test("all scheduled cron paths in vercel.json are allowed through public middleware", () => {
  const vercelConfig = JSON.parse(
    readFileSync(new URL("../vercel.json", import.meta.url), "utf8"),
  ) as { crons: Array<{ path: string }> };

  assert.ok(vercelConfig.crons.length > 0);
  for (const cron of vercelConfig.crons) {
    assert.equal(
      isPublicPath(cron.path),
      true,
      `Expected ${cron.path} to be allowed by isPublicPath()`,
    );
  }
  assert.equal(isPublicPath("/api/cron/admissions-appointments"), true);
});
