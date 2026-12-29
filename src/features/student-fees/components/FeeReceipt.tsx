"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import QRCode from "react-qr-code";
import {
  AlertTriangle,
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarDays,
  Check,
  Clock3,
  Copy,
  CreditCard,
  FileText,
  Globe,
  GraduationCap,
  Hash,
  Link2,
  Mail,
  MapPin,
  Phone,
  Printer,
  Receipt,
  RotateCcw,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

type Allocation = {
  installmentId: string;
  installmentName: string;
  sequence?: number;
  dueDate?: string;
  feeCategory: string;
  feePlanName?: string;
  amount: number;
  termPayable?: number;
  termPaid?: number;
  termBalance?: number;
  termStatus?: string;
};

type Payment = {
  identitySource?: string;
  id: string;
  receiptNo: string;
  paymentDate: string;
  recordedAt?: string;
  amount: number;
  paymentMode: string;
  referenceNo: string | null;
  remarks: string | null;
  status: string;
  voidReason?: string | null;
  voidedAt?: string | null;
  remainingOnAllocatedItems?: number;

  school: {
    id: string;
    name: string;
    slug?: string;
    logoUrl?: string | null;
    address?: string | null;
    phone?: string | null;
    email?: string | null;
    website?: string | null;
    affiliationNumber?: string | null;
    udiseCode?: string | null;
    motto?: string | null;
    signatoryName?: string | null;
    signatoryTitle?: string | null;
  };

  student: {
    id: string;
    fullName: string | null;
    admissionNo: string;
    class: string;
    section: string;
    rollNo?: number | null;
    academicYear: string;
  };

  allocations: Allocation[];
};

type Props = {
  schoolSlug?: string;
  paymentId: string;
};

const emptySubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

function money(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatDateTime(value: string | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function formatPaymentMode(mode: string) {
  const map: Record<string, string> = {
    CASH: "Cash",
    UPI: "UPI",
    CARD: "Card",
    BANK_TRANSFER: "Bank Transfer / NEFT / RTGS",
    CHEQUE: "Cheque",
    ONLINE: "Online Gateway",
    DD: "Demand Draft",
  };
  if (map[mode]) return map[mode];
  return mode
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function statusMeta(status: string) {
  switch (status.toUpperCase()) {
    case "SUCCESS":
      return {
        label: "Payment Confirmed",
        pill: "border-emerald-200 bg-emerald-50 text-emerald-700",
        dot: "bg-emerald-500",
        icon: BadgeCheck,
        watermark: null as string | null,
      };
    case "VOID":
      return {
        label: "Voided Receipt",
        pill: "border-rose-200 bg-rose-50 text-rose-700",
        dot: "bg-rose-500",
        icon: AlertTriangle,
        watermark: "VOID",
      };
    case "REFUNDED":
      return {
        label: "Refunded",
        pill: "border-info/25 bg-info/5 text-info",
        dot: "bg-info",
        icon: RotateCcw,
        watermark: "REFUNDED",
      };
    default:
      return {
        label: status.replaceAll("_", " ") || "Pending",
        pill: "border-amber-200 bg-amber-50 text-amber-700",
        dot: "bg-amber-500",
        icon: Clock3,
        watermark: null as string | null,
      };
  }
}

function numberToWords(amount: number) {
  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];

  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  function convert(n: number): string {
    if (n < 20) return ones[n];
    if (n < 100) {
      return tens[Math.floor(n / 10)] + (n % 10 ? ` ${ones[n % 10]}` : "");
    }
    if (n < 1000) {
      return (
        `${ones[Math.floor(n / 100)]} Hundred` +
        (n % 100 ? ` ${convert(n % 100)}` : "")
      );
    }
    if (n < 100000) {
      return (
        `${convert(Math.floor(n / 1000))} Thousand` +
        (n % 1000 ? ` ${convert(n % 1000)}` : "")
      );
    }
    if (n < 10000000) {
      return (
        `${convert(Math.floor(n / 100000))} Lakh` +
        (n % 100000 ? ` ${convert(n % 100000)}` : "")
      );
    }
    return (
      `${convert(Math.floor(n / 10000000))} Crore` +
      (n % 10000000 ? ` ${convert(n % 10000000)}` : "")
    );
  }

  const safeAmount = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const rupees = Math.floor(safeAmount);
  const paise = Math.round((safeAmount - rupees) * 100);

  if (rupees === 0 && paise === 0) return "Zero Rupees Only";
  let result = rupees > 0 ? `${convert(rupees)} Rupee${rupees === 1 ? "" : "s"}` : "";
  if (paise > 0) {
    result += `${result ? " and " : ""}${convert(paise)} Paise`;
  }
  return `${result} Only`;
}

function getInitials(name: string | null | undefined) {
  if (!name?.trim()) return "S";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

function InfoTile({
  icon: Icon,
  label,
  value,
  subValue,
  mono = false,
}: {
  icon: React.ElementType;
  label: string;
  value: string;
  subValue?: string | null;
  mono?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200/90 bg-slate-50/75 px-3.5 py-2.5">
      <div className="flex items-center gap-1.5">
        <Icon className="size-3.5 text-primary" />
        <p className="text-[9.5px] font-bold tracking-[0.14em] text-slate-500 uppercase">
          {label}
        </p>
      </div>
      <p
        className={`mt-1 break-words text-[13px] font-bold text-slate-900 ${
          mono ? "font-mono tracking-tight" : ""
        }`}
      >
        {value || "—"}
      </p>
      {subValue ? (
        <p className="mt-0.5 text-[10.5px] font-medium text-slate-500">
          {subValue}
        </p>
      ) : null}
    </div>
  );
}

type TermGroup = {
  termName: string;
  planNames: string[];
  subtotal: number;
  termBalance: number;
  rows: Allocation[];
};

function groupAllocationsByTerm(allocations: Allocation[]): TermGroup[] {
  const groups = new Map<string, TermGroup>();
  for (const row of allocations) {
    const key = row.installmentName?.trim() || "Fee Payment";
    const existing = groups.get(key);
    const planName = row.feePlanName?.trim();
    const balance = typeof row.termBalance === "number" ? row.termBalance : 0;
    if (!existing) {
      groups.set(key, {
        termName: key,
        planNames: planName ? [planName] : [],
        subtotal: row.amount,
        termBalance: balance,
        rows: [row],
      });
    } else {
      if (planName && !existing.planNames.includes(planName)) {
        existing.planNames.push(planName);
      }
      existing.subtotal += row.amount;
      existing.termBalance += balance;
      existing.rows.push(row);
    }
  }
  return [...groups.values()];
}

function ReceiptDocument({
  payment,
  verificationUrl,
  isPrintClone = false,
}: {
  payment: Payment;
  verificationUrl: string;
  isPrintClone?: boolean;
}) {
  const [logoFailed, setLogoFailed] = useState(false);
  const status = statusMeta(payment.status);
  const StatusIcon = status.icon;
  const termGroups = useMemo(
    () => groupAllocationsByTerm(payment.allocations),
    [payment.allocations],
  );
  const remainingBalance =
    typeof payment.remainingOnAllocatedItems === "number"
      ? payment.remainingOnAllocatedItems
      : payment.allocations.reduce(
          (sum, row) => sum + (row.termBalance ?? 0),
          0,
        );
  const studentInitials = getInitials(payment.student.fullName);
  const schoolInitials = getInitials(payment.school.name);
  const showSchoolLogo = Boolean(payment.school.logoUrl && !logoFailed);
  const classLine = `${payment.student.class} · ${payment.student.section}`;
  const rollLine =
    payment.student.rollNo !== null && payment.student.rollNo !== undefined
      ? `Roll No. ${payment.student.rollNo}`
      : null;

  const affiliationMeta = [
    payment.school.affiliationNumber
      ? `Affiliation: ${payment.school.affiliationNumber}`
      : null,
    payment.school.udiseCode ? `UDISE+: ${payment.school.udiseCode}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const contactMeta = [
    payment.school.phone ? { icon: Phone, text: payment.school.phone } : null,
    payment.school.email ? { icon: Mail, text: payment.school.email } : null,
    payment.school.website
      ? { icon: Globe, text: payment.school.website.replace(/^https?:\/\//, "") }
      : null,
  ].filter(Boolean) as Array<{ icon: React.ElementType; text: string }>;

  const qrPayload = useMemo(() => {
    const summary = [
      `SchoolDB Receipt`,
      `School: ${payment.school.name}`,
      `Receipt: ${payment.receiptNo}`,
      `Date: ${formatDate(payment.paymentDate)}`,
      `Student: ${payment.student.fullName || payment.student.admissionNo} (${payment.student.admissionNo})`,
      `Amount: INR ${payment.amount.toFixed(2)}`,
      `Status: ${payment.status}`,
      verificationUrl ? `Verify: ${verificationUrl}` : "",
    ]
      .filter(Boolean)
      .join("\n");
    return summary;
  }, [payment, verificationUrl]);

  return (
    <article
      id={isPrintClone ? undefined : "fee-receipt"}
      className="theme-force-light relative mx-auto max-w-4xl overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-[0_14px_45px_-20px_rgba(11,18,32,0.22)] print:max-w-none print:rounded-none print:border-0 print:shadow-none"
    >
      {/* Top Sapphire Ink optical bar */}
      <div className="h-1.5 w-full bg-gradient-to-r from-[#0B1220] via-primary to-brand-accent" />

      {/* Subtle status watermark for VOID / REFUNDED */}
      {status.watermark ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center overflow-hidden"
        >
          <span className="-rotate-24 select-none rounded-2xl border-4 border-rose-500/20 px-10 py-3 text-6xl font-black tracking-[0.28em] text-rose-500/12 uppercase sm:text-7xl">
            {status.watermark}
          </span>
        </div>
      ) : null}

      {/* LETTERHEAD */}
      <header className="relative border-b border-slate-200 bg-[radial-gradient(color-mix(in_srgb,var(--primary)_8%,transparent)_1px,transparent_1px),linear-gradient(125deg,var(--secondary)_0%,#FFFFFF_64%,var(--accent)_100%)] [background-size:16px_16px,100%_100%] px-6 py-6 sm:px-8 sm:py-7">
        <div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
          {/* School Identity */}
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm sm:size-16">
              {showSchoolLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={payment.school.logoUrl!}
                  alt={`${payment.school.name} logo`}
                  className="size-full object-contain p-1"
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                <div className="flex size-full items-center justify-center bg-gradient-to-br from-primary to-[#0B1220] text-lg font-black text-white">
                  {schoolInitials || <Building2 className="size-6" />}
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-primary/20 bg-secondary/70 px-2.5 py-0.5 text-[9.5px] font-bold tracking-[0.16em] text-primary uppercase">
                  <ShieldCheck className="size-3" />
                  Official Fee Receipt
                </span>
                {affiliationMeta ? (
                  <span className="text-[10px] font-semibold text-slate-500">
                    {affiliationMeta}
                  </span>
                ) : null}
              </div>

              <h1 className="text-xl font-black tracking-tight text-[#0B1220] sm:text-2xl">
                {payment.school.name}
              </h1>

              {payment.school.motto ? (
                <p className="text-[11px] font-medium italic text-slate-500">
                  “{payment.school.motto}”
                </p>
              ) : null}

              {payment.school.address ? (
                <p className="flex items-start gap-1.5 pt-0.5 text-[11px] leading-4 text-slate-600">
                  <MapPin className="mt-0.5 size-3 shrink-0 text-slate-400" />
                  <span>{payment.school.address}</span>
                </p>
              ) : null}

              {contactMeta.length > 0 ? (
                <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 pt-0.5 text-[11px] font-medium text-slate-600">
                  {contactMeta.map(({ icon: Icon, text }) => (
                    <span key={text} className="inline-flex items-center gap-1">
                      <Icon className="size-3 text-slate-400" />
                      {text}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {/* Receipt Metadata Card */}
          <div className="shrink-0 rounded-2xl border border-slate-200/90 bg-white/95 p-4 shadow-sm md:min-w-[235px]">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${status.pill}`}
              >
                <StatusIcon className="size-3" />
                {status.label}
              </span>
            </div>

            <div className="mt-3">
              <p className="text-[9.5px] font-bold tracking-[0.16em] text-slate-400 uppercase">
                Receipt Number
              </p>
              <p className="mt-0.5 break-all font-mono text-sm font-black tracking-tight text-[#0B1220]">
                {payment.receiptNo}
              </p>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-200/80 pt-2.5">
              <div>
                <p className="text-[9px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                  Payment Date
                </p>
                <p className="mt-0.5 text-xs font-bold tabular-nums text-slate-900">
                  {formatDate(payment.paymentDate)}
                </p>
              </div>
              <div>
                <p className="text-[9px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                  Amount Paid
                </p>
                <p className="mt-0.5 text-xs font-black tabular-nums text-emerald-700">
                  {money(payment.amount)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* BODY */}
      <div className="relative z-20 space-y-6 p-6 sm:p-8">
        {/* Voided warning */}
        {payment.status.toUpperCase() === "VOID" ? (
          <div className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-rose-800">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-rose-600" />
            <div className="text-xs leading-5">
              <p className="font-bold">This payment receipt has been voided.</p>
              {payment.voidReason ? (
                <p className="mt-0.5">Reason: {payment.voidReason}</p>
              ) : null}
              {payment.voidedAt ? (
                <p className="mt-0.5 text-rose-700">
                  Voided on {formatDateTime(payment.voidedAt)}
                </p>
              ) : null}
            </div>
          </div>
        ) : null}

        {/* Student Details */}
        <section>
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary">
              <UserRound className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-black tracking-tight text-[#0B1220]">
                Student Details
              </h2>
              <p className="text-[11px] text-slate-500">
                Enrollment &amp; academic identity recorded on this receipt
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex size-13 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary text-base font-black text-primary-foreground shadow-sm">
              {studentInitials}
            </div>

            <div className="grid flex-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <InfoTile
                icon={UserRound}
                label="Student Name"
                value={payment.student.fullName || "—"}
              />
              <InfoTile
                icon={Hash}
                label="Admission No."
                value={payment.student.admissionNo}
                mono
              />
              <InfoTile
                icon={GraduationCap}
                label="Class & Section"
                value={classLine}
                subValue={rollLine}
              />
              <InfoTile
                icon={CalendarDays}
                label="Academic Year"
                value={payment.student.academicYear}
              />
            </div>
          </div>

          {payment.identitySource === "BEFORE_CORRECTION" ? (
            <p className="mt-2 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-1.5 text-[11px] text-amber-800">
              Legacy receipt identity preserved from the record immediately
              before correction; original issue-time identity was not stored.
            </p>
          ) : null}
        </section>

        {/* Fee Breakdown grouped by Term */}
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg bg-secondary text-primary">
                <FileText className="size-4" />
              </div>
              <div>
                <h2 className="text-sm font-black tracking-tight text-[#0B1220]">
                  Fee Breakdown by Term
                </h2>
                <p className="text-[11px] text-slate-500">
                  Allocated payment across academic terms and fee categories
                </p>
              </div>
            </div>

            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[10px] font-bold tracking-wider text-slate-600 uppercase tabular-nums">
              {termGroups.length} Term{termGroups.length !== 1 ? "s" : ""} ·{" "}
              {payment.allocations.length} Item
              {payment.allocations.length !== 1 ? "s" : ""}
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-[#0B1220] text-white">
                    <th className="px-4 py-3 text-left text-[10px] font-bold tracking-[0.14em] uppercase">
                      Term / Fee Category
                    </th>
                    <th className="px-4 py-3 text-left text-[10px] font-bold tracking-[0.14em] uppercase">
                      Fee Plan
                    </th>
                    <th className="px-4 py-3 text-right text-[10px] font-bold tracking-[0.14em] uppercase">
                      Current Balance
                    </th>
                    <th className="px-4 py-3 text-right text-[10px] font-bold tracking-[0.14em] uppercase">
                      Amount Paid
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {termGroups.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="px-4 py-6 text-center text-xs text-slate-500"
                      >
                        No individual term allocations were recorded for this
                        payment.
                      </td>
                    </tr>
                  ) : (
                    termGroups.map((group) => (
                      <TermAllocationRows
                        key={group.termName}
                        group={group}
                      />
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-emerald-50/80">
                    <td
                      colSpan={2}
                      className="px-4 py-3.5 text-left text-xs font-bold tracking-wider text-slate-600 uppercase"
                    >
                      Total Amount Received
                    </td>
                    <td className="px-4 py-3.5 text-right text-xs font-semibold tabular-nums text-slate-600">
                      {remainingBalance > 0.005
                        ? `${money(remainingBalance)} due`
                        : "Settled"}
                    </td>
                    <td className="px-4 py-3.5 text-right text-lg font-black tabular-nums text-emerald-700">
                      {money(payment.amount)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Amount in Words + Balance callout */}
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-primary/15 bg-secondary px-4 py-3 sm:col-span-2">
              <p className="text-[9.5px] font-bold tracking-[0.16em] text-primary uppercase">
                Amount in Words
              </p>
              <p className="mt-1 text-[13px] font-bold leading-5 text-[#0B1220]">
                {numberToWords(payment.amount)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/80 px-4 py-3">
              <p className="text-[9.5px] font-bold tracking-[0.16em] text-slate-500 uppercase">
                Term Balance Remaining
              </p>
              <p
                className={`mt-1 text-base font-black tabular-nums ${
                  remainingBalance > 0.005
                    ? "text-amber-700"
                    : "text-emerald-700"
                }`}
              >
                {remainingBalance > 0.005 ? money(remainingBalance) : "₹0 (Paid)"}
              </p>
              <p className="text-[10px] text-slate-500">
                Across allocated items
              </p>
            </div>
          </div>
        </section>

        {/* Transaction Details */}
        <section>
          <div className="mb-3 flex items-center gap-2.5">
            <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <CreditCard className="size-4" />
            </div>
            <div>
              <h2 className="text-sm font-black tracking-tight text-[#0B1220]">
                Transaction Details
              </h2>
              <p className="text-[11px] text-slate-500">
                Payment channel, reference, and recording timestamp
              </p>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <InfoTile
              icon={CreditCard}
              label="Payment Mode"
              value={formatPaymentMode(payment.paymentMode)}
            />
            <InfoTile
              icon={Hash}
              label="Reference / UTR No."
              value={payment.referenceNo || "—"}
              mono
            />
            <InfoTile
              icon={BadgeCheck}
              label="Payment Status"
              value={status.label}
            />
            <InfoTile
              icon={Clock3}
              label="Recorded On (IST)"
              value={formatDateTime(payment.recordedAt ?? payment.paymentDate)}
            />
          </div>

          {payment.remarks ? (
            <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50/75 px-4 py-3">
              <p className="text-[9.5px] font-bold tracking-[0.14em] text-slate-500 uppercase">
                Remarks
              </p>
              <p className="mt-1 text-xs font-medium leading-5 text-slate-700">
                {payment.remarks}
              </p>
            </div>
          ) : null}
        </section>

        {/* FOOTER + QR VERIFICATION + SIGNATURE */}
        <footer className="mt-6 border-t border-slate-200 pt-5">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-start gap-3.5">
              <div className="shrink-0 rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
                <QRCode
                  value={qrPayload}
                  size={68}
                  level="M"
                  fgColor="#0B1220"
                  bgColor="#FFFFFF"
                />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1220]">
                  <BadgeCheck className="size-4 text-emerald-600" />
                  {payment.status.toUpperCase() === "SUCCESS"
                    ? "Thank you for your payment."
                    : `Receipt status: ${status.label}`}
                </div>
                <p className="max-w-xs text-[10.5px] leading-4 text-slate-500">
                  Scan this verification code to inspect receipt details. This
                  is a computer-generated receipt issued by{" "}
                  <span className="font-semibold text-slate-700">
                    {payment.school.name}
                  </span>{" "}
                  via SchoolDB.
                </p>
                <p className="font-mono text-[9.5px] text-slate-400">
                  Ref ID: {payment.id}
                </p>
              </div>
            </div>

            <div className="min-w-[190px] text-center">
              <div className="mx-auto h-10 w-44 border-b border-dashed border-slate-400" />
              <p className="mt-2 text-[10.5px] font-bold tracking-[0.12em] text-[#0B1220] uppercase">
                {payment.school.signatoryName || "Authorized Signatory"}
              </p>
              <p className="text-[10px] font-medium text-slate-500">
                {payment.school.signatoryTitle || "Accounts Office"}
              </p>
            </div>
          </div>
        </footer>
      </div>
    </article>
  );
}

function TermAllocationRows({ group }: { group: TermGroup }) {
  const showHeader = group.rows.length > 1;
  return (
    <>
      {showHeader ? (
        <tr className="bg-slate-50/90">
          <td
            colSpan={2}
            className="px-4 py-2 text-[11px] font-black tracking-wide text-primary uppercase"
          >
            {group.termName}
            <span className="ml-2 font-semibold normal-case text-slate-500">
              ({group.rows.length} fee categories)
            </span>
          </td>
          <td className="px-4 py-2 text-right text-[11px] font-semibold tabular-nums text-slate-500">
            {group.termBalance > 0.005
              ? `${money(group.termBalance)} left`
              : "Settled"}
          </td>
          <td className="px-4 py-2 text-right text-xs font-black tabular-nums text-slate-800">
            {money(group.subtotal)}
          </td>
        </tr>
      ) : null}

      {group.rows.map((allocation) => {
        const balance = allocation.termBalance ?? 0;
        return (
          <tr
            key={allocation.installmentId}
            className={showHeader ? "bg-white" : "bg-white hover:bg-slate-50/60"}
          >
            <td className={`px-4 py-3 ${showHeader ? "pl-7" : ""}`}>
              <div className="flex flex-wrap items-center gap-2">
                {!showHeader ? (
                  <span className="inline-flex rounded-md border border-primary/20 bg-secondary/60 px-2 py-0.5 text-[10px] font-bold text-primary">
                    {allocation.installmentName}
                  </span>
                ) : null}
                <span className="font-semibold text-slate-800">
                  {allocation.feeCategory}
                </span>
              </div>
              {allocation.dueDate ? (
                <p className="mt-0.5 text-[10.5px] text-slate-400">
                  Due {formatDate(allocation.dueDate)}
                </p>
              ) : null}
            </td>
            <td className="px-4 py-3 text-xs text-slate-600">
              {allocation.feePlanName || "—"}
            </td>
            <td className="px-4 py-3 text-right text-xs tabular-nums">
              {balance > 0.005 ? (
                <span className="font-semibold text-amber-700">
                  {money(balance)}
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  Settled
                </span>
              )}
            </td>
            <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0B1220]">
              {money(allocation.amount)}
            </td>
          </tr>
        );
      })}
    </>
  );
}

export function FeeReceipt({ schoolSlug, paymentId }: Props) {
  const isClient = useIsClient();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedReceipt, setCopiedReceipt] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const verificationUrl =
    isClient && typeof window !== "undefined" ? window.location.href : "";

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        const response = await fetch(`/api/v1/fee-payments/${paymentId}`, {
          cache: "no-store",
        });
        const result = await response.json();
        if (cancelled) return;
        if (!result.success) {
          throw new Error(result.message || "Failed to load receipt.");
        }
        setPayment(result.data);
      } catch (error) {
        if (!cancelled) {
          console.error(error);
          setPayment(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [paymentId]);

  async function copyReceiptNumber() {
    if (!payment) return;
    try {
      await navigator.clipboard.writeText(payment.receiptNo);
      setCopiedReceipt(true);
      toast.success("Receipt number copied.");
      window.setTimeout(() => setCopiedReceipt(false), 1800);
    } catch {
      toast.error("Could not copy receipt number.");
    }
  }

  async function copyReceiptLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      toast.success("Receipt link copied.");
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      toast.error("Could not copy receipt link.");
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 py-6">
        <div className="h-16 animate-pulse rounded-2xl border border-border bg-card" />
        <div className="h-[680px] animate-pulse rounded-2xl border border-border bg-card" />
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="flex min-h-[420px] items-center justify-center p-6">
        <div className="max-w-sm rounded-2xl border border-border bg-card p-10 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-rose-500/10">
            <Receipt className="size-7 text-rose-500" />
          </div>
          <h2 className="mt-5 text-lg font-bold text-foreground">
            Receipt Not Found
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            We couldn&apos;t retrieve this payment receipt. It may have been
            removed or belongs to another school.
          </p>
          {schoolSlug ? (
            <Button asChild variant="outline" className="mt-6 rounded-xl">
              <Link href={`/${schoolSlug}/fees/payments`}>
                <ArrowLeft className="size-4" />
                Back to Payment History
              </Link>
            </Button>
          ) : null}
        </div>
      </div>
    );
  }

  const effectiveSlug = schoolSlug || payment.school.slug;

  return (
    <>
      {/* TOP ACTION BAR (hidden on print) */}
      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-border/80 bg-card p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex min-w-0 items-center gap-3">
          {effectiveSlug ? (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 shrink-0 rounded-xl px-3"
            >
              <Link href={`/${effectiveSlug}/fees/payments`}>
                <ArrowLeft className="size-4" />
                <span className="hidden sm:inline">Payments</span>
              </Link>
            </Button>
          ) : null}
          <div className="min-w-0">
            <p className="text-[10px] font-bold tracking-[0.16em] text-primary uppercase">
              SchoolDB Finance
            </p>
            <p className="truncate text-sm font-bold text-foreground">
              Receipt {payment.receiptNo}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {effectiveSlug ? (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="h-9 rounded-xl px-3 text-xs font-semibold"
            >
              <Link
                href={`/${effectiveSlug}/students/${encodeURIComponent(payment.student.id)}?tab=fees`}
              >
                <UserRound className="size-3.5" />
                Student Fees
              </Link>
            </Button>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyReceiptNumber()}
            className="h-9 rounded-xl px-3 text-xs font-semibold"
          >
            {copiedReceipt ? (
              <Check className="size-3.5 text-emerald-600" />
            ) : (
              <Copy className="size-3.5" />
            )}
            Copy No.
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyReceiptLink()}
            className="h-9 rounded-xl px-3 text-xs font-semibold"
          >
            {copiedLink ? (
              <Check className="size-3.5 text-emerald-600" />
            ) : (
              <Link2 className="size-3.5" />
            )}
            Copy Link
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={() => window.print()}
            className="h-9 rounded-xl bg-gradient-to-b from-primary to-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm hover:from-primary/90 hover:to-primary/90"
          >
            <Printer className="size-4" />
            Print / Save PDF
          </Button>
        </div>
      </div>

      {/* ON-SCREEN RECEIPT */}
      <div className="pb-10 print:hidden">
        <ReceiptDocument
          payment={payment}
          verificationUrl={verificationUrl}
        />
      </div>

      {/* PORTALED PRINT-ONLY RECEIPT (never clipped by AppShell / print:hidden / sidebar height) */}
      {isClient
        ? createPortal(
            <div className="fee-receipt-print theme-force-light hidden print:block">
              <ReceiptDocument
                payment={payment}
                verificationUrl={verificationUrl}
                isPrintClone
              />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
