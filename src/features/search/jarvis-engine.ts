export type JarvisLang = "en-IN" | "hi-IN" | "te-IN";

export type SpeechResultList = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;

export function speechTranscript(results: SpeechResultList, lastResults = results.length): string {
  return Array.from(results).slice(-lastResults).map((result) => result[0].transcript.trim()).filter(Boolean).join(" ");
}

export function finalizedWakePhrase(results: SpeechResultList) {
  return results.length > 0 && results[results.length - 1].isFinal
    ? extractWakePhrase(speechTranscript(results, 3))
    : { woke: false, command: "" };
}

export const JARVIS_LANG_OPTIONS: Array<{ code: JarvisLang; label: string; name: string }> = [
  { code: "en-IN", label: "EN", name: "English (India)" },
  { code: "hi-IN", label: "HI", name: "Hindi" },
  { code: "te-IN", label: "TE", name: "Telugu" },
];

export type JarvisAnswerTopic =
  | "morning_briefing"
  | "copilot"
  | "attendance_today"
  | "fees_summary"
  | "privacy_pending"
  | "birthdays_today"
  | "pending_approvals"
  | "school_overview";

export type JarvisIntent =
  | { kind: "answer"; topic: JarvisAnswerTopic; query: string }
  | {
      kind: "navigate";
      title: string;
      description: string;
      route: string;
      requiresConfirm: boolean;
      query: string;
    }
  | { kind: "search"; searchText: string; query: string };

export type JarvisMetric = { label: string; value: string };

export type JarvisAnswerResult = {
  topic: JarvisAnswerTopic;
  title: string;
  headline: string;
  subtitle: string;
  spokenText: string;
  metrics: JarvisMetric[];
  href?: string;
  ctaLabel?: string;
};

export type JarvisSuggestion = {
  id: string;
  label: string;
  prompt: string;
  topic: JarvisAnswerTopic;
};

type PageLike = {
  href: string;
  title: string;
  group: string;
};

function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function cleanText(raw: string): string {
  return raw.toLowerCase().replace(/[?.!,]/g, " ").replace(/\s+/g, " ").trim();
}

const COMMAND_TARGETS: Array<{
  route: string;
  title: string;
  description: string;
  patterns: RegExp[];
  requiresConfirm: boolean;
}> = [
  {
    route: "attendance",
    title: "Mark Attendance",
    description: "Open the daily attendance register",
    patterns: [/\bmark attendance\b/, /\btake attendance\b/, /\bopen attendance\b/, /\battendance register\b/],
    requiresConfirm: true,
  },
  {
    route: "fees/collection",
    title: "Collect Fee Payment",
    description: "Open fee collection to record a payment",
    patterns: [/\bcollect fees?\b/, /\brecord payment\b/, /\bpay fees?\b/, /\bopen fee collection\b/],
    requiresConfirm: true,
  },
  {
    route: "fees/outstanding",
    title: "Outstanding Fees",
    description: "Review pending fee installments and defaulters",
    patterns: [/\bopen outstanding\b/, /\bshow outstanding\b/, /\bdefaulters?\b/, /\bunpaid fees?\b/],
    requiresConfirm: false,
  },
  {
    route: "fees/dashboard",
    title: "Fees Dashboard",
    description: "View fee collection overview and analytics",
    patterns: [/\bopen fees?\b/, /\bfee dashboard\b/, /\bgo to fees?\b/],
    requiresConfirm: false,
  },
  {
    route: "privacy-security",
    title: "Privacy & Security",
    description: "Manage encryption, vault, and staff access requests",
    patterns: [/\bprivacy\b/, /\bencryption\b/, /\bsecurity\b/, /\bstaff requests?\b/, /\bcontact requests?\b/],
    requiresConfirm: false,
  },
  {
    route: "admissions/reviews",
    title: "Review Admissions",
    description: "Triage submitted and pending applications",
    patterns: [/\breview admissions?\b/, /\bopen admissions?\b/, /\bnew admissions?\b/],
    requiresConfirm: false,
  },
  {
    route: "students",
    title: "Students Directory",
    description: "Browse, filter, or add student records",
    patterns: [/\bopen students?\b/, /\bgo to students?\b/, /\bstudent directory\b/, /\bshow students?\b/],
    requiresConfirm: false,
  },
  {
    route: "teachers",
    title: "Teachers Directory",
    description: "Open teachers and staff records",
    patterns: [/\bopen teachers?\b/, /\bgo to teachers?\b/, /\bshow teachers?\b/],
    requiresConfirm: false,
  },
  {
    route: "reports",
    title: "Reports & Exports",
    description: "Open school reports and CSV/XLSX exports",
    patterns: [/\bexport reports?\b/, /\bopen reports?\b/, /\bdownload reports?\b/],
    requiresConfirm: true,
  },
  {
    route: "expenses",
    title: "Record Expense",
    description: "Track school operating expenses",
    patterns: [/\brecord expense\b/, /\badd expense\b/, /\bopen expenses?\b/],
    requiresConfirm: true,
  },
  {
    route: "birthdays",
    title: "Student Birthdays",
    description: "Open today's and upcoming birthdays",
    patterns: [/\bopen birthdays?\b/, /\bgo to birthdays?\b/],
    requiresConfirm: false,
  },
  {
    route: "timetables",
    title: "Timetables",
    description: "View class and teacher timetables",
    patterns: [/\bopen timetable\b/, /\bgo to timetable\b/, /\bshow timetable\b/],
    requiresConfirm: false,
  },
  {
    route: "dashboard",
    title: "Dashboard",
    description: "Return to the School Command Center",
    patterns: [/\bopen dashboard\b/, /\bgo to dashboard\b/, /\bgo home\b/, /\bcommand center\b/],
    requiresConfirm: false,
  },
];

export function parseJarvisIntent(
  rawQuery: string,
  allowedRoutes: Set<string>,
  pages: PageLike[] = [],
): JarvisIntent {
  const q = cleanText(rawQuery);
  if (!q) return { kind: "search", searchText: "", query: rawQuery };

  // 0. Morning Briefing (routes to Gemini Copilot briefing mode)
  if (
    /\b(morning briefing|daily briefing|executive briefing|brief me|today'?s briefing|school briefing|give me (?:a |my )?brief)\b/.test(q)
  ) {
    return { kind: "answer", topic: "morning_briefing", query: rawQuery };
  }

  // 1. Live answer intents (checked before generic navigation so questions get answered first)
  if (
    (/\bprivacy\b/.test(q) || /\bcontact\b/.test(q) || /\baccess\b/.test(q) || /\breveal\b/.test(q)) &&
    /\b(how many|pending|count|status|any|check|requests?)\b/.test(q)
  ) {
    if (allowedRoutes.has("privacy-security")) {
      return { kind: "answer", topic: "privacy_pending", query: rawQuery };
    }
  }

  if (
    /\b(birthday|birthdays|born today)\b/.test(q) &&
    !/\b(open|go to)\b/.test(q)
  ) {
    return { kind: "answer", topic: "birthdays_today", query: rawQuery };
  }

  if (
    /\b(how many|total|summary|status|count|today|what is|whats|check|show)\b/.test(q) &&
    /\b(absent|present|attendance|low attendance|late)\b/.test(q) &&
    !/\b(mark|take|open)\b/.test(q)
  ) {
    return { kind: "answer", topic: "attendance_today", query: rawQuery };
  }

  if (
    (/\b(fee|fees|collection|collected|outstanding|dues?|due|revenue|balance)\b/.test(q) &&
      /\b(how much|total|today|month|summary|status|pending|check|due|dues|outstanding|collected|collection)\b/.test(q)) &&
    !/\b(collect|pay|record|open|go to)\b/.test(q)
  ) {
    return { kind: "answer", topic: "fees_summary", query: rawQuery };
  }

  if (
    /\b(pending approvals?|needs? attention|pending leaves?|upi pending|open tickets?|overdue library|alerts?|pending items?|approvals?)\b/.test(q)
  ) {
    return { kind: "answer", topic: "pending_approvals", query: rawQuery };
  }

  if (
    /\b(how many|total|count)\b/.test(q) &&
    /\b(students?|teachers?|staff|classes?|school)\b/.test(q)
  ) {
    return { kind: "answer", topic: "school_overview", query: rawQuery };
  }

  // 2. Explicit curated commands (respect role allowedRoutes)
  for (const target of COMMAND_TARGETS) {
    if (!allowedRoutes.has(target.route)) continue;
    if (target.patterns.some((re) => re.test(q))) {
      return {
        kind: "navigate",
        title: target.title,
        description: target.description,
        route: target.route,
        requiresConfirm: target.requiresConfirm,
        query: rawQuery,
      };
    }
  }

  // 3. Generic "open / go to / show <page title>" matched against allowed workspace pages
  const navMatch = q.match(/^(?:open|go to|navigate to|show me|launch)\s+(.+)$/);
  if (navMatch) {
    const spokenPage = navMatch[1].trim();
    const matched = pages.find((page) => {
      if (!allowedRoutes.has(page.href)) return false;
      const hay = `${page.title} ${page.href}`.toLowerCase();
      return hay === spokenPage || page.title.toLowerCase().includes(spokenPage);
    });
    if (matched) {
      return {
        kind: "navigate",
        title: matched.title,
        description: matched.group,
        route: matched.href,
        requiresConfirm: COMMAND_TARGETS.find((target) => target.route === matched.href)?.requiresConfirm ?? false,
        query: rawQuery,
      };
    }
  }

  // 4. Search prefix cleanup ("find Aarav", "search Priya")
  const searchMatch = q.match(/^(?:find|search for|search|look up|lookup)\s+(.+)$/);
  if (searchMatch) {
    return { kind: "search", searchText: searchMatch[1].trim(), query: rawQuery };
  }

  // 5. Open-ended natural questions go to Gemini AI Copilot
  const looksLikeQuestion =
    rawQuery.trim().endsWith("?") ||
    /^(?:which|what|whats|why|how|when|where|compare|summarize|summarise|explain|tell me|give me|list|analyze|analyse|focus)\b/.test(q);
  if (looksLikeQuestion && q.split(" ").length >= 3) {
    return { kind: "answer", topic: "copilot", query: rawQuery };
  }

  return { kind: "search", searchText: rawQuery.trim(), query: rawQuery };
}

export function getJarvisSuggestions(allowedRoutes: Set<string>): JarvisSuggestion[] {
  const list: JarvisSuggestion[] = [];
  if (allowedRoutes.has("dashboard")) {
    list.push({ id: "brief", label: "Morning Briefing", prompt: "Give me my morning briefing", topic: "morning_briefing" });
  }
  if (allowedRoutes.has("attendance") || allowedRoutes.has("attendance/dashboard")) {
    list.push({ id: "att", label: "Attendance today", prompt: "How is attendance today?", topic: "attendance_today" });
  }
  if (
    allowedRoutes.has("fees/dashboard") ||
    allowedRoutes.has("fees/collection") ||
    allowedRoutes.has("fees/outstanding")
  ) {
    list.push({ id: "fees", label: "Fee dues", prompt: "What are total fee dues?", topic: "fees_summary" });
  }
  if (allowedRoutes.has("privacy-security")) {
    list.push({ id: "priv", label: "Privacy requests", prompt: "Any pending privacy requests?", topic: "privacy_pending" });
  }
  if (allowedRoutes.has("dashboard")) {
    list.push({ id: "pend", label: "Pending approvals", prompt: "What needs attention?", topic: "pending_approvals" });
  }
  if (allowedRoutes.has("birthdays")) {
    list.push({ id: "bday", label: "Birthdays today", prompt: "Any birthdays today?", topic: "birthdays_today" });
  }
  if (list.length < 3) {
    list.push({ id: "ov", label: "School overview", prompt: "How many students total?", topic: "school_overview" });
  }
  return list.slice(0, 4);
}

export async function runJarvisCopilotAsk(params: {
  question: string;
  mode: "ask" | "briefing";
  schoolSlug: string;
  lang: JarvisLang;
  persona: JarvisVoicePersona;
  signal?: AbortSignal;
}): Promise<JarvisAnswerResult> {
  const response = await fetch("/api/v1/jarvis/ask", {
    method: "POST",
    signal: params.signal,
    headers: {
      "Content-Type": "application/json",
      "x-school-slug": params.schoolSlug,
      "x-school-pathname": "/api/v1/jarvis/ask",
      "x-school-method": "POST",
    },
    body: JSON.stringify({
      question: params.question.slice(0, 400),
      mode: params.mode,
      lang: params.lang,
      persona: params.persona,
      schoolSlug: params.schoolSlug,
    }),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    title?: string;
    headline?: string;
    subtitle?: string;
    spokenText?: string;
    metrics?: JarvisMetric[];
    href?: string;
    ctaLabel?: string;
    error?: string;
  };
  if (!response.ok || !payload.headline || !payload.spokenText) {
    throw new Error(payload.error || "Could not get an answer from SchoolDB Copilot.");
  }
  return {
    topic: params.mode === "briefing" ? "morning_briefing" : "copilot",
    title: payload.title || (params.mode === "briefing" ? "Morning Briefing" : "SchoolDB Copilot"),
    headline: payload.headline,
    subtitle: payload.subtitle || "",
    spokenText: payload.spokenText,
    metrics: Array.isArray(payload.metrics) ? payload.metrics.slice(0, 4) : [],
    href: payload.href,
    ctaLabel: payload.ctaLabel,
  };
}

type DashboardPayload = {
  success?: boolean;
  data?: {
    students?: number;
    teachers?: number;
    classes?: number;
    attendance?: {
      summary?: {
        totalStudents?: number;
        present?: number;
        absent?: number;
        late?: number;
        leave?: number;
        attendancePercentage?: number;
      };
      alerts?: {
        lowAttendanceCount?: number;
        threshold?: number;
      };
    } | null;
    fees?: {
      collection?: {
        today?: number;
        todayPaymentCount?: number;
        thisMonth?: number;
        thisMonthPaymentCount?: number;
      };
    } | null;
    outstandingAmount?: number;
    outstandingCount?: number;
    birthdays?: Array<{ id?: string; fullName?: string }>;
    admissionsThisMonth?: number;
    actions?: {
      pendingAdmissions?: number;
      pendingStudentLeaves?: number;
      pendingStaffLeaves?: number;
      pendingUpiPayments?: number;
      openSupportTickets?: number;
      overdueLibraryLoans?: number;
      staffAttendanceExceptions?: number;
      overCapacityRoutes?: number;
    };
  };
};

async function fetchDashboard(schoolSlug: string, signal?: AbortSignal) {
  const response = await fetch("/api/v1/dashboard", {
    signal,
    headers: {
      "x-school-slug": schoolSlug,
      "x-school-pathname": "/api/v1/dashboard",
      "x-school-method": "GET",
    },
  });
  if (!response.ok) {
    throw new Error("Could not load live school data for your role.");
  }
  const payload = (await response.json()) as DashboardPayload;
  if (!payload.success || !payload.data) {
    throw new Error("Live dashboard summary is unavailable.");
  }
  return payload.data;
}

export async function runJarvisAnswer(
  topic: JarvisAnswerTopic,
  schoolSlug: string,
  allowedRoutes: Set<string>,
  signal?: AbortSignal,
): Promise<JarvisAnswerResult> {
  if (topic === "privacy_pending") {
    const response = await fetch(
      `/api/v1/privacy/pending-count?schoolSlug=${encodeURIComponent(schoolSlug)}`,
      {
        signal,
        headers: {
          "x-school-slug": schoolSlug,
          "x-school-pathname": "/api/v1/privacy/pending-count",
          "x-school-method": "GET",
        },
      },
    );
    if (!response.ok) throw new Error("Unable to check privacy requests.");
    const data = (await response.json()) as { count?: number };
    const count = Number(data.count ?? 0);
    return {
      topic,
      title: "Privacy & Security Requests",
      headline: count === 0 ? "All clear" : `${count} pending`,
      subtitle:
        count === 0
          ? "No staff access, reveal, or contact change requests awaiting review."
          : `${count} request${count === 1 ? "" : "s"} waiting for Principal approval.`,
      spokenText:
        count === 0
          ? "All clear. There are no pending privacy requests right now."
          : `You have ${count} pending privacy request${count === 1 ? "" : "s"} waiting for review.`,
      metrics: [{ label: "Pending", value: String(count) }],
      href: allowedRoutes.has("privacy-security") ? `/${schoolSlug}/privacy-security` : undefined,
      ctaLabel: "Open Privacy & Security",
    };
  }

  const d = await fetchDashboard(schoolSlug, signal);

  if (topic === "attendance_today") {
    const s = d.attendance?.summary;
    if (!s) {
      return {
        topic,
        title: "Today's Attendance",
        headline: "No access",
        subtitle: "Attendance summary is not enabled for your role.",
        spokenText: "Attendance summary is not available for your role.",
        metrics: [],
      };
    }
    const present = s.present ?? 0;
    const absent = s.absent ?? 0;
    const late = s.late ?? 0;
    const marked = present + absent + late + (s.leave ?? 0);
    const pct = s.attendancePercentage ?? 0;
    const lowCount = d.attendance?.alerts?.lowAttendanceCount ?? 0;
    const headline = marked === 0 ? "Not marked yet" : `${pct}% present`;
    return {
      topic,
      title: "Today's Attendance",
      headline,
      subtitle:
        marked === 0
          ? `0 of ${s.totalStudents ?? d.students ?? 0} students marked so far today.`
          : `${present} present, ${absent} absent, ${late} late (${marked} marked).`,
      spokenText:
        marked === 0
          ? "Today's attendance has not been marked yet."
          : `Today's attendance is ${pct} percent. ${present} present, ${absent} absent, and ${lowCount} students have low attendance.`,
      metrics: [
        { label: "Present", value: String(present) },
        { label: "Absent", value: String(absent) },
        { label: "Late", value: String(late) },
        { label: "Low (<" + (d.attendance?.alerts?.threshold ?? 75) + "%)", value: String(lowCount) },
      ],
      href: allowedRoutes.has("attendance") ? `/${schoolSlug}/attendance` : undefined,
      ctaLabel: "Open Attendance",
    };
  }

  if (topic === "fees_summary") {
    if (!d.fees && d.outstandingAmount == null) {
      return {
        topic,
        title: "Fee Summary",
        headline: "No access",
        subtitle: "Fee summary is not enabled for your role.",
        spokenText: "Fee details are not available for your role.",
        metrics: [],
      };
    }
    const today = d.fees?.collection?.today ?? 0;
    const month = d.fees?.collection?.thisMonth ?? 0;
    const due = d.outstandingAmount ?? 0;
    const dueCount = d.outstandingCount ?? 0;
    return {
      topic,
      title: "Fees & Collections",
      headline: `${formatInr(due)} due`,
      subtitle: `${formatInr(today)} collected today · ${formatInr(month)} this month.`,
      spokenText: `Total outstanding fees are ${formatInr(due)} across ${dueCount} installments. You collected ${formatInr(today)} today and ${formatInr(month)} this month.`,
      metrics: [
        { label: "Today", value: formatInr(today) },
        { label: "This Month", value: formatInr(month) },
        { label: "Outstanding", value: formatInr(due) },
        { label: "Installments", value: String(dueCount) },
      ],
      href: allowedRoutes.has("fees/outstanding")
        ? `/${schoolSlug}/fees/outstanding`
        : allowedRoutes.has("fees/dashboard")
          ? `/${schoolSlug}/fees/dashboard`
          : undefined,
      ctaLabel: "Open Fees",
    };
  }

  if (topic === "birthdays_today") {
    const list = d.birthdays ?? [];
    const names = list
      .map((item) => item.fullName)
      .filter((name): name is string => Boolean(name))
      .slice(0, 4);
    return {
      topic,
      title: "Today's Birthdays",
      headline: list.length === 0 ? "None today" : `${list.length} birthday${list.length === 1 ? "" : "s"}`,
      subtitle:
        list.length === 0
          ? "No active student birthdays today."
          : names.length > 0
            ? names.join(", ") + (list.length > names.length ? ` +${list.length - names.length} more` : "")
            : `${list.length} student birthday${list.length === 1 ? "" : "s"} today.`,
      spokenText:
        list.length === 0
          ? "There are no student birthdays today."
          : `There ${list.length === 1 ? "is" : "are"} ${list.length} birthday${list.length === 1 ? "" : "s"} today${names.length ? `: ${names.join(", ")}` : ""}.`,
      metrics: [{ label: "Today", value: String(list.length) }],
      href: allowedRoutes.has("birthdays") ? `/${schoolSlug}/birthdays` : undefined,
      ctaLabel: "Open Birthdays",
    };
  }

  if (topic === "pending_approvals") {
    const a = d.actions ?? {};
    const total =
      (a.pendingAdmissions ?? 0) +
      (a.pendingStudentLeaves ?? 0) +
      (a.pendingStaffLeaves ?? 0) +
      (a.pendingUpiPayments ?? 0) +
      (a.openSupportTickets ?? 0) +
      (a.overdueLibraryLoans ?? 0);
    return {
      topic,
      title: "Needs Attention",
      headline: total === 0 ? "All caught up" : `${total} pending item${total === 1 ? "" : "s"}`,
      subtitle:
        total === 0
          ? "No pending admissions, leaves, UPI checks, or open tickets."
          : "Live pending queue across admissions, leaves, UPI, tickets, and library.",
      spokenText:
        total === 0
          ? "Everything is caught up. No pending approvals right now."
          : `You have ${total} pending items: ${a.pendingAdmissions ?? 0} admissions, ${a.pendingUpiPayments ?? 0} UPI verifications, ${(a.pendingStudentLeaves ?? 0) + (a.pendingStaffLeaves ?? 0)} leave requests, and ${a.openSupportTickets ?? 0} open tickets.`,
      metrics: [
        { label: "Admissions", value: String(a.pendingAdmissions ?? 0) },
        { label: "UPI Checks", value: String(a.pendingUpiPayments ?? 0) },
        { label: "Leaves", value: String((a.pendingStudentLeaves ?? 0) + (a.pendingStaffLeaves ?? 0)) },
        { label: "Tickets", value: String(a.openSupportTickets ?? 0) },
      ],
      href: allowedRoutes.has("dashboard") ? `/${schoolSlug}/dashboard` : undefined,
      ctaLabel: "Open Command Center",
    };
  }

  // school_overview
  const students = d.students ?? 0;
  const teachers = d.teachers ?? 0;
  const classes = d.classes ?? 0;
  const adm = d.admissionsThisMonth ?? 0;
  return {
    topic,
    title: "School Overview",
    headline: `${students} students`,
    subtitle: `${teachers} teachers · ${classes} classes · ${adm} admissions this month.`,
    spokenText: `Your school has ${students} active students, ${teachers} teachers, and ${classes} classes.`,
    metrics: [
      { label: "Students", value: String(students) },
      { label: "Teachers", value: String(teachers) },
      { label: "Classes", value: String(classes) },
      { label: "New Adm.", value: String(adm) },
    ],
    href: allowedRoutes.has("dashboard") ? `/${schoolSlug}/dashboard` : undefined,
    ctaLabel: "Open Dashboard",
  };
}

export type JarvisVoicePersona = "jarvis" | "siri";

const JARVIS_MALE_HINTS = [
  "daniel",
  "arthur",
  "oliver",
  "george",
  "google uk english male",
  "microsoft ryan",
  "microsoft george",
  "rishi",
  "alex",
  "lee",
  "gordon",
  "male",
];

const SIRI_FEMALE_HINTS = [
  "samantha",
  "moira",
  "karen",
  "tessa",
  "serena",
  "veena",
  "google uk english female",
  "google us english",
  "microsoft libby",
  "microsoft zira",
  "microsoft neera",
  "ava",
  "allison",
  "female",
];

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  lang: JarvisLang,
  persona: JarvisVoicePersona,
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const langPrefix = lang.split("-")[0].toLowerCase();

  // For Hindi / Telugu, prioritize native matching voices first.
  if (langPrefix !== "en") {
    const exact = voices.find((v) => v.lang.toLowerCase() === lang.toLowerCase());
    if (exact) return exact;
    const prefix = voices.find((v) => v.lang.toLowerCase().startsWith(`${langPrefix}-`) || v.lang.toLowerCase() === langPrefix);
    if (prefix) return prefix;
  }

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = englishVoices.length ? englishVoices : voices;
  const hints = persona === "jarvis" ? JARVIS_MALE_HINTS : SIRI_FEMALE_HINTS;

  for (const hint of hints) {
    const found = pool.find((v) => v.name.toLowerCase().includes(hint));
    if (found) return found;
  }

  if (persona === "jarvis") {
    return (
      pool.find((v) => v.lang.toLowerCase() === "en-gb") ??
      pool.find((v) => v.lang.toLowerCase() === "en-in") ??
      pool[0] ??
      null
    );
  }
  return (
    pool.find((v) => v.lang.toLowerCase() === "en-in") ??
    pool.find((v) => v.lang.toLowerCase() === "en-gb") ??
    pool.find((v) => v.lang.toLowerCase() === "en-us") ??
    pool[0] ??
    null
  );
}

let activeAudio: HTMLAudioElement | null = null;
let activeAudioUrl: string | null = null;
let activeTtsAbort: AbortController | null = null;
let geminiTtsDisabledUntil = 0;

export function stopJarvisSpeech(): void {
  activeTtsAbort?.abort();
  activeTtsAbort = null;
  if (activeAudio) {
    try {
      activeAudio.onended = null;
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio.src = "";
    } catch {
      /* Ignore audio pause errors. */
    }
    activeAudio = null;
  }
  if (activeAudioUrl) {
    try {
      URL.revokeObjectURL(activeAudioUrl);
    } catch {
      /* Ignore revoke errors. */
    }
    activeAudioUrl = null;
  }
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    /* Ignore synthesis cancel errors. */
  }
}

function speakWithBrowserFallback(
  text: string,
  lang: JarvisLang,
  persona: JarvisVoicePersona,
): string | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) return null;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const chosen = pickBestVoice(synth.getVoices(), lang, persona);
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang;
    } else {
      utterance.lang = lang;
    }
    // Jarvis: calm British butler. Siri: crisp natural.
    utterance.rate = persona === "jarvis" ? 0.96 : 1.01;
    utterance.pitch = persona === "jarvis" ? 0.9 : 1.04;
    synth.speak(utterance);
    return chosen?.name ?? null;
  } catch {
    /* Ignore synthesis errors on restricted browsers. */
    return null;
  }
}

export function speakJarvisReply(
  text: string,
  lang: JarvisLang = "en-IN",
  persona: JarvisVoicePersona = "jarvis",
  schoolSlug?: string,
): string | null {
  if (typeof window === "undefined" || !text.trim()) return null;
  stopJarvisSpeech();

  // Try Gemini Neural TTS first (if not recently known unconfigured), fallback smoothly to browser TTS.
  if (schoolSlug && Date.now() > geminiTtsDisabledUntil) {
    const controller = new AbortController();
    activeTtsAbort = controller;
    void (async () => {
      try {
        const res = await fetch("/api/v1/jarvis/speak", {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "x-school-slug": schoolSlug,
            "x-school-pathname": "/api/v1/jarvis/speak",
            "x-school-method": "POST",
          },
          body: JSON.stringify({ text: text.slice(0, 600), persona, lang, schoolSlug }),
        });
        if (controller.signal.aborted) return;
        if (res.status === 503) {
          // Key not configured on server yet — skip remote calls for 5 minutes.
          geminiTtsDisabledUntil = Date.now() + 5 * 60_000;
          speakWithBrowserFallback(text, lang, persona);
          return;
        }
        if (!res.ok) {
          speakWithBrowserFallback(text, lang, persona);
          return;
        }
        const blob = await res.blob();
        if (controller.signal.aborted) return;
        const url = URL.createObjectURL(blob);
        const audio = new Audio(url);
        activeAudio = audio;
        activeAudioUrl = url;
        const releaseAudio = () => {
          audio.onended = null;
          audio.onerror = null;
          audio.pause();
          audio.src = "";
          if (activeAudioUrl === url) {
            URL.revokeObjectURL(url);
            activeAudioUrl = null;
          }
          if (activeAudio === audio) activeAudio = null;
        };
        const fallback = () => {
          if (controller.signal.aborted || activeAudio !== audio) return;
          releaseAudio();
          speakWithBrowserFallback(text, lang, persona);
        };
        audio.onended = releaseAudio;
        audio.onerror = fallback;
        try {
          await audio.play();
        } catch {
          fallback();
        }
      } catch {
        if (!controller.signal.aborted) {
          speakWithBrowserFallback(text, lang, persona);
        }
      } finally {
        if (activeTtsAbort === controller) activeTtsAbort = null;
      }
    })();
    return persona === "jarvis" ? "Gemini Puck" : "Gemini Kore";
  }

  return speakWithBrowserFallback(text, lang, persona);
}

/** Detects spoken wake phrases: "Hey SchoolDB" (and variants) or "Hey Jarvis". */
export function extractWakePhrase(rawTranscript: string): { woke: boolean; command: string } {
  const normalized = rawTranscript.replace(/[.,!?]+/g, " ").replace(/\s+/g, " ").trim();
  if (!normalized) return { woke: false, command: "" };
  const match = normalized.match(
    /\b(?:hey|hi|hello|ok|okay)\s+(?:school\s*d\s*b|school\s*dee\s*bee|schooldb|jarvis)\b\s*(.*)$/i,
  );
  if (match) {
    return { woke: true, command: match[1].trim() };
  }
  return { woke: false, command: "" };
}

/** Plays a subtle two-tone sci-fi chime when Jarvis wakes up. */
export function playJarvisWakeChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtor =
      window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return;
    const ctx = new AudioCtor();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 350);
  } catch {
    /* Audio feedback is optional. */
  }
}
