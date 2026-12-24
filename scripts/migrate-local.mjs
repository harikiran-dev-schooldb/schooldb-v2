import dotenv from "dotenv";
import { spawnSync } from "node:child_process";

// Match next dev precedence without changing either environment file.
dotenv.config({ path: [".env.local", ".env"], quiet: true });
const runtime = new URL(process.env.DATABASE_URL || "postgresql://invalid");
const direct = new URL(process.env.DIRECT_DATABASE_URL || process.env.DATABASE_URL || "postgresql://invalid");
const localHosts = new Set(["localhost", "127.0.0.1", "[::1]"]);
if (![runtime, direct].every(url => localHosts.has(url.hostname)) ||
    runtime.hostname !== direct.hostname || runtime.port !== direct.port || runtime.pathname !== direct.pathname) {
  console.error("Stopped: local migrations require DATABASE_URL and DIRECT_DATABASE_URL to target the same local database.");
  process.exitCode = 1;
} else {
  console.log("Applying pending migrations to the local development database.");
  const run = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
    stdio: "inherit", env: process.env,
  });
  process.exitCode = run.status ?? 1;
}
