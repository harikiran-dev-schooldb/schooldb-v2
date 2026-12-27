const LOOP_SENDER_PATTERNS = [
  /^no-?reply@/i,
  /^mailer-daemon@/i,
  /^postmaster@/i,
  /^bounce/i,
  /^auto-?reply@/i,
];

export function shouldIgnoreInboundEmail(senderEmail: string): {
  ignore: boolean;
  reason?: string;
} {
  const normalized = senderEmail.trim().toLowerCase();
  if (!normalized || !normalized.includes("@")) {
    return { ignore: true, reason: "Invalid sender email address." };
  }
  if (LOOP_SENDER_PATTERNS.some((pattern) => pattern.test(normalized))) {
    return {
      ignore: true,
      reason: "Automated/no-reply sender skipped to prevent mail loops.",
    };
  }
  return { ignore: false };
}

export function estimateInboundSpamScore(subject: string, body: string): number {
  let score = 0;
  const combined = `${subject} ${body}`.toLowerCase();
  if (/(viagra|crypto giveaway|wire transfer|urgent lottery)/i.test(combined)) {
    score += 70;
  }
  if ((subject.match(/!/g) ?? []).length >= 4) score += 15;
  if (body.length > 25_000) score += 15;
  return Math.min(100, score);
}
