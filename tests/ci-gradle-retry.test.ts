import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, delimiter } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const script = fileURLToPath(new URL("../scripts/ci-gradle-retry.sh", import.meta.url));
function exercise(mode: string) {
  const dir = mkdtempSync(join(tmpdir(), "schooldb-gradle-retry-"));
  try {
    const count = join(dir, "count");
    const fake = join(dir, "gradle");
    writeFileSync(join(dir, "sleep"), "#!/bin/bash\nexit 0\n", {mode: 0o700});
    writeFileSync(fake, `#!/bin/bash
set -eu
n=0
if [ -f "$COUNT" ]; then n=$(cat "$COUNT"); fi
n=$((n+1))
echo "$n" > "$COUNT"
case "$MODE" in
  success) exit 0 ;;
  recover) if [ "$n" -eq 2 ]; then exit 0; fi ;;
  compiler) echo 'e: Unresolved reference'; exit 7 ;;
  mixed) echo 'e: Unresolved reference' ;;
esac
echo 'Could not download dependency from MavenRepo'
echo 'Received status code 429 from server: Too Many Requests'
exit 7
`, {mode: 0o700});
    const result = spawnSync("bash", [script, fake, "lintDebug", "assembleDebug"], {
      env: {...process.env, PATH: dir + delimiter + process.env.PATH, COUNT: count, MODE: mode},
      encoding: "utf8",
      timeout: 10000,
    });
    assert.ifError(result.error);
    return { status: result.status, attempts: Number(readFileSync(count, "utf8")) };
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
}

test("Gradle wrapper succeeds without retries", {skip: process.platform === "win32"}, () => {
  assert.deepEqual(exercise("success"), {status: 0, attempts: 1});
});
test("Gradle wrapper retries dependency rate limiting", {skip: process.platform === "win32"}, () => {
  assert.deepEqual(exercise("recover"), {status: 0, attempts: 2});
});
test("Gradle wrapper fails after three rate-limit attempts", {skip: process.platform === "win32"}, () => {
  assert.deepEqual(exercise("persistent"), {status: 7, attempts: 3});
});
test("Gradle wrapper never retries compiler failures", {skip: process.platform === "win32"}, () => {
  assert.deepEqual(exercise("compiler"), {status: 7, attempts: 1});
  assert.deepEqual(exercise("mixed"), {status: 7, attempts: 1});
});
