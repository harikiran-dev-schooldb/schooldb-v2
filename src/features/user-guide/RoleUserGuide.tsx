"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpenCheck,
  Check,
  CheckCircle2,
  CircleHelp,
  Clock3,
  CloudOff,
  ExternalLink,
  KeyRound,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  LockKeyhole,
  RotateCcw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const guideRoles = [
  "SUPER_ADMIN",
  "SCHOOL_ADMIN",
  "TEACHER",
  "ACCOUNTANT",
  "RECEPTIONIST",
  "PARENT",
  "STUDENT",
] as const;

type GuideRole = (typeof guideRoles)[number];

type GuideSection = {
  title: string;
  description: string;
  steps: string[];
};

type Guide = {
  label: string;
  shortLabel: string;
  summary: string;
  start: string[];
  sections: GuideSection[];
  checks: string[];
};

type QuickLink = {
  label: string;
  description: string;
  href: string;
};

type GuideScreenshot = {
  src: string;
  title: string;
  description: string;
};

const guides: Record<GuideRole, Guide> = {
  SUPER_ADMIN: {
    label: "Super Admin",
    shortLabel: "Super Admin",
    summary: "Create school workspaces, govern route access, protect administrator access, and oversee every school module.",
    start: [
      "Review the school name in the header before changing data.",
      "Check Activity & Audit Logs and System Health for exceptions.",
      "Open Schools when onboarding or changing a school workspace.",
    ],
    sections: [
      {
        title: "Onboard a school",
        description: "Create the workspace and its academic foundation in the right order.",
        steps: [
          "Open Schools, choose Add School, and confirm the generated school URL.",
          "Upload the approved school logo and configure Route Access.",
          "Complete Academic Year, branches, classes, sections, subjects, periods, teachers, and allocations.",
          "Create the Principal or School Admin account and test the new workspace.",
        ],
      },
      {
        title: "Control access",
        description: "Keep privileges appropriate for each person's work.",
        steps: [
          "Create administrator and operational logins from User Accounts.",
          "Create teachers from Teachers so their login remains linked to allocations.",
          "Assign View, Manage, or No access by module for non-admin staff.",
          "Deactivate access promptly when a staff member leaves.",
        ],
      },
      {
        title: "Govern the platform",
        description: "Use evidence from the system before making broad changes.",
        steps: [
          "Review audit activity, route access, reports, and management analytics.",
          "Confirm production migrations, payment webhooks, backups, and notification delivery with the technical operator.",
          "Export only approved data and keep each school's records separate.",
        ],
      },
    ],
    checks: ["Correct school selected", "Admin access reviewed", "Audit exceptions handled", "System health reviewed"],
  },
  SCHOOL_ADMIN: {
    label: "Principal / School Admin",
    shortLabel: "Principal",
    summary: "Run the school day, maintain academic structure, delegate staff access, and monitor academic, financial, and operational performance.",
    start: [
      "Review Dashboard, attendance completion, fees, leave, and open queries.",
      "Check notifications and operational issues requiring a decision.",
      "Use Reports for detail and Management Analytics for trends.",
    ],
    sections: [
      {
        title: "Set up academics",
        description: "Configuration must exist before daily modules can work reliably.",
        steps: [
          "Maintain academic years, branches, classes, sections, subjects, and class subjects.",
          "Create teachers, teacher allocations, and class teachers.",
          "Configure school periods, then build and review the timetable.",
          "Enroll active students in the correct academic year, class, and section.",
        ],
      },
      {
        title: "Manage people and access",
        description: "Use roles for job type and custom permissions for exceptions.",
        steps: [
          "Create Accountants and Receptionists from User Accounts; create Teachers from Teachers.",
          "Give non-admin staff only the modules and access level they need.",
          "Inactivate students or staff when history must remain available.",
          "Ask the Super Admin for administrator-level account changes.",
        ],
      },
      {
        title: "Review operations",
        description: "Monitor exceptions across the school, not just totals.",
        steps: [
          "Review incomplete attendance, low attendance, exams, marks, and homework.",
          "Reconcile fees, payment verification, expenses, payroll, and outstanding balances.",
          "Review visitors, health, pickup, maintenance, library, transport, leave, and parent queries.",
        ],
      },
    ],
    checks: ["Attendance complete", "Payments reconciled", "Queries assigned", "Staff access current"],
  },
  TEACHER: {
    label: "Teacher",
    shortLabel: "Teacher",
    summary: "Work with assigned classes, mark attendance, publish homework, enter marks, and follow the teaching timetable.",
    start: [
      "Open My Dashboard and review today's classes.",
      "Mark attendance for the correct date, class, and section.",
      "Review homework, timetable, notifications, queries, and leave requests.",
    ],
    sections: [
      {
        title: "Mark attendance",
        description: "Complete one accurate attendance session for each class.",
        steps: [
          "Open Attendance and verify date, class, and section.",
          "Mark every student and compare present/absent totals before saving.",
          "Use class or student reports when enabled.",
          "Request an authorized correction when a locked session is wrong.",
        ],
      },
      {
        title: "Homework and timetable",
        description: "Publish clear work to the correct audience.",
        steps: [
          "Choose the allocated class, section, and subject.",
          "Add a clear title, instructions, and realistic due date.",
          "Review Daily View or Teacher View before the school day.",
          "Report a missing allocation instead of using another class as a workaround.",
        ],
      },
      {
        title: "Exams and marks",
        description: "Enter results against the correct exam schedule.",
        steps: [
          "Choose the exam, schedule, class, section, and subject carefully.",
          "Check maximum marks and absent status for every student.",
          "Review totals before saving and verify the published result afterward.",
        ],
      },
    ],
    checks: ["All classes marked", "Homework audience checked", "Marks verified", "Saved changes confirmed"],
  },
  ACCOUNTANT: {
    label: "Accountant",
    shortLabel: "Accountant",
    summary: "Collect and reconcile fees, issue receipts, verify payments, record expenses, process payroll, and control inventory.",
    start: [
      "Review fee collections, outstanding balances, and verification queues.",
      "Check the student and installment before recording any payment.",
      "Reconcile cash, bank/UPI, and online totals before closing the day.",
    ],
    sections: [
      {
        title: "Collect fees",
        description: "Create one accurate ledger entry and receipt.",
        steps: [
          "Find the student by admission number and verify class and section.",
          "Review assigned installments, earlier payments, and outstanding balance.",
          "Confirm amount, method, date, and reference before saving.",
          "Issue the receipt and confirm the entry in Payment History.",
        ],
      },
      {
        title: "Verify payments",
        description: "Avoid duplicate collection when a response is delayed.",
        steps: [
          "Check Payment History, Receipts, and UPI Verification before retrying.",
          "Match payer reference, amount, student, and provider status.",
          "Never mark a payment successful without the evidence required by school policy.",
        ],
      },
      {
        title: "Close the period",
        description: "Make financial exceptions visible and traceable.",
        steps: [
          "Reconcile collections by payment method and review duplicates or pending entries.",
          "Verify expenses, payroll, payslips, and inventory adjustments.",
          "Preserve historical payments when a student becomes inactive.",
        ],
      },
    ],
    checks: ["Collections reconciled", "UPI queue reviewed", "Receipts confirmed", "Differences escalated"],
  },
  RECEPTIONIST: {
    label: "Receptionist",
    shortLabel: "Receptionist",
    summary: "Operate admissions and the front desk, maintain permitted student details, and manage visitors, pickup, health, IDs, and maintenance requests.",
    start: [
      "Review new admissions, expected visitors, pickups, and open front-office issues.",
      "Search for an existing student before creating or converting a record.",
      "Keep visitor, health, identity, and contact information confidential.",
    ],
    sections: [
      {
        title: "Admissions and students",
        description: "Prevent duplicates and preserve a clean student record.",
        steps: [
          "Verify applicant, guardian contact, requested class, and documents.",
          "Search by admission number and guardian phone before converting an application.",
          "Confirm the resulting student record, then prepare an approved ID card if required.",
        ],
      },
      {
        title: "Visitors and pickup",
        description: "Record the visit while following the school's physical security process.",
        steps: [
          "Record visitor identity, contact, purpose, host, and check-in.",
          "Record check-out when the visitor leaves.",
          "For pickup, verify the authorized person's identity before recording release.",
          "Escalate any identity or authorization mismatch immediately.",
        ],
      },
      {
        title: "Front-office follow-up",
        description: "Make every unresolved issue visible to the next shift.",
        steps: [
          "Record authorized health information with appropriate confidentiality.",
          "Create maintenance tickets with location, issue, and priority.",
          "Review queries and hand over unresolved visitors, pickups, admissions, or tickets.",
        ],
      },
    ],
    checks: ["Visitors checked out", "Pickup verified", "Admissions synchronized", "Open issues handed over"],
  },
  PARENT: {
    label: "Parent",
    shortLabel: "Parent",
    summary: "Follow each linked child's attendance, homework, fees, exams, results, timetable, transport, library, documents, and school updates.",
    start: [
      "Choose a child when more than one student is linked.",
      "Review attendance, active homework, fee balance, next exam, and notifications.",
      "Use Switch student to move between children without signing in again.",
    ],
    sections: [
      {
        title: "Follow learning",
        description: "Use Student Space as the current view of school information.",
        steps: [
          "Open Homework for assignments and due dates.",
          "Review Timetable and Exams for schedule changes.",
          "Open Results and Report card after the school publishes them.",
          "Report a suspected attendance or result error to the school.",
        ],
      },
      {
        title: "Fees and leave",
        description: "Complete parent actions once and verify the result.",
        steps: [
          "Review the installment and outstanding amount before paying.",
          "Complete the hosted payment once and verify its status or receipt in SchoolDB.",
          "If payment is unclear, do not pay again; contact the Accountant with the reference.",
          "Submit and track leave or permission requests from the Leave page.",
        ],
      },
      {
        title: "Student services",
        description: "Keep operational information available when it matters.",
        steps: [
          "Review transport, library, calendar, notifications, and secure documents.",
          "Use Switch student for another linked child.",
          "Ask the school to correct official data; the parent account cannot edit it directly.",
        ],
      },
    ],
    checks: ["Correct child selected", "Updates reviewed", "Payment status verified", "Requests tracked"],
  },
  STUDENT: {
    label: "Student",
    shortLabel: "Student",
    summary: "Use your personal Student Space to keep up with classes, homework, attendance, exams, results, and school services.",
    start: [
      "Check notifications and today's timetable.",
      "Review active homework and upcoming due dates.",
      "Check exam updates and attendance regularly.",
    ],
    sections: [
      {
        title: "Plan the school day",
        description: "Keep schedule and assignments in one place.",
        steps: [
          "Open Timetable before classes begin.",
          "Open Homework and note the subject, instructions, and due date.",
          "Review Calendar and Notifications for school changes.",
        ],
      },
      {
        title: "Review progress",
        description: "Use published records and ask when something looks wrong.",
        steps: [
          "Check Attendance and report a suspected error through the school.",
          "Review Exams, Results, and Report card after publication.",
          "Do not use another student's login or share private results and documents.",
        ],
      },
      {
        title: "Use school services",
        description: "Find personal service information without visiting multiple offices.",
        steps: [
          "Review Fees, Transport, Library, Leave, and Documents as needed.",
          "Use Settings to review the account and submit a profile image for approval.",
          "Contact the school to correct official academic or identity information.",
        ],
      },
    ],
    checks: ["Timetable checked", "Homework planned", "Updates read", "Private data protected"],
  },
};

const quickLinks: Record<GuideRole, QuickLink[]> = {
  SUPER_ADMIN: [
    { label: "Manage schools", description: "Create workspaces, logos, and route access.", href: "schools" },
    { label: "School setup", description: "Build the academic foundation in order.", href: "setup" },
    { label: "User accounts", description: "Create and protect staff access.", href: "users" },
    { label: "Audit logs", description: "Review sensitive activity across the school.", href: "audit-logs" },
  ],
  SCHOOL_ADMIN: [
    { label: "Open dashboard", description: "Start with today's school-wide exceptions.", href: "dashboard" },
    { label: "Academic setup", description: "Maintain years, classes, subjects, and allocations.", href: "setup" },
    { label: "Attendance overview", description: "Check completion and low-attendance cases.", href: "attendance/dashboard" },
    { label: "Management analytics", description: "Review trends and operational performance.", href: "management-analytics" },
  ],
  TEACHER: [
    { label: "My dashboard", description: "Review today's teaching work.", href: "teacher/dashboard" },
    { label: "Mark attendance", description: "Complete the correct class register.", href: "attendance" },
    { label: "Homework", description: "Publish work to assigned classes.", href: "homework" },
    { label: "Teacher timetable", description: "Review your daily schedule.", href: "timetable/teacher" },
  ],
  ACCOUNTANT: [
    { label: "Fee overview", description: "Review collections and outstanding balances.", href: "fees/dashboard" },
    { label: "Collect fees", description: "Record a verified student payment.", href: "fees/collection" },
    { label: "Payment history", description: "Confirm receipts and avoid duplicates.", href: "fees/payments" },
    { label: "Expenses", description: "Record and reconcile school expenses.", href: "expenses" },
  ],
  RECEPTIONIST: [
    { label: "Front desk dashboard", description: "Review today's operational work.", href: "dashboard" },
    { label: "Online admissions", description: "Verify and process applications.", href: "admissions" },
    { label: "Visitors", description: "Manage check-in and check-out.", href: "visitors" },
    { label: "Student pickup", description: "Verify and record authorized pickup.", href: "student-pickup" },
  ],
  PARENT: [
    { label: "Student space", description: "Choose a child and open their overview.", href: "my" },
    { label: "Notifications", description: "Read school and student updates.", href: "my/notifications" },
    { label: "Calendar", description: "Review events and important dates.", href: "my/calendar" },
    { label: "Settings", description: "Manage this device and notification preferences.", href: "my/settings" },
  ],
  STUDENT: [
    { label: "Student space", description: "Open your personal academic overview.", href: "my" },
    { label: "Notifications", description: "Read school and class updates.", href: "my/notifications" },
    { label: "Calendar", description: "Review events and important dates.", href: "my/calendar" },
    { label: "Settings", description: "Review your account and device options.", href: "my/settings" },
  ],
};

const studentSpaceScreenshots: GuideScreenshot[] = [
  {
    src: "/product-screenshots/student-overview.png",
    title: "Student overview",
    description: "Attendance, fees, homework, exams, and services in one mobile workspace.",
  },
  {
    src: "/product-screenshots/student-attendance.png",
    title: "Attendance",
    description: "Review the daily record and overall attendance percentage.",
  },
  {
    src: "/product-screenshots/student-homework.png",
    title: "Homework",
    description: "See active assignments, instructions, subjects, and due dates.",
  },
];

const accessSteps: Record<GuideRole, string[]> = {
  SUPER_ADMIN: [
    "On a new installation, open /onboarding and sign in with Clerk, or create a Clerk account from the same screen.",
    "Enter the private bootstrap secret and create the first school. This one-time step creates the first SUPER_ADMIN membership.",
    "After initial setup, open the existing school workspace. Create every additional school from Schools → Add School, not from onboarding.",
    "Confirm the school name and Super Admin role in the header before changing data.",
  ],
  SCHOOL_ADMIN: [
    "Ask the Super Admin to create your active Principal or School Admin account and share the correct school link.",
    "Open the school link, enter your registered mobile number, and verify the WhatsApp OTP.",
    "Choose the Principal or School Admin profile if the number has more than one role.",
    "Confirm the school name and role in the header before beginning setup or daily operations.",
  ],
  TEACHER: [
    "Ask the school administrator to create your Teacher record, link your login, and assign your classes and subjects.",
    "Open the school link, enter your registered mobile number, and verify the WhatsApp OTP.",
    "Choose the Teacher profile if the number has more than one account or role.",
    "Open My Dashboard and confirm that your classes, subjects, and timetable are visible before marking attendance.",
  ],
  ACCOUNTANT: [
    "Ask the school administrator to create your Accountant account and enable only the financial and operational modules you need.",
    "Open the school link, enter your registered mobile number, and verify the WhatsApp OTP.",
    "Choose the Accountant profile if the number has more than one account or role.",
    "Confirm the school name, role, current academic year, and opening balances before recording payments.",
  ],
  RECEPTIONIST: [
    "Ask the school administrator to create your Receptionist account and enable the approved front-office modules.",
    "Open the school link, enter your registered mobile number, and verify the WhatsApp OTP.",
    "Choose the Receptionist profile if the number has more than one account or role.",
    "Confirm access to admissions, students, visitors, pickup, and other assigned front-office pages.",
  ],
  PARENT: [
    "Ask the school to link your registered mobile number to the correct child or children.",
    "Open the school link, enter that mobile number, and verify the WhatsApp OTP.",
    "Choose the Parent profile, then select a child when more than one student is linked.",
    "Confirm the child's name and school before viewing records, paying fees, or submitting a request.",
  ],
  STUDENT: [
    "Ask the school to activate your Student login and confirm the registered mobile number.",
    "Open the school link, enter the registered number, and verify the WhatsApp OTP.",
    "Choose the Student profile if the number has more than one account or role.",
    "Confirm your name, class, section, and school before using Student Space.",
  ],
};

const securityResponsibilities: Record<GuideRole, string[]> = {
  SUPER_ADMIN: [
    "Review administrator access, school memberships, audit activity and system health regularly.",
    "Keep every school isolated; never copy or export one school's data into another workspace without documented authority.",
    "Coordinate backups, restore tests, incident response and the immediate removal of departed administrators.",
  ],
  SCHOOL_ADMIN: [
    "Approve staff access by job need and review active accounts whenever responsibilities change.",
    "Remove access promptly for departing staff and investigate unexpected exports, changes or sign-ins.",
    "Use approved school processes for retention, corrections, parent requests and security incident escalation.",
  ],
  TEACHER: [
    "Open only the student information needed for assigned teaching work and avoid unnecessary exports or screenshots.",
    "Do not share OTPs, devices, student documents, marks or attendance information through personal channels.",
    "Report a lost device, suspicious login or incorrect class access to the school immediately.",
  ],
  ACCOUNTANT: [
    "Verify the student, amount, payment method and reference before recording or communicating financial information.",
    "Never request or store UPI PINs, banking passwords or OTPs, and do not export fee data without approval.",
    "Report duplicate, altered or suspicious transactions through the school's incident channel.",
  ],
  RECEPTIONIST: [
    "Confirm identity before sharing student information, documents, visitor details or pickup status.",
    "Keep health, guardian contact and admission records out of public view and personal messaging accounts.",
    "Escalate unexpected access, identity mismatches and lost documents immediately.",
  ],
  PARENT: [
    "Use only your own account, protect OTPs and sign out after using a shared device.",
    "Confirm the selected child before viewing documents, paying fees or submitting requests.",
    "Tell the school immediately if the wrong child appears or you suspect account misuse.",
  ],
  STUDENT: [
    "Keep OTPs and account access private; never use another student's account.",
    "Do not share report cards, identity documents or classmates' information publicly.",
    "Tell a parent, teacher or school administrator if you see information that should not be available to you.",
  ],
};

function isGuideRole(role: string): role is GuideRole {
  return guideRoles.includes(role as GuideRole);
}

export function RoleUserGuide({
  currentRole,
  backHref,
  schoolSlug,
  workspacePages,
}: {
  currentRole: string;
  backHref: string;
  schoolSlug: string;
  workspacePages?: { title: string; href: string; group: string }[];
}) {
  const initialRole = isGuideRole(currentRole) ? currentRole : "STUDENT";
  const [selectedRole, setSelectedRole] = useState<GuideRole>(initialRole);
  const [activeTab, setActiveTab] = useState<"start" | "links" | "workflows" | "security">("start");
  const [search, setSearch] = useState("");
  const [selectedLinkGroup, setSelectedLinkGroup] = useState("ALL");
  const [linkSearch, setLinkSearch] = useState("");
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({});
  const moduleGuide = useMemo<Guide | null>(() => {
    if (!workspacePages) return null;
    const groups = new Map<string, string[]>();
    for (const page of workspacePages) {
      const steps = groups.get(page.group) ?? [];
      steps.push(`Open ${page.title} from the sidebar and review the available actions.`);
      groups.set(page.group, steps);
    }
    return {
      ...guides[initialRole],
      summary: "A workspace guide tailored to the pages enabled for your school and account.",
      start: ["Confirm the school and role shown in the header.", "Open an enabled module from the sidebar.", "Use the notification inbox to review new updates."],
      sections: [...groups].map(([title, steps]) => ({ title, description: "Available workspace pages", steps })),
      checks: ["Review outstanding work in your enabled modules.", "Check notifications and sign out on shared devices."],
    };
  }, [workspacePages, initialRole]);
  const guide = moduleGuide ?? guides[selectedRole];
  const access = moduleGuide
    ? ["Sign in using your school account.", "Confirm the active school and your role.", "Use the enabled workspace pages shown below."]
    : accessSteps[selectedRole];
  const availableLinks = useMemo(
    () =>
      workspacePages
        ? workspacePages.map((page) => ({ label: page.title, description: page.group, href: page.href }))
        : quickLinks[selectedRole],
    [workspacePages, selectedRole],
  );
  const linkGroups = useMemo(() => {
    if (!moduleGuide) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const link of availableLinks) {
      if (!seen.has(link.description)) {
        seen.add(link.description);
        list.push(link.description);
      }
    }
    return list;
  }, [moduleGuide, availableLinks]);
  const filteredLinks = useMemo(() => {
    const query = linkSearch.trim().toLowerCase();
    return availableLinks.filter((item) => {
      if (moduleGuide && selectedLinkGroup !== "ALL" && item.description !== selectedLinkGroup) return false;
      if (!query) return true;
      return item.label.toLowerCase().includes(query) || item.description.toLowerCase().includes(query);
    });
  }, [availableLinks, moduleGuide, selectedLinkGroup, linkSearch]);
  const currentLabel = isGuideRole(currentRole) ? guides[currentRole].label : currentRole;
  const isCurrentRoleGuide = selectedRole === currentRole;
  const totalSteps = access.length + guide.start.length + guide.sections.reduce((total, section) => total + section.steps.length, 0);
  const completedCount = Object.values(completedSteps).filter(Boolean).length;
  const progress = totalSteps ? Math.round((completedCount / totalSteps) * 100) : 0;
  const accessDoneCount = access.filter((_, index) => completedSteps[`access-${index}`]).length;
  const startDoneCount = guide.start.filter((_, index) => completedSteps[`start-${index}`]).length;
  const workflowTotalCount = guide.sections.reduce((total, section) => total + section.steps.length, 0);
  const workflowDoneCount = guide.sections.reduce(
    (total, section, sectionIndex) =>
      total + section.steps.filter((_, stepIndex) => completedSteps[`section-${sectionIndex}-${stepIndex}`]).length,
    0,
  );
  const guideTabs: {
    id: "start" | "links" | "workflows" | "security";
    label: string;
    icon: typeof KeyRound;
    badge?: string;
    badgeDone?: boolean;
  }[] = [
    {
      id: "start",
      label: "Getting started",
      icon: KeyRound,
      badge: `${accessDoneCount + startDoneCount}/${access.length + guide.start.length}`,
      badgeDone: accessDoneCount + startDoneCount === access.length + guide.start.length,
    },
    {
      id: "links",
      label: "Quick actions",
      icon: LayoutGrid,
      badge: String(availableLinks.length),
    },
    {
      id: "workflows",
      label: "Workflows",
      icon: ListChecks,
      badge: `${workflowDoneCount}/${workflowTotalCount}`,
      badgeDone: workflowTotalCount > 0 && workflowDoneCount === workflowTotalCount,
    },
    {
      id: "security",
      label: "Security & help",
      icon: ShieldCheck,
    },
  ];
  const screenshots = !moduleGuide && (selectedRole === "PARENT" || selectedRole === "STUDENT")
    ? studentSpaceScreenshots
    : [];
  const filteredSections = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return guide.sections;
    return guide.sections.filter((section) =>
      [section.title, section.description, ...section.steps]
        .some((value) => value.toLowerCase().includes(query)),
    );
  }, [guide, search]);

  function chooseRole(role: GuideRole) {
    setSelectedRole(role);
    setSearch("");
    setSelectedLinkGroup("ALL");
    setLinkSearch("");
    setCompletedSteps({});
  }

  function toggleStep(id: string) {
    setCompletedSteps((current) => ({ ...current, [id]: !current[id] }));
  }

  return (
    <div className="space-y-4 pb-10 sm:space-y-5">
      <section className="premium-card overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/15 px-4 py-2.5 sm:px-6">
          <Button asChild variant="ghost" size="sm" className="-ml-2 h-8 gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground">
            <Link href={backHref}><ArrowLeft className="size-3.5" /> Back to workspace</Link>
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            {moduleGuide && (
              <Badge variant="outline" className="rounded-full bg-card text-[10px] font-semibold">
                Tailored to enabled modules
              </Badge>
            )}
            <Badge variant="secondary" className="rounded-full text-[11px] font-semibold">
              Signed in as {currentLabel}
            </Badge>
          </div>
        </div>

        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1fr_290px] lg:items-center">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
              <BookOpenCheck className="size-3.5" /> SchoolDB guided help center
            </p>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-foreground sm:text-[28px]">
              {guide.label} user guide
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              {guide.summary}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                onClick={() => setActiveTab("start")}
                className="h-9 rounded-xl px-4 text-xs font-semibold"
              >
                Start from the beginning <ArrowRight className="size-3.5" />
              </Button>
              <Button asChild size="sm" variant="outline" className="h-9 rounded-xl bg-card px-4 text-xs font-semibold">
                <Link href={backHref}>Open my workspace</Link>
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border/80 bg-muted/20 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">Guide progress</p>
              <Badge variant={progress === 100 ? "success" : "secondary"} className="rounded-full text-[10px] tabular-nums">
                {completedCount} of {totalSteps} steps
              </Badge>
            </div>
            <div className="mt-2 flex items-baseline justify-between gap-3">
              <p className={cn("text-3xl font-black tracking-tight tabular-nums", progress === 100 ? "text-emerald-600 dark:text-emerald-400" : "text-primary")}>
                {progress}%
              </p>
              <button
                type="button"
                disabled={completedCount === 0}
                onClick={() => setCompletedSteps({})}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground transition hover:bg-card hover:text-foreground disabled:pointer-events-none disabled:opacity-45"
              >
                <RotateCcw className="size-3" /> Reset
              </button>
            </div>
            <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#2E54E4] to-emerald-500 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {!moduleGuide && (
        <section
          aria-labelledby="role-guide-heading"
          className="flex flex-col gap-2.5 rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex shrink-0 items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <CircleHelp className="size-3.5" />
            </span>
            <h2 id="role-guide-heading" className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
              Choose a role guide
            </h2>
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:justify-end" role="tablist" aria-label="Role guides">
            {guideRoles.map((role) => (
              <button
                key={role}
                type="button"
                role="tab"
                aria-selected={selectedRole === role}
                onClick={() => chooseRole(role)}
                className={cn(
                  "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                  selectedRole === role
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-border/80 bg-card text-foreground hover:border-primary/40 hover:bg-primary/[0.04]",
                )}
              >
                {guides[role].shortLabel}
                {role === currentRole ? " · You" : ""}
              </button>
            ))}
          </div>
        </section>
      )}

      <nav
        aria-label="User guide sections"
        className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border/80 bg-card p-1.5 shadow-xs"
        role="tablist"
      >
        {guideTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={`guide-panel-${tab.id}`}
              id={`guide-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 sm:text-sm",
                isActive
                  ? "bg-primary text-primary-foreground shadow-xs"
                  : "text-muted-foreground hover:bg-muted/40 hover:text-foreground",
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums",
                    isActive
                      ? "bg-primary-foreground/20 text-primary-foreground"
                      : tab.badgeDone
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {activeTab === "start" && (
        <div
          id="guide-panel-start"
          role="tabpanel"
          aria-labelledby="guide-tab-start"
          className="space-y-4 sm:space-y-5"
        >
          <section className="premium-card overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
            <div className="grid lg:grid-cols-[260px_1fr]">
              <div className="flex flex-col justify-between gap-4 border-b border-border/70 bg-gradient-to-br from-primary/[0.05] via-card to-card p-5 lg:border-b-0 lg:border-r">
                <div>
                  <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                    <KeyRound className="size-5" />
                  </span>
                  <p className="mt-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Begin here</p>
                  <h2 className="mt-1 text-lg font-extrabold tracking-tight text-foreground">Account to workspace</h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    The complete first-access path for a {guide.label}.
                  </p>
                </div>
                <Badge variant={accessDoneCount === access.length ? "success" : "secondary"} className="w-fit rounded-full text-[10px] tabular-nums">
                  {accessDoneCount} of {access.length} completed
                </Badge>
              </div>
              <ol
                className={cn(
                  "grid gap-3 p-4 sm:p-5",
                  access.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2",
                )}
              >
                {access.map((step, index) => {
                  const id = `access-${index}`;
                  const done = Boolean(completedSteps[id]);
                  return (
                    <li key={step} className="flex">
                      <button
                        type="button"
                        onClick={() => toggleStep(id)}
                        className={cn(
                          "flex w-full flex-col gap-3 rounded-xl border p-4 text-left transition-all",
                          done
                            ? "border-emerald-300/80 bg-emerald-500/[0.06] dark:border-emerald-500/35"
                            : "border-border/70 bg-muted/15 hover:border-primary/35 hover:bg-card hover:shadow-xs",
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "flex size-7 shrink-0 items-center justify-center rounded-lg text-xs font-black transition",
                              done
                                ? "bg-emerald-600 text-white"
                                : "bg-primary/10 text-primary ring-1 ring-primary/15",
                            )}
                          >
                            {done ? <Check className="size-3.5" /> : index + 1}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                            Step {index + 1}
                          </span>
                        </div>
                        <span className={cn("text-sm font-medium leading-relaxed text-foreground", done && "text-muted-foreground line-through decoration-emerald-500/60")}>
                          {step}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          </section>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="premium-card overflow-hidden rounded-2xl border-border/80 bg-card shadow-xs">
              <CardHeader className="border-b border-border/60 pb-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/12 text-amber-600 ring-1 ring-amber-500/20">
                      <Lightbulb className="size-4" />
                    </span>
                    <CardTitle className="text-sm font-bold">First login checklist</CardTitle>
                  </div>
                  <Badge variant={startDoneCount === guide.start.length ? "success" : "secondary"} className="rounded-full text-[10px] tabular-nums">
                    {startDoneCount}/{guide.start.length}
                  </Badge>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">Complete these steps before beginning daily work.</p>
              </CardHeader>
              <CardContent className="p-4">
                <ol className="space-y-2">
                  {guide.start.map((step, index) => {
                    const id = `start-${index}`;
                    const done = Boolean(completedSteps[id]);
                    return (
                      <li key={step}>
                        <button
                          type="button"
                          onClick={() => toggleStep(id)}
                          className={cn(
                            "flex w-full gap-2.5 rounded-xl border px-3 py-2.5 text-left text-xs leading-5 transition",
                            done
                              ? "border-emerald-300/80 bg-emerald-500/[0.06] text-emerald-950 dark:border-emerald-500/35 dark:text-emerald-100"
                              : "border-border/70 bg-muted/15 hover:border-primary/35 hover:bg-card",
                          )}
                        >
                          <span
                            className={cn(
                              "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
                              done ? "bg-emerald-600 text-white" : "bg-primary/10 text-primary",
                            )}
                          >
                            {done ? <Check className="size-3" /> : index + 1}
                          </span>
                          <span className={cn(done && "line-through decoration-emerald-500/50")}>{step}</span>
                        </button>
                      </li>
                    );
                  })}
                </ol>
              </CardContent>
            </Card>

            <Card className="premium-card overflow-hidden rounded-2xl border-border/80 bg-card shadow-xs">
              <CardHeader className="border-b border-border/60 pb-3.5">
                <div className="flex items-center gap-2.5">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/12 text-emerald-600 ring-1 ring-emerald-500/20">
                    <CheckCircle2 className="size-4" />
                  </span>
                  <CardTitle className="text-sm font-bold">End-of-day check</CardTitle>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">Verify these items before signing off for the day.</p>
              </CardHeader>
              <CardContent className="grid gap-2 p-4 sm:grid-cols-2 lg:grid-cols-1">
                {guide.checks.map((item) => (
                  <div key={item} className="flex items-center gap-2.5 rounded-xl border border-border/60 bg-muted/15 px-3 py-2.5 text-xs font-medium text-foreground">
                    <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600" /> {item}
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          {screenshots.length > 0 && (
            <section>
              <div className="mb-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-primary">Real product screens</p>
                <h2 className="mt-1 text-xl font-extrabold tracking-tight">See the flow before you begin</h2>
                <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">These mobile screenshots show the main Student Space experience used by students and linked parents.</p>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {screenshots.map((screenshot) => (
                  <a
                    key={screenshot.src}
                    href={screenshot.src}
                    target="_blank"
                    rel="noreferrer"
                    className="group overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs transition hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md"
                  >
                    <div className="relative aspect-[9/14] overflow-hidden bg-muted/30">
                      <Image src={screenshot.src} alt={screenshot.title} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover object-top transition duration-500 group-hover:scale-[1.02]" />
                    </div>
                    <div className="p-4">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="text-sm font-bold">{screenshot.title}</h3>
                        <ExternalLink className="size-3.5 text-muted-foreground group-hover:text-primary" />
                      </div>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{screenshot.description}</p>
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {activeTab === "links" && (
        <section
          id="guide-panel-links"
          role="tabpanel"
          aria-labelledby="guide-tab-links"
          className="premium-card overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-5 py-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                <LayoutGrid className="size-4" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-bold tracking-tight text-foreground">Quick actions</h2>
                  <Badge variant="secondary" className="rounded-full text-[10px] tabular-nums">
                    {filteredLinks.length} {filteredLinks.length === 1 ? "link" : "links"}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {isCurrentRoleGuide
                    ? "Jump directly to pages enabled inside the current school."
                    : "Sign in with this role to open its workspace links."}
                </p>
              </div>
            </div>

            {availableLinks.length > 8 && (
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={linkSearch}
                  onChange={(event) => setLinkSearch(event.target.value)}
                  placeholder="Filter quick links…"
                  className="h-9 w-full rounded-xl border border-border/80 bg-card pl-8 pr-8 text-xs text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
                />
                {linkSearch && (
                  <button
                    type="button"
                    onClick={() => setLinkSearch("")}
                    aria-label="Clear quick link filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <X className="size-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {moduleGuide && linkGroups.length > 1 && (
            <div className="flex flex-wrap gap-1.5 border-b border-border/60 bg-muted/10 px-5 py-3">
              {["ALL", ...linkGroups].map((group) => (
                <button
                  key={group}
                  type="button"
                  onClick={() => setSelectedLinkGroup(group)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[11px] font-semibold transition",
                    selectedLinkGroup === group
                      ? "border-primary bg-primary text-primary-foreground shadow-xs"
                      : "border-border/80 bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground",
                  )}
                >
                  {group === "ALL" ? `All (${availableLinks.length})` : group}
                </button>
              ))}
            </div>
          )}

          <div className="p-4 sm:p-5">
            {filteredLinks.length > 0 ? (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {filteredLinks.map((item) => {
                  const inner = (
                    <>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold leading-snug text-foreground group-hover:text-primary">
                          {item.label}
                        </p>
                        <p className={cn("mt-0.5 text-xs text-muted-foreground", moduleGuide ? "truncate" : "line-clamp-2 leading-relaxed")}>
                          {item.description}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-muted/20 text-muted-foreground transition",
                          isCurrentRoleGuide && "group-hover:border-primary/30 group-hover:bg-primary/10 group-hover:text-primary",
                        )}
                      >
                        {isCurrentRoleGuide ? <ArrowUpRight className="size-3.5" /> : <LockKeyhole className="size-3.5" />}
                      </span>
                    </>
                  );

                  return isCurrentRoleGuide ? (
                    <Link
                      key={item.href}
                      href={`/${schoolSlug}/${item.href}`}
                      className="group flex items-start justify-between gap-3 rounded-xl border border-border/80 bg-card p-3.5 transition-all hover:border-primary/35 hover:bg-primary/[0.02] hover:shadow-xs"
                    >
                      {inner}
                    </Link>
                  ) : (
                    <div
                      key={item.href}
                      className="flex items-start justify-between gap-3 rounded-xl border border-border/60 bg-muted/20 p-3.5 opacity-80"
                    >
                      {inner}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border/80 px-6 py-8 text-center">
                <p className="text-sm font-semibold text-foreground">No matching workspace links</p>
                <button
                  type="button"
                  onClick={() => {
                    setLinkSearch("");
                    setSelectedLinkGroup("ALL");
                  }}
                  className="mt-2 text-xs font-semibold text-primary hover:underline"
                >
                  Reset quick link filter
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {activeTab === "workflows" && (
        <div
          id="guide-panel-workflows"
          role="tabpanel"
          aria-labelledby="guide-tab-workflows"
          className="space-y-4"
          aria-live="polite"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/80 bg-card px-4 py-3 shadow-xs">
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={`Search the ${guide.shortLabel} guide steps…`}
                className="h-10 w-full rounded-xl border border-border/80 bg-card pl-9 pr-9 text-sm text-foreground outline-none transition placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear guide search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            <Badge variant="secondary" className="shrink-0 rounded-full text-[11px] tabular-nums">
              {filteredSections.length} of {guide.sections.length} sections
            </Badge>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {filteredSections.map((section) => {
              const sectionIndex = guide.sections.indexOf(section);
              const sectionDone = section.steps.filter((_, stepIndex) => completedSteps[`section-${sectionIndex}-${stepIndex}`]).length;
              const sectionComplete = sectionDone === section.steps.length && section.steps.length > 0;
              return (
                <Card key={section.title} className="premium-card overflow-hidden rounded-2xl border-border/80 bg-card shadow-xs">
                  <CardHeader className="border-b border-border/60 bg-muted/10 px-5 py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5">
                        <span className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl text-xs font-black shadow-xs",
                          sectionComplete ? "bg-emerald-600 text-white" : "bg-primary text-primary-foreground",
                        )}>
                          {sectionComplete ? <Check className="size-4" /> : sectionIndex + 1}
                        </span>
                        <div>
                          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
                            <Clock3 className="size-3" /> Guided workflow
                          </p>
                          <CardTitle className="mt-0.5 text-base font-bold">{section.title}</CardTitle>
                          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{section.description}</p>
                        </div>
                      </div>
                      <Badge variant={sectionComplete ? "success" : "secondary"} className="shrink-0 rounded-full text-[10px] tabular-nums">
                        {sectionDone}/{section.steps.length} done
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="p-4 sm:p-5">
                    <ol className="space-y-2">
                      {section.steps.map((step, stepIndex) => {
                        const id = `section-${sectionIndex}-${stepIndex}`;
                        const done = Boolean(completedSteps[id]);
                        return (
                          <li key={step}>
                            <button
                              type="button"
                              onClick={() => toggleStep(id)}
                              className={cn(
                                "group flex w-full gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm leading-6 transition",
                                done
                                  ? "border-emerald-300/75 bg-emerald-500/[0.05] dark:border-emerald-500/30"
                                  : "border-border/60 bg-muted/15 hover:border-primary/30 hover:bg-primary/[0.025]",
                              )}
                            >
                              <span
                                className={cn(
                                  "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-black transition",
                                  done
                                    ? "bg-emerald-600 text-white"
                                    : "border border-border/80 bg-card text-primary shadow-xs",
                                )}
                              >
                                {done ? <Check className="size-3.5" /> : stepIndex + 1}
                              </span>
                              <span className={cn("text-foreground", done && "text-muted-foreground line-through decoration-emerald-500/50")}>
                                {step}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {filteredSections.length === 0 && (
            <div className="rounded-2xl border border-dashed border-border/80 bg-card p-10 text-center">
              <Search className="mx-auto size-6 text-muted-foreground" />
              <p className="mt-3 text-sm font-bold text-foreground">No guide steps found</p>
              <p className="mt-1 text-xs text-muted-foreground">Try another word or clear the search.</p>
              <Button variant="outline" size="sm" onClick={() => setSearch("")} className="mt-4 rounded-xl">
                Clear search
              </Button>
            </div>
          )}
        </div>
      )}

      {activeTab === "security" && (
        <div
          id="guide-panel-security"
          role="tabpanel"
          aria-labelledby="guide-tab-security"
          className="space-y-4 sm:space-y-5"
        >
          <section className="premium-card overflow-hidden rounded-2xl border border-border/80 bg-card shadow-xs">
            <div className="grid gap-0 lg:grid-cols-[260px_1fr]">
              <div className="border-b border-border/70 bg-gradient-to-br from-primary/[0.05] via-card to-card p-5 lg:border-b-0 lg:border-r">
                <span className="flex size-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
                  <ShieldCheck className="size-5" />
                </span>
                <p className="mt-3.5 text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                  Role-aware security
                </p>
                <h2 className="mt-1 text-lg font-extrabold tracking-tight text-foreground">
                  Protect data in your role
                </h2>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                  Security is shared between SchoolDB, the school and every signed-in user.
                </p>
                <Link href="/security" className="mt-3.5 inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline">
                  Read the Trust Center <ExternalLink className="size-3.5" />
                </Link>
              </div>
              <ul className="grid gap-3 p-4 sm:grid-cols-3 sm:p-5">
                {securityResponsibilities[selectedRole].map((item, index) => (
                  <li key={item} className="rounded-xl border border-border/70 bg-muted/15 p-4">
                    <span className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-[11px] font-black text-primary ring-1 ring-primary/15">
                      0{index + 1}
                    </span>
                    <p className="mt-3 text-xs leading-5 text-muted-foreground">{item}</p>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="grid gap-3.5 md:grid-cols-3">
            <SupportCard icon={CloudOff} title="Offline work" text="Sync while online first. Saved information and supported pending work remain available on this trusted device. Reconnect and confirm pending requests reach zero." />
            <SupportCard icon={LockKeyhole} title="Protect school data" text="Never share OTPs, payment details, student documents, or exported reports. Sign out after using a shared device." />
            <SupportCard icon={Search} title="Missing a menu?" text="Menus depend on school route access, your role, and individual permissions. Ask the Principal/Admin to review all three." />
          </section>

          <div className="flex flex-col gap-3 rounded-2xl border border-primary/20 bg-primary/[0.04] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
                <ShieldCheck className="size-4" />
              </span>
              <div>
                <p className="text-sm font-bold text-foreground">Need more help?</p>
                <p className="mt-0.5 text-xs text-muted-foreground">Use Queries for staff support, or contact the school office for account and record corrections.</p>
              </div>
            </div>
            <Button asChild variant="outline" size="sm" className="shrink-0 rounded-xl bg-card text-xs font-semibold">
              <Link href={backHref}><KeyRound className="size-3.5" /> Return to workspace</Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function SupportCard({ icon: Icon, title, text }: { icon: typeof CloudOff; title: string; text: string }) {
  return (
    <Card className="premium-card rounded-2xl border-border/80 bg-card shadow-xs">
      <CardContent className="p-4 sm:p-5">
        <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary ring-1 ring-primary/15">
          <Icon className="size-4" />
        </span>
        <h2 className="mt-3 text-sm font-bold text-foreground">{title}</h2>
        <p className="mt-1.5 text-xs leading-5 text-muted-foreground">{text}</p>
      </CardContent>
    </Card>
  );
}
