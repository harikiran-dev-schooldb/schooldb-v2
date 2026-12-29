import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ClipboardCheck,
  FileLock2,
  Fingerprint,
  KeyRound,
  LockKeyhole,
  ServerCog,
  ShieldCheck,
  Siren,
  UsersRound,
} from "lucide-react";

import {
  ContentCard,
  PublicPage,
} from "@/components/public-site/PublicSiteShell";
import { publicBusiness } from "@/lib/public-business";

export const metadata: Metadata = {
  title: "Data Security & Trust | SchoolDB",
  description:
    "Learn how SchoolDB approaches authentication, school data boundaries, role-based access, private files, audit records and shared security responsibilities.",
};

const controls = [
  [
    Fingerprint,
    "Authenticated access",
    "Protected workspaces and APIs require an authenticated user session before school data is evaluated.",
  ],
  [
    UsersRound,
    "School membership boundaries",
    "An active membership connects each user to a specific school before operational records are returned.",
  ],
  [
    KeyRound,
    "Role and permission checks",
    "Administrative, teaching, finance, reception and self-service roles receive different capabilities.",
  ],
  [
    FileLock2,
    "Private file delivery",
    "Sensitive uploads use private storage controls and authenticated download routes rather than public file links.",
  ],
  [
    ClipboardCheck,
    "Operational audit records",
    "Important actions can record the actor, school, role, module, action and affected record for review.",
  ],
  [
    ServerCog,
    "Application safeguards",
    "Input validation, file type and size checks, security headers and server-side data scoping reduce common risks.",
  ],
] as const;

const roleBoundaries = [
  ["Super Admin", "Creates school workspaces and controls administrator-level access across authorised schools."],
  ["School Admin / Principal", "Runs one school workspace and manages its academic, operational and delegated staff access."],
  ["Teacher", "Works with assigned teaching areas and only the additional modules explicitly enabled by the school."],
  ["Accountant", "Uses approved finance and operational modules without receiving general administrator authority."],
  ["Receptionist", "Uses approved admissions and front-office workflows without finance or academic administration by default."],
  ["Parent / Student", "Uses a personal self-service space limited to linked student information and permitted actions."],
] as const;

export default function SecurityPage() {
  return (
    <PublicPage
      eyebrow="Data security & trust"
      title="Clear boundaries around school data."
      intro="SchoolDB uses layered application controls to authenticate users, resolve their school and role, restrict records, protect uploaded files and preserve operational accountability."
      aside={
        <div className="rounded-2xl border border-[#2345C8]/15 bg-white/95 p-5 shadow-[0_16px_45px_rgba(35,69,200,0.08)] sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#2345C8] text-white shadow-sm">
              <ShieldCheck className="size-4" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8]">
                Request verification pipeline
              </p>
              <p className="text-sm font-bold text-slate-900">
                4 checks on every protected request
              </p>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[
              ["01", "Authenticated session"],
              ["02", "Active school scope"],
              ["03", "Role & permission"],
              ["04", "Private file & audit"],
            ].map(([num, label]) => (
              <div
                key={num}
                className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <span className="shrink-0 text-[10px] font-black text-[#2345C8]">{num}</span>
                <span className="min-w-0 leading-5">{label}</span>
              </div>
            ))}
          </div>
        </div>
      }
    >
      <section className="overflow-hidden rounded-2xl border border-primary/15 bg-card p-6 shadow-[0_12px_38px_rgba(35,69,200,0.06)] sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-[#2345C8] text-white shadow-[0_10px_24px_rgba(35,69,200,0.22)]">
            <ShieldCheck className="size-6" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8]">
              Security approach
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">
              Access is checked in context, not assumed.
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600">
              Signing in is only the first step. SchoolDB also evaluates the
              user&apos;s active school membership, role, permissions and the
              requested record before allowing protected operations.
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {controls.map(([Icon, title, text]) => (
          <article
            key={title}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)]"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#2345C8] ring-1 ring-[#2345C8]/15">
              <Icon className="size-5" />
            </span>
            <h2 className="mt-5 text-base font-bold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
          </article>
        ))}
      </div>

      <ContentCard title="How a protected request is evaluated">
        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["01", "Authenticate", "Confirm that a valid user session is present."],
            ["02", "Resolve school", "Require an active membership for the requested school."],
            ["03", "Check authority", "Apply role, permission and resource-specific rules."],
            ["04", "Scope the data", "Query and return records within that school context."],
          ].map(([number, title, text]) => (
            <li
              key={number}
              className="flex gap-3 rounded-xl border border-slate-200/70 bg-slate-50/60 p-4"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#2345C8] text-[10px] font-black text-white">
                {number}
              </span>
              <span>
                <strong className="block text-slate-900">{title}</strong>
                <span className="mt-1 block text-xs leading-5 text-slate-500">
                  {text}
                </span>
              </span>
            </li>
          ))}
        </ol>
      </ContentCard>

      <div className="grid gap-5 md:grid-cols-2">
        <ContentCard title="How SchoolDB handles data">
          <ul className="list-disc space-y-2 pl-5">
            <li>Schools determine which institutional records are entered.</li>
            <li>Personal information is not sold.</li>
            <li>
              Service providers are used where needed for hosting,
              authentication, storage, communications and payments.
            </li>
            <li>
              Payment reconciliation uses transaction references and status;
              SchoolDB does not store UPI PINs or banking passwords.
            </li>
          </ul>
          <Link
            href="/privacy-policy"
            className="inline-flex items-center gap-1 font-semibold text-[#2345C8] hover:text-[#2345C8]"
          >
            Read the privacy policy <ArrowRight className="size-3.5" />
          </Link>
        </ContentCard>

        <ContentCard title="Shared responsibility">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Schools should approve access only for authorised users and
              promptly remove access that is no longer required.
            </li>
            <li>
              Users should protect sign-in methods, devices and verification
              codes and report suspected misuse promptly.
            </li>
            <li>
              Schools remain responsible for lawful collection, accuracy,
              retention requirements and day-to-day use of their records.
            </li>
          </ul>
        </ContentCard>
      </div>

      <ContentCard title="Role boundaries inside each school">
        <p>
          A successful sign-in does not grant access to every module. SchoolDB
          resolves the selected school, active membership, assigned role and
          any individual permissions before protected data is returned.
        </p>
        <div className="grid gap-4 pt-2 sm:grid-cols-2 lg:grid-cols-3">
          {roleBoundaries.map(([role, boundary]) => (
            <div
              key={role}
              className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4"
            >
              <h3 className="text-sm font-bold text-slate-900">{role}</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">{boundary}</p>
            </div>
          ))}
        </div>
      </ContentCard>

      <section className="overflow-hidden rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50 via-white to-orange-50/70 p-6 shadow-[0_10px_34px_rgba(120,53,15,0.06)] sm:p-8">
        <div className="flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 ring-1 ring-amber-200">
            <Siren className="size-5" />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-amber-700">
              Incident readiness
            </p>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950">
              Security concerns need a clear response path.
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Reports are assessed for scope and impact, affected access can be
              contained, relevant evidence can be preserved, and the school can
              be contacted using the agreed support and incident channels. Any
              contractual or legal notification is handled according to the
              facts and applicable requirements.
            </p>
          </div>
        </div>
        <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {["Assess and contain", "Preserve evidence", "Inform affected schools", "Recover and prevent recurrence"].map((step, index) => (
            <li key={step} className="rounded-xl border border-amber-200/70 bg-white/80 p-4 text-xs font-semibold text-slate-700">
              <span className="mr-2 text-amber-700">0{index + 1}</span>{step}
            </li>
          ))}
        </ol>
      </section>

      <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-card p-6 shadow-[0_12px_30px_-14px_rgba(35,69,200,0.14)] sm:p-8">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-primary" />
        <div className="pl-2">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <LockKeyhole className="size-5" />
          </div>
          <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-foreground">
            Report a privacy or security concern
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Contact us with the school name, a clear description and a safe way
            to reach you. Do not email passwords, OTPs, UPI PINs or unnecessary
            student records.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <a
              href={`mailto:${publicBusiness.email}?subject=SchoolDB%20security%20concern`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm transition hover:opacity-90"
            >
              Email security concern <ArrowRight className="size-4" />
            </a>
            <Link
              href="/faq"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-5 py-3 text-sm font-bold text-foreground transition hover:border-primary/40 hover:bg-secondary/60"
            >
              Read common questions
            </Link>
          </div>
        </div>
      </section>

      <p className="px-2 text-xs leading-5 text-slate-500">
        No internet service can guarantee absolute security. This page describes
        SchoolDB&apos;s application approach and does not claim a third-party
        certification, independent audit result, regulatory approval or an
        unconditional guarantee unless SchoolDB provides that evidence separately
        in writing.
      </p>
    </PublicPage>
  );
}
