import { TEMPLATE_VARIABLES, type CommunicationLanguage } from "./constants.ts";

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function sanitizeActionUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function extractTemplateVariables(text: string): string[] {
  const matches = new Set<string>();
  const regex = /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g;
  let match: RegExpExecArray | null = regex.exec(text);
  while (match !== null) {
    matches.add(match[1]);
    match = regex.exec(text);
  }
  return [...matches];
}

export function validateTemplateVariables(input: {
  templateText: string;
  declaredVariables?: readonly string[];
  values?: Record<string, string | number | null | undefined>;
}): {
  used: string[];
  unknown: string[];
  missingValues: string[];
  valid: boolean;
} {
  const allowed = new Set<string>([
    ...TEMPLATE_VARIABLES,
    ...(input.declaredVariables ?? []),
  ]);
  const used = extractTemplateVariables(input.templateText);
  const unknown = used.filter((key) => !allowed.has(key));
  const missingValues = input.values
    ? used.filter((key) => {
        const val = input.values?.[key];
        return val === undefined || val === null || String(val).trim() === "";
      })
    : [];

  return {
    used,
    unknown,
    missingValues,
    valid: unknown.length === 0 && missingValues.length === 0,
  };
}

export function interpolateText(
  template: string,
  values: Record<string, string | number | null | undefined>,
  escapeForHtml = false,
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_full, key: string) => {
    const raw = values[key];
    const text = raw === undefined || raw === null ? "" : String(raw);
    return escapeForHtml ? escapeHtml(text) : text;
  });
}

export function renderBrandedEmail(input: {
  schoolName: string;
  schoolLogoUrl?: string | null;
  accentColor?: string | null;
  language?: CommunicationLanguage;
  subject: string;
  preheader?: string | null;
  headerText?: string | null;
  bodyText: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  footerText?: string | null;
  variables: Record<string, string | number | null | undefined>;
}): { subject: string; text: string; html: string } {
  const accent =
    input.accentColor && /^#[0-9a-f]{6}$/i.test(input.accentColor.trim())
      ? input.accentColor.trim()
      : "#2345C8";
  const lang = input.language ?? "en";

  const subject = interpolateText(input.subject, input.variables, false);
  const preheader = input.preheader
    ? interpolateText(input.preheader, input.variables, false)
    : "";
  const headerText = input.headerText
    ? interpolateText(input.headerText, input.variables, false)
    : input.schoolName;
  const plainBody = interpolateText(input.bodyText, input.variables, false);
  const safeCtaUrl = sanitizeActionUrl(
    input.ctaUrl ? interpolateText(input.ctaUrl, input.variables, false) : null,
  );
  const rawSafeLogoUrl = sanitizeActionUrl(input.schoolLogoUrl);
  const safeLogoUrl =
    rawSafeLogoUrl && /^https?:\/\//i.test(rawSafeLogoUrl)
      ? rawSafeLogoUrl
      : null;
  const ctaLabel = input.ctaLabel
    ? interpolateText(input.ctaLabel, input.variables, false)
    : null;
  const footerText = input.footerText
    ? interpolateText(input.footerText, input.variables, false)
    : `Sent securely via SchoolDB for ${input.schoolName}.`;
  const showEyebrow =
    headerText.trim().toLowerCase() !== input.schoolName.trim().toLowerCase();

  const htmlParagraphs = plainBody
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map(
      (block) =>
        `<p style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#1e293b;">${escapeHtml(block).replaceAll("\n", "<br/>")}</p>`,
    )
    .join("");

  const textParts = [
    headerText,
    "",
    plainBody,
    ...(safeCtaUrl && ctaLabel ? ["", `${ctaLabel}: ${safeCtaUrl}`] : []),
    "",
    "---",
    footerText,
  ];

  const html = `<!doctype html>
<html lang="${escapeHtml(lang)}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Noto Sans Telugu','Noto Sans Devanagari',sans-serif;">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>` : ""}
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:${accent};padding:20px 24px;color:#ffffff;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  ${
                    safeLogoUrl
                      ? `<td style="width:44px;vertical-align:middle;padding-right:12px;"><img src="${escapeHtml(safeLogoUrl)}" alt="${escapeHtml(input.schoolName)}" width="36" height="36" style="display:block;border-radius:8px;background:#ffffff;object-fit:contain;" /></td>`
                      : ""
                  }
                  <td style="vertical-align:middle;">
                    ${showEyebrow ? `<div style="font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.9;">${escapeHtml(input.schoolName)}</div>` : ""}
                    <div style="font-size:18px;font-weight:800;margin-top:${showEyebrow ? "2px" : "0"};">${escapeHtml(headerText)}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              ${htmlParagraphs}
              ${
                safeCtaUrl && ctaLabel
                  ? `<div style="margin:22px 0 8px;"><a href="${escapeHtml(safeCtaUrl)}" style="display:inline-block;background:${accent};color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;padding:12px 22px;border-radius:10px;">${escapeHtml(ctaLabel)}</a></div>`
                  : ""
              }
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 24px;font-size:12px;line-height:1.5;color:#64748b;">
              ${escapeHtml(footerText)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text: textParts.join("\n"), html };
}
