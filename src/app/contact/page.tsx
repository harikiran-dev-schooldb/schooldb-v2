import type { Metadata } from "next";
import { Building2, Mail, Phone } from "lucide-react";

import {
  ContentCard,
  PublicPage,
} from "@/components/public-site/PublicSiteShell";
import { DemoEnquiry } from "@/app/marketing/MarketingActions";
import { publicBusiness } from "@/lib/public-business";

export const metadata: Metadata = {
  title: "Contact SchoolDB",
  description:
    "Contact SchoolDB Education Technologies for support, payments or product enquiries.",
};

export default function ContactPage() {
  return (
    <PublicPage
      eyebrow="Contact"
      title="How can we help?"
      intro="Contact us for product demonstrations, subscription quotations, account support, payment questions or privacy requests."
    >
      <div className="grid gap-5 md:grid-cols-3">
        <article className="rounded-2xl border border-border/80 bg-card p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:shadow-none">
          <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:ring-indigo-800/50">
            <Mail className="size-5" />
          </div>
          <h2 className="mt-5 text-base font-bold text-foreground">Email</h2>
          <a
            href={`mailto:${publicBusiness.email}`}
            className="mt-2 block text-sm font-semibold text-primary hover:text-primary/80"
          >
            {publicBusiness.email}
          </a>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Best for product demos, quotations, support tickets and privacy
            requests.
          </p>
        </article>

        <article className="rounded-2xl border border-border/80 bg-card p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:shadow-none">
          <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:ring-indigo-800/50">
            <Phone className="size-5" />
          </div>
          <h2 className="mt-5 text-base font-bold text-foreground">
            Phone & WhatsApp
          </h2>
          <a
            href={`tel:${publicBusiness.phoneHref}`}
            className="mt-2 block text-sm font-semibold text-primary hover:text-primary/80"
          >
            {publicBusiness.phone}
          </a>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">
            Reach our team directly for onboarding discussions and school
            support.
          </p>
        </article>

        <article className="rounded-2xl border border-border/80 bg-card p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] dark:shadow-none">
          <div className="flex size-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100 dark:bg-indigo-950/50 dark:text-indigo-300 dark:ring-indigo-800/50">
            <Building2 className="size-5" />
          </div>
          <h2 className="mt-5 text-base font-bold text-foreground">
            Registered office
          </h2>
          <address className="mt-2 text-xs not-italic leading-5 text-muted-foreground">
            {publicBusiness.legalName}
            <br />
            {publicBusiness.addressLines.map((line) => (
              <span key={line}>
                {line}
                <br />
              </span>
            ))}
          </address>
          <p className="mt-2 text-xs text-muted-foreground/80">
            Udyam: {publicBusiness.udyamNumber}
          </p>
        </article>
      </div>

      <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-start">
        <ContentCard title="Payment & account support">
          <p>
            For payment support, include the school name, student name, order or
            receipt reference, transaction date and amount.
          </p>
          <p>
            Never send card numbers, CVV, UPI PINs, OTPs or banking passwords
            over email, phone or WhatsApp.
          </p>
          <p>
            For account deletion or data privacy requests, please mention the
            registered email or phone number and the school workspace name so we
            can route your request accurately.
          </p>
        </ContentCard>

        <section className="rounded-2xl border border-indigo-200/70 bg-card p-6 shadow-[0_14px_40px_rgba(79,70,229,0.08)] dark:border-indigo-900/50 dark:shadow-none sm:p-8">
          <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-primary">
            Direct enquiry
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-foreground">
            Request a school demo or quotation
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Share your school details and the modules you are exploring. We will
            follow up with a tailored walkthrough.
          </p>
          <div className="mt-6">
            <DemoEnquiry
              email={publicBusiness.email}
              phone={publicBusiness.phoneHref}
            />
          </div>
        </section>
      </div>
    </PublicPage>
  );
}
