import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { consumeRateLimit } from "@/lib/rate-limit";
import { isRouteAllowed } from "@/lib/route-access";
import { hasModuleAccess, type StaffPermissionModule } from "@/lib/staff-permissions";
import { formatMetric } from "@/features/school-assistant/core";
import { getSchoolAnalyticsSnapshot, getWorkflowCounts } from "./repository";
import {
  VOICE_PERSONAS,
  VOICE_TOOL_DECLARATIONS,
  type GeminiFunctionDeclaration,
  type VoicePersonaId,
  type VoiceSessionPayload,
  type VoiceToolExecutionResult,
  type VoiceToolName,
} from "./types";

const DEFAULT_LIVE_MODEL = "gemini-live-1";
const AUTH_TOKEN_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/auth_tokens";
const LIVE_WS_BASE_URL =
  "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained";

const TOOL_ACCESS: Record<
  Exclude<VoiceToolName, "get_school_overview">,
  { route: string; module: StaffPermissionModule }
> = {
  get_attendance_summary: {
    route: "attendance/reports/low",
    module: "ATTENDANCE",
  },
  get_fee_summary: {
    route: "fees/outstanding",
    module: "FEES",
  },
  get_student_strength: {
    route: "students",
    module: "STUDENTS",
  },
  get_pending_workflows: {
    route: "strategic-workflows",
    module: "SUPPORT",
  },
};

export async function authorizeVoiceActor(schoolSlug?: string) {
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  if (
    !["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role) ||
    !hasModuleAccess(actor, "REPORTS", "VIEW") ||
    !isRouteAllowed(actor.school, "management-analytics") ||
    !isMemberRouteAllowed(actor, "management-analytics")
  ) {
    throw new ApiError(403, "School analytics administrator access required.");
  }
  return actor;
}

type VoiceActor = Awaited<ReturnType<typeof authorizeVoiceActor>>;

function allowedToolsForActor(actor: VoiceActor): GeminiFunctionDeclaration[] {
  const permitted = new Set<VoiceToolName>();
  for (const [toolName, access] of Object.entries(TOOL_ACCESS) as [
    Exclude<VoiceToolName, "get_school_overview">,
    { route: string; module: StaffPermissionModule },
  ][]) {
    if (
      isRouteAllowed(actor.school, access.route) &&
      isMemberRouteAllowed(actor, access.route) &&
      hasModuleAccess(actor, access.module, "VIEW")
    ) {
      permitted.add(toolName);
    }
  }
  if (permitted.size > 0) {
    permitted.add("get_school_overview");
  }
  return VOICE_TOOL_DECLARATIONS.filter((decl) => permitted.has(decl.name));
}

function buildSystemInstruction(
  schoolName: string,
  personaId: VoicePersonaId,
): string {
  const persona = VOICE_PERSONAS[personaId];
  return [
    `You are the live voice assistant for ${schoolName} inside SchoolDB.`,
    persona.stylePrompt,
    "Rules:",
    "1. Always use the provided tools to fetch live school metrics before quoting any numbers. Never invent figures.",
    "2. Keep spoken replies brief (1 to 3 sentences) unless the user explicitly asks for a detailed breakdown.",
    "3. You only have read-only access to authorized aggregate school reports and workflow counts. If asked to modify records, send messages, or reveal personal student/parent contact details, politely explain that those actions must be done in the corresponding SchoolDB workspace.",
    "4. Speak currency amounts naturally in Indian Rupees (INR).",
  ].join("\n");
}

export async function createVoiceSession(params: {
  schoolSlug?: string;
  persona: VoicePersonaId;
}): Promise<VoiceSessionPayload> {
  const actor = await authorizeVoiceActor(params.schoolSlug);
  const tools = allowedToolsForActor(actor);
  if (tools.length === 0) {
    throw new ApiError(403, "No voice assistant reporting modules are enabled for your account.");
  }

  const rate = await consumeRateLimit(
    "voice-assistant-session",
    `${actor.schoolId}:${actor.userId}`,
    10,
    60_000,
  );
  if (!rate.allowed) {
    throw new ApiError(429, "Too many voice session requests. Please wait a minute.");
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ApiError(
      503,
      "Gemini voice assistant is not configured. Add GEMINI_API_KEY to your server environment.",
    );
  }

  const model = process.env.GEMINI_LIVE_MODEL?.trim() || DEFAULT_LIVE_MODEL;
  const persona = VOICE_PERSONAS[params.persona];
  const now = Date.now();
  const expireTime = new Date(now + 30 * 60_000).toISOString();
  const newSessionExpireTime = new Date(now + 2 * 60_000).toISOString();

  const tokenRes = await fetch(AUTH_TOKEN_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({
      uses: 1,
      expireTime,
      newSessionExpireTime,
    }),
  });

  if (!tokenRes.ok) {
    const errText = await tokenRes.text().catch(() => "");
    console.error(`[voice-assistant] token mint failed (${tokenRes.status}): ${errText.slice(0, 300)}`);
    throw new ApiError(
      502,
      "Unable to start Gemini Live voice session. Verify GEMINI_API_KEY and Live API access.",
    );
  }

  const tokenPayload = (await tokenRes.json()) as { name?: string };
  if (!tokenPayload.name) {
    throw new ApiError(502, "Gemini Live API did not return an ephemeral token.");
  }

  const token = tokenPayload.name;
  const websocketUrl = `${LIVE_WS_BASE_URL}?access_token=${encodeURIComponent(token)}`;

  return {
    token,
    websocketUrl,
    model: model.startsWith("models/") ? model : `models/${model}`,
    persona: persona.id,
    voiceName: persona.voiceName,
    systemInstruction: buildSystemInstruction(actor.school.name, persona.id),
    tools,
    expiresAt: expireTime,
    schoolName: actor.school.name,
  };
}

export async function executeVoiceTool(params: {
  schoolSlug?: string;
  name: VoiceToolName;
}): Promise<VoiceToolExecutionResult> {
  const actor = await authorizeVoiceActor(params.schoolSlug);
  const allowed = new Set(allowedToolsForActor(actor).map((t) => t.name));

  if (!allowed.has(params.name)) {
    throw new ApiError(403, `Tool ${params.name} is not permitted for your account.`);
  }

  const rate = await consumeRateLimit(
    "voice-assistant-tool",
    `${actor.schoolId}:${actor.userId}`,
    30,
    60_000,
  );
  if (!rate.allowed) {
    throw new ApiError(429, "Voice tool rate limit reached. Please wait a moment.");
  }

  if (params.name === "get_pending_workflows") {
    const counts = await getWorkflowCounts(actor.schoolId);
    return {
      tool: params.name,
      ok: true,
      summary: `${counts.open} open workflows, ${counts.overdue} overdue, ${counts.interventions} open student interventions.`,
      data: counts,
    };
  }

  const report = await getSchoolAnalyticsSnapshot(actor.schoolId);
  if (!report) {
    return {
      tool: params.name,
      ok: false,
      summary: "No active academic year is configured for this school.",
      data: {},
    };
  }

  if (params.name === "get_attendance_summary") {
    const data = {
      academicYear: report.scope.academicYearName,
      attendancePercentage: report.attendance.percentage,
      lowAttendanceStudents: report.attendance.lowCount,
      thresholdPercentage: report.settings.lowAttendanceThreshold,
      sessionsRecorded: report.attendance.sessions,
    };
    return {
      tool: params.name,
      ok: true,
      summary:
        report.attendance.total > 0
          ? `Attendance is ${formatMetric(report.attendance.percentage, "percent")} with ${report.attendance.lowCount} students below the ${report.settings.lowAttendanceThreshold}% threshold.`
          : "No attendance has been recorded in this period.",
      data,
    };
  }

  if (params.name === "get_fee_summary") {
    const data = {
      academicYear: report.scope.academicYearName,
      collectedInr: report.fees.collected,
      outstandingInr: report.fees.outstanding,
      collectionEfficiencyPercent: report.fees.collectionEfficiency,
      overdueInstallmentCount: report.fees.overdueAlert.count,
    };
    return {
      tool: params.name,
      ok: true,
      summary: `Collected ${formatMetric(report.fees.collected, "money")}, outstanding ${formatMetric(report.fees.outstanding, "money")}, with ${report.fees.overdueAlert.count} overdue installments.`,
      data,
    };
  }

  if (params.name === "get_student_strength") {
    const classes = report.students.classes.slice(0, 12).map((c) => ({
      className: c.name,
      students: c.count,
    }));
    return {
      tool: params.name,
      ok: true,
      summary: `${formatMetric(report.students.total)} active enrolled students across ${report.students.classes.length} classes.`,
      data: {
        academicYear: report.scope.academicYearName,
        totalStudents: report.students.total,
        classes,
      },
    };
  }

  // get_school_overview
  const workflows = allowed.has("get_pending_workflows")
    ? await getWorkflowCounts(actor.schoolId)
    : null;

  const overview: Record<string, unknown> = {
    schoolName: actor.school.name,
    academicYear: report.scope.academicYearName,
    period: `${report.scope.from} to ${report.scope.to}`,
  };
  if (allowed.has("get_student_strength")) {
    overview.totalStudents = report.students.total;
  }
  if (allowed.has("get_attendance_summary")) {
    overview.attendancePercentage = report.attendance.percentage;
    overview.lowAttendanceCount = report.attendance.lowCount;
  }
  if (allowed.has("get_fee_summary")) {
    overview.feesCollectedInr = report.fees.collected;
    overview.feesOutstandingInr = report.fees.outstanding;
    overview.overdueInstallments = report.fees.overdueAlert.count;
  }
  if (workflows) {
    overview.openWorkflows = workflows.open;
    overview.overdueWorkflows = workflows.overdue;
  }

  return {
    tool: "get_school_overview",
    ok: true,
    summary: `Overview ready for ${actor.school.name} (${report.scope.academicYearName}).`,
    data: overview,
  };
}
