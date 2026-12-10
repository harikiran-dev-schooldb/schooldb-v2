import path from "node:path";

const forbiddenNames = [
  /(^|\/)\.env(?:\..+)?$/i,
  /(^|\/)(?:google-services|service-account)[^/]*\.json$/i,
  /(^|\/)(?:keystore|keychain)\.(?:properties|jks|keystore|p12|pfx)$/i,
  /(^|\/)[^/]+\.(?:pem|key)$/i,
];

const contentRules = [
  ["private key", /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----[\s\S]{100,}-----END (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/],
  ["AWS access key", /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ["GitHub token", /\bgh[pousr]_[A-Za-z0-9]{30,}\b/],
  ["Stripe live secret", /\bsk_live_[A-Za-z0-9]{20,}\b/],
  ["Clerk live secret", /\bsk_live_[A-Za-z0-9]{20,}\b/],
  ["Google private key JSON", /"private_key"\s*:\s*"-----BEGIN[^\n]{100,}/],
  ["credential-bearing database URL", /postgres(?:ql)?:\/\/(?!schooldb:schooldb@localhost)(?!USER:PASSWORD@HOST)(?!user:placeholder@host)[^\s/:]+:[^\s/@]+@[^\s]+/i],
];

const allowedTrackedNames = new Set([".env.example"]);
const documentationExtensions = new Set([".md", ".txt"]);

export function scanTrackedFile(file, content) {
  const normalized = file.replaceAll("\\", "/");
  const findings = [];
  if (!allowedTrackedNames.has(normalized) && forbiddenNames.some((rule) => rule.test(normalized))) {
    findings.push({ file: normalized, kind: "forbidden credential filename" });
  }
  if (
    normalized === ".env.example"
    || normalized === "scripts/secret-scan-core.mjs"
    || normalized.startsWith(".agents/")
    || normalized.startsWith("tests/")
  ) return findings;
  const extension = path.extname(normalized).toLowerCase();
  for (const [kind, rule] of contentRules) {
    if (!rule.test(content)) continue;
    if (documentationExtensions.has(extension) && /(?:example|placeholder|synthetic|redacted)/i.test(content)) continue;
    findings.push({ file: normalized, kind });
  }
  return findings;
}

export function formatSecretFindings(findings) {
  return findings.map((item) => `${item.file}: ${item.kind}`).join("\n");
}
