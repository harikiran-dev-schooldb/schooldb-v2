import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const trackedFiles = execFileSync("git", ["ls-files", "-z"])
  .toString("utf8")
  .split("\0")
  .filter(Boolean);

const conflictMarker = /^(?:<{7}(?:\s.*)?|\|{7}(?:\s.*)?|={7}\s*|>{7}(?:\s.*)?)$/;
const conflicts = [];

for (const file of trackedFiles) {
  let contents;

  try {
    contents = readFileSync(file);
  } catch {
    continue;
  }

  // Binary files cannot contain source-level merge conflicts.
  if (contents.includes(0)) {
    continue;
  }

  const lines = contents.toString("utf8").split(/\r?\n/);

  for (const [index, line] of lines.entries()) {
    if (conflictMarker.test(line)) {
      conflicts.push(`${file}:${index + 1}: ${line}`);
    }
  }
}

if (conflicts.length > 0) {
  console.error("Unresolved Git conflict markers found:\n");
  console.error(conflicts.join("\n"));
  process.exit(1);
}

console.log(`Checked ${trackedFiles.length} tracked files: no conflict markers found.`);
