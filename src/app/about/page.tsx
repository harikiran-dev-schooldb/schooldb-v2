import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Building2, Layers3, ShieldCheck } from "lucide-react";

import {
  ContentCard,
  PublicPage,
} from "@/components/public-site/PublicSiteShell";
import { publicBusiness } from "@/lib/public-business";

export const metadata: Metadata = {
  title: "About SchoolDB",
  description: "Learn about SchoolDB and SchoolDB Education Technologies.",
};

const pillars = [
  [
    Layers3,
    "Connected school operations",
    "Admissions, student records, attendance, examinations, fees, homework, library, transport and support share one academic structure.",
  ],
  [
    ShieldCheck,
    "Role-aware workspaces",
    "Leadership, staff, teachers, parents and students use web and a unified Android app tailored to their school and role.",
  ],
  [
    Building2,
    "Clear commercial scope",
    "Schools select the modules they need and receive a written INR quotation covering services, taxes and payment schedule before onboarding.",
  ],
] as const;

export default function AboutPage() {
  return (
    <PublicPage
      eyebrow="About us"
      title="School operations, made clearer."
      intro="SchoolDB is a school administration and operations platform built by SchoolDB Education Technologies for schools in India."
    >
      <div className="grid gap-5 md:grid-cols-3">
        {pillars.map(([Icon, title, text]) => (
          <article
            key={title}
            className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)]"
          >
            <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <Icon className="size-5" />
            </div>
            <h2 className="mt-5 text-base font-bold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{text}</p>
          </article>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <ContentCard title="What SchoolDB does">
          <p>
            SchoolDB brings admissions, student records, academics, attendance,
            examinations, fees, expenses, communication, library and transport
            workflows into one connected workspace.
          </p>
          <p>
            We provide the technology platform. Each school remains responsible
            for its academic decisions, fee policies, student records and
            day-to-day administration.
          </p>
        </ContentCard>

        <ContentCard title="Our business">
          <p>
            <strong className="text-slate-800">Legal name:</strong>{" "}
            {publicBusiness.legalName}
          </p>
          <p>
            <strong className="text-slate-800">Enterprise type:</strong>{" "}
            Proprietary micro enterprise providing computer programming and
            related services.
          </p>
          <p>
            <strong className="text-slate-800">Udyam registration:</strong>{" "}
            {publicBusiness.udyamNumber}
          </p>
          <address className="not-italic">
            <strong className="text-slate-800">Registered address:</strong>
            <br />
            {publicBusiness.addressLines.map((line) => (
              <span key={line}>
                {line}
                <br />
              </span>
            ))}
          </address>
        </ContentCard>

        <ContentCard title="Subscriptions and pricing">
          <p>
            SchoolDB is offered as a subscription service. Pricing is provided as
            a written quotation in Indian rupees (INR) based on the school&apos;s
            student count, selected modules, onboarding needs and subscription
            term.
          </p>
          <p>
            The exact amount, included services, taxes and payment schedule are
            shown to the school and accepted before any subscription payment is
            collected.{" "}
            <Link
              href="/contact"
              className="font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Contact us for a quotation.
            </Link>
          </p>
        </ContentCard>
      </div>

      <section className="rounded-2xl bg-slate-950 p-6 text-white shadow-[0_18px_45px_rgba(15,23,42,0.15)] sm:p-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-300">
              See SchoolDB in action
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
              Explore how SchoolDB fits your school&apos;s workflow.
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
              Try the interactive sandbox right away or schedule a personalised
              walkthrough tailored to your academic structure and modules.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link
              href="/#demo"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-indigo-400"
            >
              Request a demo <ArrowRight className="size-4" />
            </Link>
            <Link
              href="/marketing/demo"
              className="inline-flex items-center justify-center rounded-xl border border-white/15 bg-white/10 px-5 py-3 text-sm font-bold text-white transition hover:bg-white/15"
            >
              Try interactive demo
            </Link>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
