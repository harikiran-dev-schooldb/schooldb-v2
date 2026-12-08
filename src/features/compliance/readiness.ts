export const READINESS_ISSUE_LABELS = {
  FULL_NAME: "Full name missing",
  PARENT_NAME: "Parent or guardian name missing",
  PARENT_CONTACT: "Parent contact missing",
  ADDRESS: "Address incomplete",
  PINCODE: "PIN code missing",
  JOINED_DATE: "Joining date missing",
  NATIONALITY: "Nationality missing",
  APAAR_ID: "APAAR ID missing",
  PEN_NO: "PEN missing",
} as const;

export type ReadinessIssue = keyof typeof READINESS_ISSUE_LABELS;

export type ApaarReadinessStage =
  | "MISSING_DATA"
  | "NEEDS_CONSENT"
  | "READY"
  | "SUBMITTED"
  | "GENERATED"
  | "REJECTED";

export type ApaarWorkflowInput = {
  fullName?: string | null;
  penNo?: string | null;
  apaarId?: string | null;
  consentStatus?: "PENDING" | "RECEIVED" | "DECLINED" | "NOT_REQUIRED" | null;
  workflowStatus?: "NOT_SUBMITTED" | "SUBMITTED" | "GENERATED" | "REJECTED" | null;
};

export type StudentReadinessInput = {
  fullName?: string | null;
  fatherName?: string | null;
  motherName?: string | null;
  guardianName?: string | null;
  fatherPhone?: string | null;
  motherPhone?: string | null;
  guardianPhone?: string | null;
  fatherEmail?: string | null;
  motherEmail?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  joinedDate?: Date | string | null;
  nationality?: string | null;
  apaarId?: string | null;
  penNo?: string | null;
};

function present(value: unknown) {
  return typeof value === "string" ? value.trim().length > 0 : Boolean(value);
}

export function apaarReadinessStage(input: ApaarWorkflowInput): ApaarReadinessStage {
  if (present(input.apaarId) || input.workflowStatus === "GENERATED") return "GENERATED";
  if (input.workflowStatus === "SUBMITTED") return "SUBMITTED";
  if (input.workflowStatus === "REJECTED") return "REJECTED";
  if (!present(input.fullName) || !present(input.penNo)) return "MISSING_DATA";
  if (input.consentStatus !== "RECEIVED") return "NEEDS_CONSENT";
  return "READY";
}

export function apaarSubmissionReady(input: ApaarWorkflowInput) {
  return apaarReadinessStage({ ...input, workflowStatus: "NOT_SUBMITTED" }) === "READY";
}

export function studentReadiness(input: StudentReadinessInput) {
  const issues: ReadinessIssue[] = [];
  const parentName = input.fatherName || input.motherName || input.guardianName;
  const parentContact =
    input.fatherPhone ||
    input.motherPhone ||
    input.guardianPhone ||
    input.fatherEmail ||
    input.motherEmail ||
    input.email;
  const addressComplete = input.address && input.city && input.state;

  if (!present(input.fullName)) issues.push("FULL_NAME");
  if (!present(parentName)) issues.push("PARENT_NAME");
  if (!present(parentContact)) issues.push("PARENT_CONTACT");
  if (!present(addressComplete)) issues.push("ADDRESS");
  if (!present(input.pincode)) issues.push("PINCODE");
  if (!input.joinedDate) issues.push("JOINED_DATE");
  if (!present(input.nationality)) issues.push("NATIONALITY");
  if (!present(input.apaarId)) issues.push("APAAR_ID");
  if (!present(input.penNo)) issues.push("PEN_NO");

  const totalChecks = Object.keys(READINESS_ISSUE_LABELS).length;
  const score = Math.round(((totalChecks - issues.length) / totalChecks) * 100);
  const coreIssues = issues.filter(
    (issue) => issue !== "APAAR_ID" && issue !== "PEN_NO",
  );

  return {
    score,
    issues,
    coreReady: coreIssues.length === 0,
    apaarReady: !issues.includes("APAAR_ID"),
    penReady: !issues.includes("PEN_NO"),
    parentContactAvailable: !issues.includes("PARENT_CONTACT"),
  };
}

export function csvCell(value: unknown) {
  let text = value == null ? "" : String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}
