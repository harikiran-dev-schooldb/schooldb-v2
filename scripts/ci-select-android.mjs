import { appendFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { classifyChanges } from "./ci-change-policy.mjs";

let result = { main: true, support: true };
if (process.env.GITHUB_EVENT_NAME === "pull_request") {
  try {
    const base = process.env.PR_BASE_SHA ?? "";
    const head = process.env.GITHUB_SHA ?? "";
    if (!/^[a-f0-9]{40}$/.test(base) || !/^[a-f0-9]{40}$/.test(head)) throw new Error("Missing commit SHAs");
    const parent = execFileSync("git", ["rev-parse", head + "^1"], { encoding: "utf8" }).trim();
    if (parent !== base) throw new Error("Unexpected merge base");
    const paths = execFileSync("git", ["diff", "--no-renames", "--name-only", "-z", base, head, "--"], { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 }).split("\0").filter(Boolean);
    result = classifyChanges(paths, process.env.GITHUB_EVENT_NAME);
  } catch {
    console.warn("Could not prove the change scope; running both Android suites.");
  }
}
appendFileSync(process.env.GITHUB_OUTPUT, "main=" + result.main + "\nsupport=" + result.support + "\n");
console.log("Android validation:", result);
