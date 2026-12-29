import { notFound } from "next/navigation";
import { ApiError } from "@/lib/errors";
import { parentSupportSchool } from "@/lib/parent-support";
import { ParentQueryForm } from "./parent-query-form";

export const metadata = { robots: { index: false, follow: false } };

export default async function ParentQueryPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const school = await parentSupportSchool(schoolSlug).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  });

  return (
    <main className="min-h-screen bg-background px-4 py-8 text-foreground sm:py-12">
      <div className="mx-auto max-w-2xl">
        <header className="relative overflow-hidden rounded-2xl border border-primary/20 bg-card p-6 shadow-[0_10px_28px_-14px_color-mix(in_srgb,var(--primary)_16%,transparent)] sm:p-7">
          <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1.5 bg-primary" />
          <div className="pl-2">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-primary">Parent support</p>
            <h1 className="mt-1.5 text-2xl font-extrabold tracking-[-0.03em] text-foreground sm:text-3xl">Ask {school.name} a question</h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Verify your registered mobile number on WhatsApp, choose your child, and send your query securely to the school administration.
            </p>
          </div>
        </header>
        <section className="mt-5 rounded-2xl border border-border bg-card p-5 shadow-[0_8px_24px_-12px_rgba(11,18,32,0.12)] sm:p-7">
          <ParentQueryForm schoolSlug={schoolSlug} />
        </section>
        <p className="mt-6 text-center text-xs font-medium text-muted-foreground">Powered by SchoolDB</p>
      </div>
    </main>
  );
}
