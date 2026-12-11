import { readFileSync } from "node:fs";

const policy = JSON.parse(readFileSync(new URL("../config/production-secret-rotation.json", import.meta.url), "utf8"));
if (policy.version !== 1 || !Array.isArray(policy.credentials) || policy.credentials.length === 0) throw new Error("Invalid production secret-rotation policy.");
const names = new Set();
for (const item of policy.credentials) {
  if (!/^[A-Z][A-Z0-9_]+$/.test(item.name) || !Number.isInteger(item.maximumAgeDays) || item.maximumAgeDays < 1 || item.maximumAgeDays > 365) throw new Error(`Invalid rotation policy item: ${item.name || "unknown"}.`);
  if (names.has(item.name)) throw new Error(`Duplicate rotation policy item: ${item.name}.`);
  names.add(item.name);
}
if (process.argv.includes("--policy-only")) {
  console.log(`Secret rotation policy passed for ${names.size} credential classes.`);
  process.exit(0);
}
const now = Date.now();
const failures = policy.credentials.flatMap((item) => {
  const variable = `${item.name}_ROTATED_AT`;
  const value = process.env[variable];
  const timestamp = value ? Date.parse(value) : Number.NaN;
  if (!Number.isFinite(timestamp)) return [`${variable} is missing or invalid.`];
  const ageDays = (now - timestamp) / 86_400_000;
  return ageDays < 0 || ageDays > item.maximumAgeDays ? [`${item.name} rotation evidence is outside its ${item.maximumAgeDays}-day policy.`] : [];
});
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Production credential rotation evidence passed.");
}
