export const COMMUNICATION_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "hi", label: "हिन्दी (Hindi)" },
] as const;

export type CommunicationLanguage = (typeof COMMUNICATION_LANGUAGES)[number]["code"];

export const OFFICIAL_SENDER_IDENTITIES = [
  {
    email: "founder@schooldb.co.in",
    displayName: "SchoolDB Founder",
    identityKind: "MAILBOX" as const,
    purpose: "Executive & strategic school partnerships",
    supportsOAuth: true,
    defaultFor: ["EXECUTIVE"],
  },
  {
    email: "info@schooldb.co.in",
    displayName: "SchoolDB",
    identityKind: "GROUP" as const,
    purpose: "General enquiries & onboarding guidance",
    supportsOAuth: false,
    defaultFor: ["GENERAL"],
  },
  {
    email: "marketing@schooldb.co.in",
    displayName: "SchoolDB Updates",
    identityKind: "ALIAS" as const,
    purpose: "Product releases & opt-in campaigns",
    supportsOAuth: false,
    defaultFor: ["MARKETING"],
  },
  {
    email: "sales@schooldb.co.in",
    displayName: "SchoolDB Sales",
    identityKind: "GROUP" as const,
    purpose: "New school leads & commercial proposals",
    supportsOAuth: false,
    defaultFor: ["SALES"],
  },
  {
    email: "demo@schooldb.co.in",
    displayName: "SchoolDB Demos",
    identityKind: "ALIAS" as const,
    purpose: "Scheduled product demonstrations & Calendar invites",
    supportsOAuth: false,
    defaultFor: ["DEMO"],
  },
  {
    email: "support@schooldb.co.in",
    displayName: "SchoolDB Support",
    identityKind: "MAILBOX" as const,
    purpose: "Support ticket intake & reply sync",
    supportsOAuth: true,
    defaultFor: ["SUPPORT"],
  },
  {
    email: "billing@schooldb.co.in",
    displayName: "SchoolDB Billing",
    identityKind: "ALIAS" as const,
    purpose: "Subscription invoices & renewal notices",
    supportsOAuth: false,
    defaultFor: ["BILLING"],
  },
  {
    email: "privacy@schooldb.co.in",
    displayName: "SchoolDB Privacy",
    identityKind: "GROUP" as const,
    purpose: "Privacy policy, DPDP & vault governance notices",
    supportsOAuth: false,
    defaultFor: ["PRIVACY"],
  },
  {
    email: "security@schooldb.co.in",
    displayName: "SchoolDB Security",
    identityKind: "GROUP" as const,
    purpose: "Security advisories & suspicious login alerts",
    supportsOAuth: false,
    defaultFor: ["SECURITY"],
  },
  {
    email: "accounts@schooldb.co.in",
    displayName: "SchoolDB Accounts",
    identityKind: "ALIAS" as const,
    purpose: "Account activation & provisioning emails",
    supportsOAuth: false,
    defaultFor: ["ACCOUNTS"],
  },
  {
    email: "reports@schooldb.co.in",
    displayName: "SchoolDB Reports",
    identityKind: "ALIAS" as const,
    purpose: "Principal briefings & automated digests",
    supportsOAuth: false,
    defaultFor: ["REPORTS", "DIGEST"],
  },
  {
    email: "no-reply@schooldb.co.in",
    displayName: "SchoolDB Notifications",
    identityKind: "ALIAS" as const,
    purpose: "Automated transactional notices (do not ingest replies)",
    supportsOAuth: false,
    defaultFor: ["TRANSACTIONAL"],
  },
] as const;

export const TEMPLATE_VARIABLES = [
  "studentName",
  "parentName",
  "schoolName",
  "className",
  "sectionName",
  "attendanceDate",
  "feeAmount",
  "dueDate",
  "receiptNumber",
  "academicYear",
  "actionUrl",
] as const;

export const DNS_VERIFICATION_RECORDS = [
  {
    type: "SPF",
    host: "notify.schooldb.co.in",
    value: "v=spf1 include:_spf.google.com include:amazonses.com ~all",
    note: "Adjust include statements to match only the providers you actually enable (Resend / SES / Google Relay).",
  },
  {
    type: "DKIM",
    host: "<selector>._domainkey.notify.schooldb.co.in",
    value: "Provided by Resend / Amazon SES / Google Admin Console",
    note: "Use 2048-bit DKIM keys and verify propagation before switching production traffic.",
  },
  {
    type: "DMARC",
    host: "_dmarc.notify.schooldb.co.in",
    value: "v=DMARC1; p=quarantine; rua=mailto:security@schooldb.co.in; pct=100; adkim=s; aspf=s",
    note: "Start with p=none during monitoring, then tighten to p=quarantine or p=reject.",
  },
  {
    type: "MX / Return-Path",
    host: "bounces.notify.schooldb.co.in",
    value: "Provider-assigned bounce handling CNAME/MX",
    note: "Required for automated hard-bounce and complaint feedback loops.",
  },
] as const;

export const AUTOMATION_EVENT_CATALOG = [
  {
    domain: "Admissions",
    events: [
      "ADMISSION_ENQUIRY_RECEIVED",
      "ADMISSION_APPLICATION_SUBMITTED",
      "ADMISSION_APPROVED",
      "STUDENT_ENROLLED",
      "PARENT_ACCOUNT_INVITED",
      "DOCUMENT_SUBMISSION_REMINDER",
    ],
  },
  {
    domain: "Attendance",
    events: [
      "ATTENDANCE_ABSENT",
      "ATTENDANCE_LATE",
      "ATTENDANCE_CONSECUTIVE_ABSENCE",
      "ATTENDANCE_LOW_WARNING",
      "ATTENDANCE_WEEKLY_SUMMARY",
      "ATTENDANCE_MONTHLY_REPORT",
    ],
  },
  {
    domain: "Fees & Finance",
    events: [
      "FEE_DEMAND_ISSUED",
      "FEE_UPCOMING_DUE_REMINDER",
      "FEE_OVERDUE_REMINDER",
      "FEE_PAYMENT_CONFIRMED",
      "FEE_PAYMENT_FAILED",
      "FEE_INSTALLMENT_REMINDER",
      "FEE_CONCESSION_APPROVED",
      "FEE_MONTHLY_COLLECTION_SUMMARY",
    ],
  },
  {
    domain: "Academics",
    events: [
      "HOMEWORK_POSTED",
      "ASSIGNMENT_REMINDER",
      "EXAM_SCHEDULE_PUBLISHED",
      "EXAM_REMINDER",
      "EXAM_RESULTS_PUBLISHED",
      "REPORT_CARD_READY",
      "PTM_INVITATION",
    ],
  },
  {
    domain: "Administration",
    events: [
      "SCHOOL_ANNOUNCEMENT",
      "HOLIDAY_NOTIFICATION",
      "EMERGENCY_ANNOUNCEMENT",
      "EVENT_REMINDER",
      "TIMETABLE_CHANGED",
      "TRANSPORT_UPDATED",
      "LIBRARY_RETURN_REMINDER",
    ],
  },
  {
    domain: "Security",
    events: [
      "ACCOUNT_ACTIVATED",
      "SUSPICIOUS_LOGIN_ALERT",
      "ACCOUNT_CHANGED",
      "PERMISSION_CHANGED",
      "PRIVACY_POLICY_CHANGED",
      "DEVICE_REGISTERED",
      "SECURITY_INCIDENT_NOTICE",
    ],
  },
] as const;

export const COMMUNICATION_CENTRE_TABS = [
  { key: "overview", label: "Overview" },
  { key: "compose", label: "Compose Message" },
  { key: "inbox", label: "Inbox" },
  { key: "announcements", label: "Announcements" },
  { key: "scheduled", label: "Scheduled Messages" },
  { key: "automations", label: "Automation Rules" },
  { key: "templates", label: "Templates" },
  { key: "history", label: "Delivery History" },
  { key: "analytics", label: "Communication Analytics" },
  { key: "preferences", label: "Communication Preferences" },
  { key: "settings", label: "Settings" },
] as const;

export function getCommunicationFeatureFlags() {
  return {
    engineEnabled: process.env.COMMUNICATION_ENGINE_ENABLED !== "false",
    defaultEmailProvider: (process.env.COMMUNICATION_EMAIL_PROVIDER || "RESEND").toUpperCase(),
    googleWorkspaceEnabled:
      process.env.COMMUNICATION_GOOGLE_WORKSPACE_ENABLED === "true" &&
      Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET),
    resendConfigured: Boolean(
      process.env.RESEND_API_KEY &&
        (process.env.COMMUNICATION_EMAIL_FROM || process.env.AUTH_EMAIL_FROM),
    ),
    awsSesConfigured: Boolean(
      process.env.AWS_SES_REGION &&
        process.env.AWS_SES_ACCESS_KEY_ID &&
        process.env.AWS_SES_SECRET_ACCESS_KEY,
    ),
    googleSmtpRelayConfigured: Boolean(
      process.env.GOOGLE_SMTP_RELAY_HOST && process.env.GOOGLE_SMTP_RELAY_FROM,
    ),
    whatsappConfigured: Boolean(
      process.env.META_PHONE_NUMBER_ID && process.env.META_WA_TOKEN,
    ),
    fcmConfigured: Boolean(
      process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        process.env.FIREBASE_PRIVATE_KEY,
    ),
    smsEnabled: process.env.COMMUNICATION_SMS_ENABLED === "true",
    emailWebhookConfigured: Boolean(process.env.COMMUNICATION_EMAIL_WEBHOOK_SECRET),
    sendingSubdomain:
      process.env.COMMUNICATION_SENDING_DOMAIN || "notify.schooldb.co.in",
  };
}
