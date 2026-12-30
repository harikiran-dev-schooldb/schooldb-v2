import { NextResponse } from "next/server";
import { z } from "zod";

import { attendanceService } from "@/features/attendance/services/attendance.service";
import { getFeeDashboard } from "@/features/fees/services/fee-dashboard.service";
import { indiaDateRange } from "@/features/fees/services/fee-date-range";
import { outstandingFeesService } from "@/features/fees/services/outstanding-fees.service";
import { canManageSchoolPrivacy } from "@/features/privacy/privacy-policy";
import { getAnalyticsSettings } from "@/features/reports/analytics-settings";
import { getBirthdaySummary } from "@/features/students/services/birthday-summary.service";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";
import { isRouteAllowed } from "@/lib/route-access";
import { hasModuleAccess } from "@/lib/staff-permissions";

export const dynamic = "force-dynamic";

const DEFAULT_COPILOT_MODEL = "gemini-2.5-flash";
const FALLBACK_COPILOT_MODEL = "gemini-2.0-flash";
const ADMIN_ROLES = ["SUPER_ADMIN", "SCHOOL_ADMIN"];

const ALLOWED_ROUTES = new Set([
  "dashboard",
  "attendance",
  "fees/dashboard",
  "fees/outstanding",
  "fees/collection",
  "admissions/reviews",
  "privacy-security",
  "birthdays",
  "reports",
  "students",
  "teachers",
  "timetables",
  "management-analytics",
]);

const REQUEST_SCHEMA = z.object({
  question: z.string().trim().min(2).max(400).optional(),
  mode: z.enum(["ask", "briefing"]).default("ask"),
  lang: z.enum(["en-IN", "hi-IN", "te-IN"]).default("en-IN"),
  persona: z.enum(["jarvis", "siri"]).default("jarvis"),
  schoolSlug: z.string().trim().min(1).max(120).optional(),
});

const MODEL_OUTPUT_SCHEMA = z.object({
  title: z.string().trim().min(1).max(60),
  headline: z.string().trim().min(1).max(60),
  subtitle: z.string().trim().min(1).max(260),
  spokenText: z.string().trim().min(1).max(520),
  metrics: z
    .array(
      z.object({
        label: z.string().trim().min(1).max(28),
        value: z.string().trim().min(1).max(32),
      }),
    )
    .max(4)
    .default([]),
  suggestedRoute: z.string().trim().nullable().optional(),
  ctaLabel: z.string().trim().max(40).nullable().optional(),
});

const LANG_LABEL: Record<"en-IN" | "hi-IN" | "te-IN", string> = {
  "en-IN": "English (India)",
  "hi-IN": "Hindi (natural Devanagari script for spokenText/subtitle)",
  "te-IN": "Telugu (natural Telugu script for spokenText/subtitle)",
};

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

async function callGeminiCopilot(params: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(params.model)}:generateContent`;
  return fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": params.apiKey,
    },
    signal: AbortSignal.timeout(18_000),
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: params.systemPrompt }],
      },
      contents: [{ role: "user", parts: [{ text: params.userPrompt }] }],
      generationConfig: {
        temperature: 0.25,
        maxOutputTokens: 700,
        responseMimeType: "application/json",
      },
    }),
  });
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json().catch(() => null);
    const parsed = REQUEST_SCHEMA.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid copilot request." }, { status: 400 });
    }

    const { mode, lang, persona, schoolSlug } = parsed.data;
    const question =
      mode === "briefing"
        ? "Give me a concise executive morning briefing for today."
        : parsed.data.question?.trim() || "";
    if (!question) {
      return NextResponse.json({ error: "Please provide a question." }, { status: 400 });
    }

    const headerSlug = request.headers.get("x-school-slug") ?? undefined;
    const actor = await requireMembership(schoolSlug ?? headerSlug);
    const isAdmin = ADMIN_ROLES.includes(actor.role);
    const schoolId = actor.schoolId;

    const rate = await consumeRateLimit(
      "jarvis-copilot",
      `${schoolId}:${actor.userId}`,
      20,
      60_000,
    ).catch(() => ({ allowed: true, remaining: 1, retryAfterSeconds: 1 }));
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many copilot questions. Please wait a minute." },
        { status: 429 },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini AI Copilot is not configured yet. Add GEMINI_API_KEY." },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

    // Build STRICTLY aggregate, role-scoped, PII-free snapshot (zero phone/email/parent/vault data).
    const now = new Date();
    const indiaDate = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
    const todayUtc = new Date(`${indiaDate}T00:00:00.000Z`);
    const { monthStart } = indiaDateRange(now);

    const canAttendance =
      hasModuleAccess(actor, "ATTENDANCE", "VIEW") &&
      (isRouteAllowed(actor.school, "attendance") || isRouteAllowed(actor.school, "attendance/dashboard"));
    const canFees =
      hasModuleAccess(actor, "FEES", "VIEW") &&
      (isRouteAllowed(actor.school, "fees/dashboard") ||
        isRouteAllowed(actor.school, "fees/collection") ||
        isRouteAllowed(actor.school, "fees/outstanding"));
    const canStaff =
      hasModuleAccess(actor, "STAFF", "VIEW") &&
      (isRouteAllowed(actor.school, "teachers") || isRouteAllowed(actor.school, "staff-operations"));
    const canPrivacy = canManageSchoolPrivacy(actor);

    const [academicYear, analyticsSettings] = await Promise.all([
      prisma.academicYear.findFirst({
        where: { schoolId, active: true },
        orderBy: { startDate: "desc" },
        select: { id: true, name: true },
      }),
      getAnalyticsSettings(schoolId),
    ]);
    const academicYearId = academicYear?.id;

    const [
      studentCount,
      teacherCount,
      classCount,
      attendance,
      fees,
      outstanding,
      birthdaySummary,
      pendingAdmissions,
      admissionsThisMonth,
      pendingStudentLeaves,
      pendingStaffLeaves,
      pendingUpiPayments,
      openSupportTickets,
      overdueLibraryLoans,
      privacyAccessPending,
      privacyRevealPending,
      privacyChangePending,
    ] = await Promise.all([
      isAdmin || hasModuleAccess(actor, "STUDENTS", "VIEW")
        ? prisma.student.count({ where: { schoolId, status: "ACTIVE" } })
        : Promise.resolve(null),
      canStaff ? prisma.teacher.count({ where: { schoolId, active: true } }) : Promise.resolve(null),
      prisma.class.count({ where: { schoolId, active: true } }),
      canAttendance
        ? attendanceService
            .dashboard(schoolId, {
              threshold: analyticsSettings.lowAttendanceThreshold,
              lateCountsAsPresent: analyticsSettings.lateCountsAsPresent,
            })
            .catch(() => null)
        : Promise.resolve(null),
      canFees && academicYearId ? getFeeDashboard(schoolId, academicYearId).catch(() => null) : Promise.resolve(null),
      canFees ? outstandingFeesService.summary({ schoolId, academicYearId }).catch(() => null) : Promise.resolve(null),
      isAdmin && isRouteAllowed(actor.school, "birthdays")
        ? getBirthdaySummary(schoolId, now).catch(() => ({ birthdays: [], total: 0 }))
        : Promise.resolve(null),
      isAdmin && isRouteAllowed(actor.school, "admissions")
        ? prisma.admissionApplication.count({ where: { schoolId, status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }).catch(() => 0)
        : Promise.resolve(null),
      isAdmin && isRouteAllowed(actor.school, "admissions")
        ? prisma.admissionApplication.count({ where: { schoolId, submittedAt: { gte: monthStart } } }).catch(() => 0)
        : Promise.resolve(null),
      isAdmin && isRouteAllowed(actor.school, "leave-requests")
        ? prisma.leaveRequest.count({ where: { schoolId, status: "PENDING", student: { status: "ACTIVE" } } }).catch(() => 0)
        : Promise.resolve(null),
      isAdmin && isRouteAllowed(actor.school, "staff-operations")
        ? prisma.staffLeaveRequest.count({ where: { schoolId, status: "PENDING" } }).catch(() => 0)
        : Promise.resolve(null),
      canFees && isRouteAllowed(actor.school, "fees/upi-verification")
        ? prisma.directUpiPaymentSubmission
            .count({ where: { schoolId, status: "PENDING", studentEnrollment: { student: { status: "ACTIVE" } } } })
            .catch(() => 0)
        : Promise.resolve(null),
      isAdmin && isRouteAllowed(actor.school, "queries")
        ? prisma.supportTicket
            .count({ where: { schoolId, status: { in: ["OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING", "REOPENED"] } } })
            .catch(() => 0)
        : Promise.resolve(null),
      isAdmin && isRouteAllowed(actor.school, "library")
        ? prisma.libraryLoan.count({ where: { schoolId, returnedAt: null, dueAt: { lt: todayUtc } } }).catch(() => 0)
        : Promise.resolve(null),
      canPrivacy
        ? prisma.contactAccessRequest.count({ where: { schoolId, status: "PENDING" } }).catch(() => 0)
        : Promise.resolve(null),
      canPrivacy
        ? prisma.contactRevealRequest.count({ where: { schoolId, status: "PENDING", expiresAt: { gt: now } } }).catch(() => 0)
        : Promise.resolve(null),
      canPrivacy
        ? prisma.contactChangeRequest.count({ where: { schoolId, status: "PENDING" } }).catch(() => 0)
        : Promise.resolve(null),
    ]);

    const snapshot = {
      schoolName: actor.school.name,
      role: actor.role,
      dateIndia: indiaDate,
      academicYear: academicYear?.name ?? "Not set",
      overview: {
        activeStudents: studentCount,
        activeTeachers: teacherCount,
        activeClasses: classCount,
      },
      attendanceToday: attendance
        ? {
            present: attendance.summary.present,
            absent: attendance.summary.absent,
            late: attendance.summary.late,
            leave: attendance.summary.leave,
            attendancePercentage: attendance.summary.attendancePercentage,
            lowAttendanceStudents: attendance.alerts.lowAttendanceCount,
            lowAttendanceThresholdPct: attendance.alerts.threshold,
            topClassesToday: attendance.topClasses.map((c) => ({
              className: c.className,
              attendancePercentage: c.attendancePercentage,
              present: c.present,
              total: c.totalStudents,
            })),
          }
        : "not_permitted_or_unavailable",
      fees:
        fees || outstanding
          ? {
              collectedTodayFormatted: formatInr(fees?.collection.today ?? 0),
              collectedTodayCount: fees?.collection.todayPaymentCount ?? 0,
              collectedThisMonthFormatted: formatInr(fees?.collection.thisMonth ?? 0),
              collectedPreviousMonthFormatted: formatInr(fees?.collection.previousMonth ?? 0),
              expensesThisMonthFormatted: formatInr(fees?.collection.thisMonthExpenses ?? 0),
              netCashFlowThisMonthFormatted: formatInr(fees?.collection.netCashFlow ?? 0),
              outstandingFormatted: formatInr(outstanding?.outstanding ?? 0),
              outstandingInstallments: outstanding?.installmentCount ?? 0,
            }
          : "not_permitted_or_unavailable",
      pendingQueue: {
        pendingAdmissions,
        admissionsThisMonth,
        pendingStudentLeaves,
        pendingStaffLeaves,
        pendingUpiPayments,
        openSupportTickets,
        overdueLibraryLoans,
        todayBirthdayCount: birthdaySummary ? birthdaySummary.total : null,
        pendingPrivacyRequests: canPrivacy
          ? (privacyAccessPending ?? 0) + (privacyRevealPending ?? 0) + (privacyChangePending ?? 0)
          : null,
      },
      note: "Only aggregate school counts are available. No personal contact info, phone numbers, or emails are shared.",
    };

    const allowedRouteList = Array.from(ALLOWED_ROUTES).filter(
      (route) => isRouteAllowed(actor.school, route) && isMemberRouteAllowed(actor, route),
    );

    const personaInstruction =
      persona === "jarvis"
        ? "Tone: Calm, composed, crisp executive AI assistant (inspired by Jarvis)."
        : "Tone: Warm, snappy, concise everyday voice assistant (inspired by Siri).";

    const systemPrompt = [
      `You are the SchoolDB AI voice copilot for "${actor.school.name}".`,
      personaInstruction,
      `Reply language for subtitle and spokenText: ${LANG_LABEL[lang]}. Keep title, headline, and metric labels short and crisp.`,
      "STRICT RULES:",
      "1. Use ONLY the exact numbers present in the JSON snapshot. NEVER invent, guess, or extrapolate missing numbers.",
      "2. If a field is null or 'not_permitted_or_unavailable', clearly say that metric is not enabled for this role.",
      "3. Never claim you modified records, sent WhatsApp messages, or revealed phone numbers — explain read-only status briefly if asked to take an action.",
      "4. Keep spokenText concise (1-3 natural sentences for Q&A, or 3-4 crisp sentences for morning briefing) formatted cleanly for spoken TTS in Indian Rupees.",
      `5. suggestedRoute MUST be either null or one of: ${allowedRouteList.join(", ")}.`,
      "6. Return valid JSON ONLY with keys: title, headline, subtitle, spokenText, metrics (array of up to 4 {label, value}), suggestedRoute, ctaLabel.",
    ].join("\n");

    const userPrompt = [
      mode === "briefing" ? "MODE: EXECUTIVE MORNING BRIEFING" : "MODE: LIVE Q&A",
      `USER QUESTION: ${question}`,
      `LIVE SCHOOL SNAPSHOT (JSON): ${JSON.stringify(snapshot)}`,
    ].join("\n\n");

    const primaryModel = process.env.GEMINI_COPILOT_MODEL?.trim() || DEFAULT_COPILOT_MODEL;
    let upstream = await callGeminiCopilot({ apiKey, model: primaryModel, systemPrompt, userPrompt });
    if (upstream.status === 404 && primaryModel !== FALLBACK_COPILOT_MODEL) {
      upstream = await callGeminiCopilot({ apiKey, model: FALLBACK_COPILOT_MODEL, systemPrompt, userPrompt });
    }

    if (!upstream.ok) {
      const errSnippet = (await upstream.text().catch(() => "")).slice(0, 240);
      console.error(`[jarvis-ask] Gemini failed (${upstream.status}): ${errSnippet}`);
      return NextResponse.json(
        { error: "Gemini Copilot request failed.", upstreamStatus: upstream.status },
        { status: 502 },
      );
    }

    const upstreamJson = (await upstream.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = upstreamJson.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "Copilot returned an invalid response." }, { status: 502 });
    }

    const parsedOutput = MODEL_OUTPUT_SCHEMA.safeParse(JSON.parse(jsonMatch[0]));
    if (!parsedOutput.success) {
      return NextResponse.json({ error: "Copilot output validation failed." }, { status: 502 });
    }

    const out = parsedOutput.data;
    const safeRoute =
      out.suggestedRoute && allowedRouteList.includes(out.suggestedRoute)
        ? out.suggestedRoute
        : null;

    return NextResponse.json(
      {
        title: out.title,
        headline: out.headline,
        subtitle: out.subtitle,
        spokenText: out.spokenText,
        metrics: out.metrics,
        href: safeRoute ? `/${actor.school.slug}/${safeRoute}` : undefined,
        ctaLabel: safeRoute ? (out.ctaLabel || "Open page") : undefined,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[jarvis-ask] unexpected error:", error);
    return NextResponse.json(
      {
        error: "Copilot service error.",
        detail: error instanceof Error ? error.message.slice(0, 140) : "unknown",
      },
      { status: 500 },
    );
  }
}
