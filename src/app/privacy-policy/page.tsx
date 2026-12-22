import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, LockKeyhole, ShieldCheck } from "lucide-react";

import {
  ContentCard,
  PublicPage,
} from "@/components/public-site/PublicSiteShell";
import { policyEffectiveDate, publicBusiness } from "@/lib/public-business";

export const metadata: Metadata = {
  title: "Privacy Policy | SchoolDB",
  description:
    "How SchoolDB collects, uses, shares and protects personal information.",
};

const policySections = [
  { id: "information-we-handle", number: "01", title: "Information we handle" },
  { id: "how-information-is-used", number: "02", title: "How information is used" },
  { id: "business-enquiries-and-demos", number: "03", title: "Business enquiries and demos" },
  { id: "payments-and-service-providers", number: "04", title: "Payments and service providers" },
  { id: "retention-and-security", number: "05", title: "Retention and security" },
  { id: "your-choices-and-contact", number: "06", title: "Your choices and contact" },
] as const;

export default function PrivacyPolicyPage() {
  return (
    <PublicPage
      eyebrow={`Effective ${policyEffectiveDate}`}
      title="Privacy policy"
      intro="This policy explains how SchoolDB Education Technologies handles information when schools, staff, students and guardians use SchoolDB."
      aside={
        <div className="rounded-2xl border border-indigo-100 bg-white/95 p-5 shadow-[0_16px_45px_rgba(79,70,229,0.08)] sm:p-6">
          <div className="flex items-center gap-2.5">
            <span className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
              <ShieldCheck className="size-4" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
                Privacy at a glance
              </p>
              <p className="text-sm font-bold text-slate-900">
                Built around school data boundaries
              </p>
            </div>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs font-medium text-slate-600">
            {[
              "We never sell personal or student information",
              "No card numbers, UPI PINs or banking passwords stored",
              "Each school controls its own institutional records",
            ].map((point) => (
              <li key={point} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            <Link
              href="/security"
              className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700"
            >
              View Data Security &amp; Trust <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[270px_1fr] lg:items-start">
        <aside className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_8px_30px_rgba(15,23,42,0.04)] lg:sticky lg:top-24">
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600">
            <FileText className="size-3.5" /> On this page
          </div>
          <nav aria-label="Privacy policy sections" className="mt-4 space-y-1">
            {policySections.map((sec) => (
              <a
                key={sec.id}
                href={`#${sec.id}`}
                className="group flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-indigo-50/70 hover:text-indigo-700"
              >
                <span className="text-[10px] font-black text-indigo-500/80 group-hover:text-indigo-600">
                  {sec.number}
                </span>
                <span className="truncate">{sec.title}</span>
              </a>
            ))}
          </nav>
          <div className="mt-5 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 text-[11px] leading-5 text-slate-500">
            <p className="font-bold text-slate-700">Related policies</p>
            <div className="mt-2 flex flex-col gap-1.5 font-semibold text-indigo-600">
              <Link href="/terms" className="hover:underline">Terms of service</Link>
              <Link href="/refund-policy" className="hover:underline">Refund policy</Link>
              <Link href="/account-deletion" className="hover:underline">Account deletion</Link>
            </div>
          </div>
        </aside>

        <div className="space-y-5">
          <ContentCard id="information-we-handle" number="01" title="Information we handle">
            <p>
              Depending on the services a school enables, we may process identity
              and contact details; student, guardian and staff records; admission
              and academic information; attendance, fee and receipt records;
              uploaded documents; support communications; and technical information
              such as device, browser, IP address and activity logs.
            </p>
            <p>
              Schools decide what institutional data is entered into SchoolDB and
              are responsible for having an appropriate basis to collect and use it.
            </p>
          </ContentCard>

          <ContentCard id="how-information-is-used" number="02" title="How information is used">
            <p>
              We use information to provide and secure the platform, authenticate
              users, support school operations, process and reconcile payments,
              issue receipts, respond to support requests, prevent fraud, maintain
              audit records, improve reliability and comply with applicable law.
            </p>
            <p className="font-semibold text-slate-800">
              We do not sell personal information.
            </p>
          </ContentCard>

          <ContentCard id="business-enquiries-and-demos" number="03" title="Business enquiries and demos">
            <p>
              When a school representative submits the website callback form,
              SchoolDB stores the school name, business contact name, email, phone,
              approximate student count, selected products and consent timestamp. We
              use these details to respond to the requested demonstration, quotation
              or onboarding. Do not submit student records or credentials through
              this form.
            </p>
            <p>
              Public product previews use fictional data. The direct WhatsApp and
              email links open your chosen communication service; their own privacy
              terms apply. You may withdraw enquiry consent or request correction or
              deletion of business contact details by contacting the email below,
              subject to applicable retention obligations.
            </p>
          </ContentCard>

          <ContentCard id="payments-and-service-providers" number="04" title="Payments and service providers">
            <p>
              Online payments are processed by Cashfree Payments and relevant banks
              or payment networks. SchoolDB receives transaction identifiers and
              payment status needed for reconciliation, but does not store complete
              card details, UPI PINs or banking passwords.
            </p>
            <p>
              We may use carefully selected hosting, database, communications,
              file-storage, analytics and support providers where needed to operate
              SchoolDB. Information may also be disclosed when required by law, to
              protect users and the service, or as part of a lawful business
              transfer.
            </p>
          </ContentCard>

          <ContentCard id="retention-and-security" number="05" title="Retention and security">
            <p>
              We retain information for as long as necessary to provide the service,
              meet a school&apos;s documented requirements, resolve disputes,
              maintain financial and audit records, and comply with legal
              obligations. Retention periods vary by record type and agreement.
            </p>
            <p>
              We use administrative and technical safeguards designed to protect
              information. No internet service can guarantee absolute security, so
              users should protect account credentials and promptly report suspected
              misuse.
            </p>
          </ContentCard>

          <ContentCard id="your-choices-and-contact" number="06" title="Your choices and contact">
            <p>
              Requests to access, correct or delete school-managed records should
              normally be made to the relevant school first. You may also contact us
              about privacy, consent withdrawal or a security concern at{" "}
              <a
                href={`mailto:${publicBusiness.email}`}
                className="font-semibold text-indigo-600 hover:text-indigo-700"
              >
                {publicBusiness.email}
              </a>
              . We may verify identity and coordinate with the school before acting.
            </p>
            <p>
              We may update this policy when our services or legal obligations
              change. The effective date above identifies the current version.
            </p>
          </ContentCard>

          <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-card p-6 shadow-[0_12px_30px_-14px_rgba(35,69,200,0.14)] sm:p-8">
            <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-primary" />
            <div className="pl-2">
              <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <LockKeyhole className="size-5" />
              </div>
              <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-foreground">
                Questions about privacy or school data?
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
                Reach out directly for privacy requests, consent withdrawal, or
                institutional data handling questions.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <a
                  href={`mailto:${publicBusiness.email}?subject=SchoolDB%20privacy%20enquiry`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm transition hover:opacity-90"
                >
                  Email privacy team <ArrowRight className="size-4" />
                </a>
                <Link
                  href="/security"
                  className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border bg-card px-5 py-3 text-sm font-bold text-foreground transition hover:border-primary/40 hover:bg-secondary/60"
                >
                  Review Data Security &amp; Trust
                </Link>
              </div>
            </div>
          </section>
        </div>
      </div>
    </PublicPage>
  );
}
