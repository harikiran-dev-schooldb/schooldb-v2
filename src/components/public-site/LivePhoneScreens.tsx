"use client";

import { useState } from "react";
import {
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  FileText,
  GraduationCap,
  Home,
  IndianRupee,
  LayoutGrid,
  RefreshCw,
  Search,
  Trophy,
  Users,
} from "lucide-react";

export type LiveScreenId =
  | "student-overview"
  | "student-attendance"
  | "student-results"
  | "student-homework"
  | "admin-command"
  | "admin-payments";

function PhoneShell({
  title,
  activeTab,
  isAdmin = false,
  children,
}: {
  title: string;
  activeTab: string;
  isAdmin?: boolean;
  children: React.ReactNode;
}) {
  const studentTabs = [
    { id: "home", label: "Home", icon: Home },
    { id: "attendance", label: "Attendance", icon: Calendar },
    { id: "homework", label: "Homework", icon: ClipboardList },
    { id: "results", label: "Results", icon: GraduationCap },
    { id: "more", label: "More", icon: LayoutGrid },
  ];

  const adminTabs = [
    { id: "home", label: "Command", icon: Building2 },
    { id: "students", label: "Students", icon: Users },
    { id: "fees", label: "Payments", icon: IndianRupee },
    { id: "support", label: "Support", icon: Bell },
  ];

  const tabs = isAdmin ? adminTabs : studentTabs;

  return (
    <div className="mx-auto w-full max-w-[332px] rounded-[2.6rem] border-[6px] border-slate-900 bg-slate-900 p-1.5 shadow-[0_28px_70px_rgba(15,23,42,0.24)]">
      <div className="relative flex h-[590px] flex-col overflow-hidden rounded-[2.1rem] bg-[#f4f6fb] text-left text-slate-900">
        {/* Status bar + camera punch */}
        <div className="flex items-center justify-between bg-white px-5 pb-1.5 pt-2.5 text-[10px] font-semibold text-slate-700">
          <span>9:34</span>
          <span className="h-3.5 w-3.5 rounded-full bg-slate-900" aria-hidden="true" />
          <span className="flex items-center gap-1 text-[9px] text-slate-500">
            <span>5G</span>
            <span className="inline-block h-2.5 w-4 rounded-sm border border-slate-400 p-[1px]">
              <span className="block h-full w-3/4 rounded-[1px] bg-slate-700" />
            </span>
          </span>
        </div>

        {/* App Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-3.5 pb-2.5 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[10px] font-black text-indigo-700 shadow-xs">
              SDB
            </div>
            <div>
              <p className="text-[8px] font-bold uppercase tracking-[0.14em] text-indigo-600">
                ABC Public School
              </p>
              <p className="text-sm font-black leading-tight tracking-tight text-slate-950">
                {title}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="relative flex size-7 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600">
              <Bell className="size-3.5" />
              <span className="absolute -right-0.5 -top-0.5 rounded-full bg-rose-500 px-1 text-[7px] font-bold text-white">
                {isAdmin ? "4" : "22"}
              </span>
            </div>
            <div className="flex size-7 items-center justify-center rounded-full bg-[#4338ca] text-[10px] font-bold text-white">
              {isAdmin ? "AD" : "SK"}
            </div>
          </div>
        </div>

        {/* Screen Body */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {children}
        </div>

        {/* Bottom Navigation */}
        <div className="grid border-t border-slate-200/80 bg-white px-2 pb-2 pt-1.5" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === activeTab;
            return (
              <div key={tab.id} className="flex flex-col items-center gap-0.5">
                <div
                  className={`flex h-6 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-indigo-50 text-[#4338ca]" : "text-slate-400"
                  }`}
                >
                  <Icon className="size-3.5" />
                </div>
                <span
                  className={`text-[9px] font-semibold ${
                    active ? "text-[#4338ca]" : "text-slate-500"
                  }`}
                >
                  {tab.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  tone,
  icon: Icon,
}: {
  label: string;
  value: string;
  sub: string;
  tone: "indigo" | "emerald" | "violet" | "amber";
  icon: typeof Calendar;
}) {
  const toneMap = {
    indigo: {
      bar: "from-indigo-500 to-violet-500",
      border: "border-indigo-200/80",
      badge: "bg-indigo-50 text-indigo-600",
    },
    emerald: {
      bar: "from-emerald-500 to-teal-500",
      border: "border-emerald-200/80",
      badge: "bg-emerald-50 text-emerald-600",
    },
    violet: {
      bar: "from-violet-500 to-indigo-500",
      border: "border-violet-200/80",
      badge: "bg-violet-50 text-violet-600",
    },
    amber: {
      bar: "from-amber-500 to-orange-500",
      border: "border-amber-200/80",
      badge: "bg-amber-50 text-amber-600",
    },
  }[tone];

  return (
    <div className={`relative overflow-hidden rounded-2xl border ${toneMap.border} bg-white p-2.5 shadow-xs`}>
      <div className={`absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r ${toneMap.bar}`} />
      <div className="flex items-center gap-1.5 pt-0.5">
        <span className={`flex size-6 items-center justify-center rounded-lg ${toneMap.badge}`}>
          <Icon className="size-3.5" />
        </span>
        <span className="truncate text-[10px] font-semibold text-slate-600">{label}</span>
      </div>
      <p className="mt-1.5 text-lg font-black tracking-tight text-slate-950">{value}</p>
      <p className="truncate text-[9px] text-slate-500">{sub}</p>
    </div>
  );
}

function StudentOverviewScreen() {
  return (
    <PhoneShell title="Student Portal" activeTab="home">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="flex size-10 items-center justify-center rounded-full border-2 border-indigo-200 bg-indigo-50 text-xs font-black text-indigo-700">
            SK
          </div>
          <div>
            <p className="text-[9px] font-bold text-indigo-600">Sunday, 20 Dec</p>
            <p className="text-sm font-black text-slate-950">Sanjana Kumar</p>
            <p className="text-[9px] text-slate-500">Admission no. DEMO26-0065</p>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {["X · B", "2026-27", "Roll 1002"].map((tag) => (
            <span key={tag} className="rounded-full bg-indigo-50 px-2 py-0.5 text-[9px] font-bold text-indigo-700">
              {tag}
            </span>
          ))}
        </div>
        <div className="mt-2.5 grid grid-cols-2 gap-1.5">
          <span className="rounded-xl bg-[#4338ca] py-1.5 text-center text-[10px] font-bold text-white">
            View homework
          </span>
          <span className="rounded-xl border border-slate-200 bg-white py-1.5 text-center text-[10px] font-bold text-slate-700">
            Timetable
          </span>
        </div>
      </div>

      <p className="px-0.5 text-[11px] font-black text-slate-900">At a glance</p>
      <div className="grid grid-cols-2 gap-2">
        <KpiCard label="Attendance" value="89.9%" sub="159 sessions" tone="emerald" icon={Calendar} />
        <KpiCard label="Homework" value="7" sub="Active assignments" tone="violet" icon={ClipboardList} />
        <KpiCard label="Fee balance" value="₹24,000" sub="Payment pending" tone="indigo" icon={IndianRupee} />
        <KpiCard label="Next exam" value="FA-4" sub="Starts 12 Jan" tone="amber" icon={GraduationCap} />
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold text-slate-900">School update</p>
          <span className="text-[9px] font-bold text-indigo-600">View all</span>
        </div>
        <div className="mt-2 flex items-center gap-2.5 rounded-xl bg-slate-50 p-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
            <Bell className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[10px] font-bold text-slate-900">Winter break circular</p>
            <p className="truncate text-[9px] text-slate-500">21 Dec – 26 Dec · Holidays</p>
          </div>
          <ChevronRight className="size-3.5 text-slate-400" />
        </div>
      </div>
    </PhoneShell>
  );
}

function StudentAttendanceScreen() {
  const [selectedDay, setSelectedDay] = useState(16);
  const statusByDay: Record<number, { label: string; tone: string; dot: string }> = {
    1: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    2: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    3: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    4: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    5: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    7: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    8: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    9: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    10: { label: "Late", tone: "bg-orange-50 text-orange-700", dot: "bg-orange-500" },
    11: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    12: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    14: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    15: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
    16: { label: "Present", tone: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  };

  const activeStatus = statusByDay[selectedDay] ?? {
    label: "Not recorded",
    tone: "bg-slate-100 text-slate-600",
    dot: "bg-slate-400",
  };

  return (
    <PhoneShell title="Attendance" activeTab="attendance">
      <div className="grid grid-cols-2 gap-2">
        <KpiCard label="Year attendance" value="89.9%" sub="159 sessions" tone="indigo" icon={Calendar} />
        <KpiCard label="Attended" value="143" sub="12 absent · 4 leave" tone="emerald" icon={CheckCircle2} />
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="rounded-xl bg-slate-50 px-3 py-2 text-center">
          <p className="text-[8px] font-bold uppercase tracking-wider text-slate-400">
            Attendance calendar
          </p>
          <p className="text-xs font-black text-slate-900">December 2026</p>
        </div>

        <div className="mt-2.5 grid grid-cols-7 gap-1 text-center text-[8px] font-bold text-slate-400">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <span key={d}>{d}</span>
          ))}
        </div>

        <div className="mt-1.5 grid grid-cols-7 gap-1 text-center">
          <span />
          <span />
          {Array.from({ length: 19 }, (_, idx) => idx + 1).map((day) => {
            const st = statusByDay[day];
            const isSelected = day === selectedDay;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`mx-auto flex size-6 items-center justify-center rounded-full text-[9px] font-bold transition ${
                  isSelected
                    ? "ring-2 ring-indigo-600 " + (st ? st.tone : "bg-indigo-50 text-indigo-700")
                    : st
                      ? st.tone + " hover:ring-1 hover:ring-indigo-300"
                      : "text-slate-400 hover:bg-slate-100"
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-2">
          <div>
            <p className="text-[10px] font-bold text-slate-900">
              {selectedDay} December 2026
            </p>
            <p className="text-[8px] text-slate-500">Tap any date to inspect</p>
          </div>
          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold ${activeStatus.tone}`}>
            <span className={`size-1.5 rounded-full ${activeStatus.dot}`} />
            {activeStatus.label}
          </span>
        </div>
      </div>
    </PhoneShell>
  );
}

function StudentResultsScreen() {
  const [selectedExam, setSelectedExam] = useState(0);
  const exams = [
    { name: "Formative Assessment 3", marks: "158 / 240 marks", pct: "65.8% · Pass", pass: true },
    { name: "Summative Assessment 1", marks: "806 / 1200 marks", pct: "67.2% · Pass", pass: true },
    { name: "Formative Assessment 2", marks: "148 / 240 marks", pct: "61.7% · Pass", pass: true },
    { name: "Formative Assessment 1", marks: "129 / 240 marks", pct: "53.8% · Pass", pass: true },
  ];

  return (
    <PhoneShell title="Results" activeTab="results">
      <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-3 py-2.5 shadow-xs">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <FileText className="size-4" />
          </span>
          <div>
            <p className="text-[11px] font-bold text-slate-900">Year report card</p>
            <p className="text-[9px] text-slate-500">Annual performance & PDF</p>
          </div>
        </div>
        <ChevronRight className="size-4 text-slate-400" />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <KpiCard label="Average" value="62.1%" sub="across 4 scored exams" tone="indigo" icon={Trophy} />
        <KpiCard label="Best" value="67.2%" sub="Summative Assessment 1" tone="emerald" icon={CheckCircle2} />
      </div>

      <div>
        <p className="px-0.5 text-[11px] font-black text-slate-900">Exam results</p>
        <p className="px-0.5 text-[9px] text-slate-500">Tap any exam for subject-wise marks</p>
        <div className="mt-1.5 divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          {exams.map((exam, idx) => (
            <button
              key={exam.name}
              type="button"
              onClick={() => setSelectedExam(idx)}
              className={`flex w-full items-center gap-2.5 px-3 py-2.5 text-left transition ${
                selectedExam === idx ? "bg-indigo-50/50" : "hover:bg-slate-50"
              }`}
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <Trophy className="size-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[10px] font-bold text-slate-900">{exam.name}</p>
                <p className="text-[9px] text-slate-500">{exam.marks}</p>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[8px] font-bold text-emerald-700">
                {exam.pct}
              </span>
            </button>
          ))}
        </div>
      </div>
    </PhoneShell>
  );
}

function StudentHomeworkScreen() {
  const assignments = [
    {
      subject: "MATHS",
      title: "Maths - Classwork revision",
      desc: "Revise quadratic equations and solve five practice problems in your notebook.",
      assigned: "16 Dec 2026",
      due: "Due 22 Dec 2026",
      urgent: false,
    },
    {
      subject: "PHYSICS",
      title: "Optics ray diagram sheet",
      desc: "Complete concave and convex lens diagrams with focal length calculations.",
      assigned: "15 Dec 2026",
      due: "Due 21 Dec 2026",
      urgent: true,
    },
  ];

  return (
    <PhoneShell title="Homework" activeTab="homework">
      <div className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white px-3 py-2 shadow-xs">
        <div>
          <p className="text-xs font-black text-slate-900">Homework</p>
          <p className="text-[9px] text-slate-500">X · Section B · 2026-27</p>
        </div>
        <span className="flex size-7 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">
          <RefreshCw className="size-3.5" />
        </span>
      </div>

      <p className="px-0.5 text-[11px] font-black text-slate-900">Active assignments</p>

      {assignments.map((item) => (
        <div key={item.title} className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
          <div className="flex items-center gap-1.5">
            <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[8px] font-extrabold text-indigo-700">
              {item.subject}
            </span>
            <span
              className={`rounded-md px-2 py-0.5 text-[8px] font-bold ${
                item.urgent ? "bg-rose-50 text-rose-600" : "bg-amber-50 text-amber-700"
              }`}
            >
              {item.urgent ? "Due tomorrow" : "Upcoming"}
            </span>
          </div>
          <p className="mt-2 text-xs font-black text-slate-950">{item.title}</p>
          <p className="mt-1 text-[10px] leading-4 text-slate-600">{item.desc}</p>
          <p className="mt-2 text-[10px] font-bold text-[#4338ca]">Read full instructions</p>
          <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-[8px] font-semibold">
            <span className="text-slate-500">Assigned {item.assigned}</span>
            <span className={item.urgent ? "text-rose-600" : "text-indigo-600"}>{item.due}</span>
          </div>
        </div>
      ))}
    </PhoneShell>
  );
}

function AdminCommandScreen() {
  return (
    <PhoneShell title="Command Centre" activeTab="home" isAdmin>
      <div className="grid grid-cols-2 gap-2">
        <KpiCard label="Active students" value="1,248" sub="2026-27 enrolled" tone="indigo" icon={Users} />
        <KpiCard label="Attendance" value="94.6%" sub="Today across 38 classes" tone="emerald" icon={Calendar} />
        <KpiCard label="Collections" value="₹18.4L" sub="This month (INR)" tone="violet" icon={IndianRupee} />
        <KpiCard label="Open queries" value="6" sub="2 high priority" tone="amber" icon={Bell} />
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <p className="text-[11px] font-black text-slate-900">Quick actions</p>
        <div className="mt-2 divide-y divide-slate-100">
          {[
            ["Daily attendance review", "36 of 38 sections marked"],
            ["Fee receipts & ledger", "14 payments recorded today"],
            ["Parent support inbox", "Assign & reply to queries"],
          ].map(([title, sub]) => (
            <div key={title} className="flex items-center justify-between py-2 first:pt-0 last:pb-0">
              <div>
                <p className="text-[10px] font-bold text-slate-900">{title}</p>
                <p className="text-[9px] text-slate-500">{sub}</p>
              </div>
              <ChevronRight className="size-3.5 text-slate-400" />
            </div>
          ))}
        </div>
      </div>
    </PhoneShell>
  );
}

function AdminPaymentsScreen() {
  const payments = [
    { name: "Sanjana Kumar", cls: "X · B", amount: "₹12,000", mode: "UPI", receipt: "RCP-2026-1048" },
    { name: "Rohan Verma", cls: "VIII · A", amount: "₹9,500", mode: "Bank", receipt: "RCP-2026-1047" },
    { name: "Ananya Reddy", cls: "VI · C", amount: "₹8,200", mode: "UPI", receipt: "RCP-2026-1046" },
    { name: "Karthik Nair", cls: "IX · A", amount: "₹11,000", mode: "Cash", receipt: "RCP-2026-1045" },
  ];

  return (
    <PhoneShell title="Payment History" activeTab="fees" isAdmin>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[10px] text-slate-400 shadow-xs">
        <Search className="size-3.5" />
        <span>Search student, receipt or mode...</span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <KpiCard label="Today's total" value="₹40,700" sub="4 verified receipts" tone="emerald" icon={IndianRupee} />
        <KpiCard label="Digital share" value="73%" sub="UPI & bank transfer" tone="indigo" icon={CheckCircle2} />
      </div>

      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
        {payments.map((p) => (
          <div key={p.receipt} className="flex items-center justify-between px-3 py-2.5">
            <div>
              <p className="text-[10px] font-bold text-slate-900">{p.name}</p>
              <p className="text-[8px] text-slate-500">
                {p.cls} · {p.receipt}
              </p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-black text-emerald-700">{p.amount}</p>
              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[8px] font-bold text-slate-600">
                {p.mode}
              </span>
            </div>
          </div>
        ))}
      </div>
    </PhoneShell>
  );
}

export function LivePhoneScreen({ screenId }: { screenId: LiveScreenId }) {
  switch (screenId) {
    case "student-overview":
      return <StudentOverviewScreen />;
    case "student-attendance":
      return <StudentAttendanceScreen />;
    case "student-results":
      return <StudentResultsScreen />;
    case "student-homework":
      return <StudentHomeworkScreen />;
    case "admin-command":
      return <AdminCommandScreen />;
    case "admin-payments":
      return <AdminPaymentsScreen />;
  }
}
