import { appendFileSync } from "node:fs";

export function summarizeStages(needs, emulatorsRequested = false) {
  const stages = Object.entries(needs).map(([name, value]) => ({ name, result: value?.result ?? "unknown" }));
  const counts = { passed: 0, failed: 0, skipped: 0, cancelled: 0, unknown: 0 };
  for (const stage of stages) {
    if (stage.result === "success") counts.passed += 1;
    else if (stage.result === "failure") counts.failed += 1;
    else if (stage.result === "skipped") counts.skipped += 1;
    else if (stage.result === "cancelled") counts.cancelled += 1;
    else counts.unknown += 1;
  }
  return { stages, counts, emulatorsRequested };
}

export function markdownSummary(summary) {
  const lines = [
    "## CI stage summary",
    "",
    `Passed: ${summary.counts.passed} · Failed: ${summary.counts.failed} · Skipped: ${summary.counts.skipped} · Cancelled: ${summary.counts.cancelled} · Unknown: ${summary.counts.unknown}`,
    "",
    "| Stage | Result |",
    "| --- | --- |",
    ...summary.stages.map(stage => `| ${stage.name} | ${stage.result} |`),
    "",
    summary.emulatorsRequested
      ? "Android emulator instrumentation was explicitly requested."
      : "Android emulator instrumentation was not requested and is reported as skipped; instrumentation APK compilation remains part of both routine Android builds.",
    "",
  ];
  return lines.join("\n");
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  let needs;
  try { needs = JSON.parse(process.env.CI_STAGE_RESULTS || "{}"); }
  catch { throw new Error("CI_STAGE_RESULTS must be valid GitHub needs JSON."); }
  const summary = summarizeStages(needs, process.env.EMULATORS_REQUESTED === "true");
  const markdown = markdownSummary(summary);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  else console.log(markdown);
  if (summary.counts.failed > 0 || summary.counts.cancelled > 0 || summary.counts.unknown > 0) process.exitCode = 1;
}
