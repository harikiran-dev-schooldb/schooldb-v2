import { spawnSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const prismaCli = fileURLToPath(new URL("../node_modules/prisma/build/index.js", import.meta.url));

// Retry only Prisma's initial connection failure, not failed or partially
// applied migrations, credential failures, advisory-lock failures or timeouts.
export function isInitialConnectionFailure(output) {
  const codes = [...output.matchAll(/\b(?:Error(?: code)?\s*:\s*)?(P\d{4})\b/g)].map(match => match[1]);
  return /\bP1001\b/.test(output)
    && codes.every(code => code === "P1001")
    && !/Applying migration|Applied migration|migration failed|migration.*rolled back|advisory lock/i.test(output);
}

/**
 * @param {{
 *   run: () => { status: number | null, stdout?: string | null, stderr?: string | null, error?: unknown, signal?: string | null },
 *   sleep?: (ms: number) => Promise<unknown>,
 *   write?: (message: string) => void,
 *   env?: { DIRECT_DATABASE_URL?: string, DATABASE_URL?: string }
 * }} options
 */
export async function migrateWithRetry({ run, sleep = delay, write = console.log, env = process.env }) {
  if (!env.DIRECT_DATABASE_URL?.trim()) {
    write("DIRECT_DATABASE_URL is required for production migrations");
    return 1;
  }
  if (!env.DATABASE_URL?.trim()) {
    write("DATABASE_URL is required for Prisma configuration");
    return 1;
  }
  const waits = [5000, 15000, 30000];
  for (let attempt = 0; attempt <= waits.length; attempt++) {
    const result = run();
    const output = [result.stdout, result.stderr].filter(Boolean).join("\n");
    // Never echo connection strings, including credentials, into build logs.
    const safe = output.replace(/postgres(?:ql)?:\/\/[^\s"'\x60]+/gi, "[redacted database URL]");
    if (safe.trim()) write(safe.trimEnd());
    if (result.status === 0 && !result.error && !result.signal) return 0;
    if (result.error || result.signal || !isInitialConnectionFailure(output) || attempt === waits.length) {
      write("Database migration verification failed. Deployment stopped.");
      return typeof result.status === "number" && result.status !== 0 ? result.status : 1;
    }
    write("Temporary database connection failure; retrying migration verification in " + waits[attempt] / 1000 + " seconds.");
    await sleep(waits[attempt]);
  }
  return 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  process.exitCode = await migrateWithRetry({
    run: () => spawnSync(process.execPath, [prismaCli, "migrate", "deploy"], {
      env: process.env, encoding: "utf8", maxBuffer: 8 * 1024 * 1024,
    }),
  });
}
