export type RecoveryTone = "POLITE" | "FIRM" | "URGENT";

export type OverdueRecoveryItem = {
  studentId: string;
  studentName: string;
  admissionNo: string;
  classSection: string;
  phone: string | null;
  whatsappPhone: string | null;
  outstandingAmount: number;
  installmentCount: number;
  installmentNames: string[];
  oldestDueDate: string;
  daysOverdue: number;
};

export type OverdueRecoveryPayload = {
  schoolName: string;
  directUpiId: string | null;
  totalOutstanding: number;
  totalFamilies: number;
  truncated: boolean;
  items: OverdueRecoveryItem[];
};

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function normalizeIndianWhatsAppPhone(
  raw: string | null | undefined,
): string | null {
  if (!raw) return null;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return null;
}

function summarizeInstallments(names: string[], totalCount: number): string {
  const unique = [...new Set(names.filter(Boolean))];
  if (unique.length === 0) {
    return `${totalCount} overdue installment${totalCount === 1 ? "" : "s"}`;
  }
  const shown = unique.slice(0, 3);
  const remaining = Math.max(0, totalCount - shown.length);
  return remaining > 0
    ? `${shown.join(", ")} (+${remaining} more)`
    : shown.join(", ");
}

export function formatOverdueRecoveryMessage(input: {
  schoolName: string;
  directUpiId: string | null;
  item: OverdueRecoveryItem;
  tone: RecoveryTone;
}): string {
  const { schoolName, directUpiId, item, tone } = input;
  const amount = inr.format(Math.round(item.outstandingAmount));
  const installments = summarizeInstallments(
    item.installmentNames,
    item.installmentCount,
  );
  const dueLine =
    item.daysOverdue > 0
      ? `Pending since: ${item.oldestDueDate} (${item.daysOverdue} day${item.daysOverdue === 1 ? "" : "s"} overdue)`
      : `Pending since: ${item.oldestDueDate}`;

  const intro =
    tone === "POLITE"
      ? `Warm greetings from *${schoolName}*. This is a gentle reminder regarding the pending school fee for *${item.studentName}* (${item.admissionNo}, ${item.classSection}).`
      : tone === "FIRM"
        ? `Greetings from *${schoolName}*. School fee payment for *${item.studentName}* (${item.admissionNo}, ${item.classSection}) is now overdue and requires your attention.`
        : `Urgent notice from *${schoolName}*: Fee payment for *${item.studentName}* (${item.admissionNo}, ${item.classSection}) is overdue by ${item.daysOverdue} day${item.daysOverdue === 1 ? "" : "s"}. Please clear it immediately to avoid late-fee escalation.`;

  const lines = [
    intro,
    "",
    `• Amount due: *${amount}*`,
    `• Installments: ${installments}`,
    `• ${dueLine}`,
  ];

  if (directUpiId) {
    lines.push(`• Direct UPI (₹0 extra fee): \`${directUpiId}\``);
  }

  lines.push("");
  lines.push(
    tone === "POLITE"
      ? "Please share the payment reference once completed, or ignore this message if already paid. Thank you!"
      : "If you have already paid, please share the transaction reference so we can update your receipt. Thank you.",
  );

  return lines.join("\n");
}

export function buildWhatsAppDeepLink(
  rawPhone: string | null | undefined,
  message: string,
): string | null {
  const normalized = normalizeIndianWhatsAppPhone(rawPhone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
