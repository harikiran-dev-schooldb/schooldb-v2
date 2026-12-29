import { ArrowLeft, GraduationCap, MessageSquareText, Search } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { PublicEnquiryForm } from "@/features/admissions/PublicEnquiryForm";
import { admissionPublicEnquiryOptions } from "@/features/admissions/admission.service";

export default async function Page({
  params,
}: {
  params: Promise<{ schoolSlug: string }>;
}) {
  const { schoolSlug } = await params;
  const school = await admissionPublicEnquiryOptions(schoolSlug);
  if (!school) notFound();

  return (
    <main className="min-h-screen bg-background bg-[radial-gradient(ellipse_80%_40%_at_15%_0%,color-mix(in_oklab,var(--primary)_12%,transparent),transparent_55%),radial-gradient(ellipse_60%_35%_at_90%_0%,color-mix(in_oklab,var(--teal)_10%,transparent),transparent_50%)] px-4 py-8 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between gap-2">
          <Link
            href={`/${schoolSlug}/apply`}
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-primary sm:min-h-9"
          >
            <ArrowLeft className="size-4" />
            Back to application
          </Link>
          <Link
            href={`/${schoolSlug}/apply/track`}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary/25 bg-card px-3.5 py-2 text-sm font-bold text-primary shadow-xs transition-colors hover:bg-secondary/60 sm:min-h-9"
          >
            <Search className="size-4" />
            Track application
          </Link>
        </div>

        <header className="relative mt-6 overflow-hidden rounded-2xl border border-primary/20 bg-card p-6 shadow-[0_10px_28px_-14px_color-mix(in_srgb,var(--primary)_16%,transparent)] sm:p-7">
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-1.5 bg-primary"
          />
          <div className="flex flex-wrap items-center gap-4 pl-2">
            <div className="flex size-13 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-[0_8px_18px_-6px_color-mix(in_oklab,var(--primary)_55%,transparent)]">
              <GraduationCap className="size-6" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold tracking-[0.2em] text-primary uppercase">
                Admission enquiry
              </p>
              <h1 className="mt-0.5 text-2xl font-extrabold tracking-[-0.03em] text-foreground sm:text-3xl">
                {school.name}
              </h1>
              <p className="mt-1.5 text-sm font-medium text-muted-foreground">
                Share your questions with the admissions team before applying.
              </p>
            </div>
          </div>
        </header>

        <section className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_-12px_rgba(11,18,32,0.12)] sm:p-7">
          {school.academicYears.length ? (
            <PublicEnquiryForm
              slug={schoolSlug}
              years={school.academicYears}
              classes={school.classes}
            />
          ) : (
            <div className="py-10 text-center">
              <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
                <MessageSquareText className="size-7" />
              </div>
              <h2 className="mt-5 text-xl font-black text-foreground">
                Online enquiries are currently unavailable
              </h2>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                The school is not accepting online admission enquiries right
                now. Please contact the school office directly or return to the
                online application page.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href={`/${schoolSlug}/apply`}
                  className="inline-flex min-h-11 items-center rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground shadow-sm transition-opacity hover:opacity-90"
                >
                  Go to admission application
                </Link>
                <Link
                  href={`/${schoolSlug}/apply/track`}
                  className="inline-flex min-h-11 items-center rounded-xl border border-border bg-background px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-muted/60"
                >
                  Track existing application
                </Link>
              </div>
            </div>
          )}
        </section>

        <p className="py-6 text-center text-xs font-medium text-muted-foreground">
          Powered by SchoolDB · Secure online admissions
        </p>
      </div>
    </main>
  );
}
