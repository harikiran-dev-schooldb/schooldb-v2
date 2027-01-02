import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

import { formatSecretFindings, scanTrackedFile } from "./secret-scan-core.mjs";

const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
const findings = files.flatMap((file) => {
  let content = "";
  try {
    content = readFileSync(file, "utf8");
  } catch {
    return [];
  }
  return scanTrackedFile(file, content);
});

if (findings.length) {
  console.error("Potential workspace credentials detected:\n" + formatSecretFindings(findings));
  process.exitCode = 1;
} else {
  console.log(`Secret scan passed for ${files.length} tracked and new non-ignored files.`);
}
