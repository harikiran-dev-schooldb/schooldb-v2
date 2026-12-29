import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, HelpCircle, MessageSquareText } from "lucide-react";

import {
  InteractiveFaqExplorer,
  type FaqGroupItem,
} from "@/components/public-site/InteractiveFaqExplorer";
import { PublicPage } from "@/components/public-site/PublicSiteShell";
import { publicBusiness } from "@/lib/public-business";

export const metadata: Metadata = {
  title: "Frequently Asked Questions | SchoolDB",
  description:
    "Answers about SchoolDB features, onboarding, mobile access, pricing, support, privacy and data security.",
};

const faqGroups: readonly FaqGroupItem[] = [
  {
    id: "platform",
    shortLabel: "Platform",
    title: "Platform and everyday use",
    intro: "How SchoolDB fits the people and workflows across a school.",
    questions: [
      [
        "What does SchoolDB manage?",
        "SchoolDB connects admissions, student records, academic structure, attendance, examinations, fees, homework, communication, reports, library, transport and related operational workflows. A school can agree to a rollout scope that reflects the modules it needs.",
      ],
      [
        "Do administrators, teachers, parents and students use the same workspace?",
        "No. Each person signs in to a role-aware experience. Administrators work with school operations, teachers see assigned academic work, and families and students receive focused self-service access to relevant records.",
      ],
      [
        "Is SchoolDB available on mobile?",
        "Yes. Alongside the web workspace, SchoolDB offers one unified Android app (ERP + Support) that adapts to each signed-in role—students, families, teachers, administrators and support teams.",
      ],
      [
        "Can our school start with only selected modules?",
        "Yes. The selected modules, onboarding work and commercial scope are documented in the school’s written quotation before launch.",
      ],
    ],
  },
  {
    id: "onboarding",
    shortLabel: "Onboarding",
    title: "Onboarding and school data",
    intro: "What happens between a demonstration and go-live.",
    questions: [
      [
        "How does onboarding begin?",
        "We first understand the school’s academic structure, roles, current records and priority workflows. We then agree the configuration, data preparation and rollout scope.",
      ],
      [
        "Can existing records be imported?",
        "SchoolDB includes guided bulk operations for common school data. The exact import plan depends on the format, completeness and quality of the records supplied by the school.",
      ],
      [
        "How long does implementation take?",
        "Timing depends on the selected modules, data readiness, integrations and number of users to onboard. A practical implementation plan is agreed after discovery rather than promising a generic timeline.",
      ],
      [
        "Does our school retain responsibility for its records?",
        "Yes. The school controls the institutional records it enters and remains responsible for their accuracy, lawful use, academic decisions, fee policies and user access approvals.",
      ],
    ],
  },
  {
    id: "security",
    shortLabel: "Security",
    title: "Security and privacy",
    intro: "How access boundaries and sensitive information are handled.",
    questions: [
      [
        "How is access controlled?",
        "SchoolDB combines authenticated accounts with active school membership, role checks, permission checks and school-specific data filters. Users see only the areas and records permitted for their role and school context.",
      ],
      [
        "Are uploaded documents public?",
        "Sensitive documents are stored using private storage controls and are delivered through authenticated application routes that check school and user access before returning a file.",
      ],
      [
        "Does SchoolDB sell personal information?",
        "No. SchoolDB does not sell personal information. Data is used to provide, secure and support the service as described in the privacy policy.",
      ],
      [
        "Where can we review the security approach?",
        "Our Data Security & Trust page explains the implemented access model, private-file handling, audit records, platform safeguards and the responsibilities shared with each school.",
      ],
    ],
  },
  {
    id: "pricing",
    shortLabel: "Pricing & Support",
    title: "Pricing, payments and support",
    intro: "Commercial scope and what schools can expect after launch.",
    questions: [
      [
        "How is SchoolDB priced?",
        "Pricing is supplied in a written INR quotation based on factors such as student count, selected modules, onboarding needs and subscription term. Included services, taxes and payment schedule are shown before payment.",
      ],
      [
        "Does SchoolDB store card details or UPI PINs?",
        "No. Online payments are handled by the payment provider and participating banks or networks. SchoolDB keeps the transaction references and status needed for reconciliation, not complete card details, UPI PINs or banking passwords.",
      ],
      [
        "What support is available?",
        "The agreed onboarding and subscription scope defines the support path. Schools can contact SchoolDB for product, account, payment and privacy enquiries using the published email and phone details.",
      ],
      [
        "How can we see the platform before subscribing?",
        "Request a personalised demonstration. We will focus the walkthrough on your school’s roles, processes and priority modules, then discuss a suitable rollout scope.",
      ],
    ],
  },
];

export default function FrequentlyAskedQuestionsPage() {
  return (
    <PublicPage
      eyebrow="SchoolDB help centre"
      title="Frequently asked questions"
      intro="Clear answers for school leaders, administrators, teachers and families evaluating or using SchoolDB."
      aside={
        <div className="rounded-2xl border border-[#2345C8]/15 bg-white/95 p-5 shadow-[0_16px_45px_rgba(35,69,200,0.08)] sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#EEF2FF] text-[#2345C8] ring-1 ring-[#2345C8]/15">
              <HelpCircle className="size-4" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8]">
                16 verified answers · 4 topics
              </p>
              <p className="text-sm font-bold text-slate-900">
                Need an answer for your school?
              </p>
            </div>
          </div>
          <ul className="mt-4 space-y-2 text-xs font-medium text-slate-600">
            {[
              "Filter by topic or search any keyword below",
              "Direct walkthroughs tailored to your school structure",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <Link
              href="/#pricing"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2345C8] px-3.5 py-2 text-xs font-bold text-white transition hover:bg-[#1B37A6]"
            >
              Configure school scope <ArrowRight className="size-3.5" />
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-[#2345C8]/35 hover:text-[#2345C8]"
            >
              Contact team
            </Link>
          </div>
        </div>
      }
    >
      <InteractiveFaqExplorer groups={faqGroups} email={publicBusiness.email} />

      <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-card p-6 shadow-[0_12px_30px_-14px_rgba(35,69,200,0.14)] sm:p-8">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-primary" />
        <div className="pl-2">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
            <MessageSquareText className="size-5" />
          </div>
          <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-foreground">
            Have a question specific to your school?
          </h2>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Tell us about your academic structure, current system and priorities.
            We will answer directly and shape the demonstration around your needs.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <a
              href={`mailto:${publicBusiness.email}?subject=SchoolDB%20question`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm transition hover:opacity-90"
            >
              Ask SchoolDB <ArrowRight className="size-4" />
            </a>
            <Link
              href="/security"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-5 py-3 text-sm font-bold text-foreground transition hover:border-primary/40 hover:bg-secondary/60"
            >
              Review data security
            </Link>
          </div>
        </div>
      </section>
    </PublicPage>
  );
}
