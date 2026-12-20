import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

import { FloatingWhatsApp } from "./BrandMotion";
import { publicBusiness } from "@/lib/public-business";

const headerLinks = [
  ["Solutions", "/#solutions"],
  ["Platform", "/#platform"],
  ["Mobile app", "/#mobile"],
  ["Security", "/security"],
  ["FAQ", "/faq"],
  ["About", "/about"],
  ["Contact", "/contact"],
] as const;

const policyLinks = [
  ["About", "/about"],
  ["FAQ", "/faq"],
  ["Data security", "/security"],
  ["Contact", "/contact"],
  ["Privacy", "/privacy-policy"],
  ["Terms", "/terms"],
  ["Refunds", "/refund-policy"],
  ["Account deletion", "/account-deletion"],
] as const;

export function PublicSiteShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-screen bg-[#f5f7fa] text-slate-950">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 sm:gap-3" aria-label="SchoolDB home">
            <Image
              src="/schooldb-app-logo.png"
              alt=""
              width={42}
              height={42}
              priority
              className="size-9 rounded-xl object-cover shadow-[0_8px_22px_rgba(30,64,175,0.20)] sm:size-10"
            />
            <span>
              <span className="block text-[17px] font-black tracking-tight text-slate-950">
                SchoolDB
              </span>
              <span className="hidden text-[9px] font-bold uppercase tracking-[0.2em] text-indigo-600 sm:block">
                School Operations
              </span>
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-6 text-sm font-semibold text-slate-500 xl:flex"
          >
            {headerLinks.map(([label, href]) => (
              <Link
                key={href}
                href={href}
                className="transition hover:text-indigo-600"
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-indigo-600"
            >
              Login
            </Link>
            <Link
              href="/#demo"
              className="inline-flex items-center gap-2 rounded-xl bg-[#4338ca] px-4 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(79,70,229,0.18)] transition hover:bg-indigo-700"
            >
              Book a demo <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </header>

      {children}

      <FloatingWhatsApp
        href={`https://wa.me/${publicBusiness.phoneHref.replace(/\D/g, "")}?text=${encodeURIComponent("Hello SchoolDB, I would like a personalised demo for my school. Please share the available modules and onboarding details.")}`}
      />

      <footer className="border-t border-slate-200 bg-white px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-[1440px] gap-8 lg:grid-cols-[1.2fr_1fr_1fr]">
          <div>
            <Link href="/" className="inline-flex items-center gap-2.5">
              <Image
                src="/schooldb-app-logo.png"
                alt=""
                width={36}
                height={36}
                className="size-9 rounded-xl object-cover shadow-[0_6px_16px_rgba(30,64,175,0.18)]"
              />
              <span>
                <span className="block text-base font-black tracking-tight text-slate-950">
                  {publicBusiness.brandName}
                </span>
                <span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-indigo-600">
                  School Operations
                </span>
              </span>
            </Link>
            <p className="mt-4 max-w-md text-xs leading-5 text-slate-500">
              A connected school operations platform provided by{" "}
              {publicBusiness.legalName}.
            </p>
            <p className="mt-2 text-xs text-slate-400">
              Udyam: {publicBusiness.udyamNumber}
            </p>
          </div>
          <nav
            aria-label="Company and policy links"
            className="grid grid-cols-2 gap-x-6 gap-y-3 text-xs font-semibold text-slate-600"
          >
            {policyLinks.map(([label, href]) => (
              <Link
                key={href}
                href={href}
                className="transition hover:text-indigo-600"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="text-xs leading-5 text-slate-500">
            <p className="font-bold text-slate-700">Talk to SchoolDB</p>
            <a
              href={`mailto:${publicBusiness.email}`}
              className="mt-2 block hover:text-indigo-600"
            >
              {publicBusiness.email}
            </a>
            <a
              href={`tel:${publicBusiness.phoneHref}`}
              className="mt-1 block hover:text-indigo-600"
            >
              {publicBusiness.phone}
            </a>
            <Link
              href="/login"
              className="mt-4 inline-flex items-center gap-1 font-bold text-indigo-600"
            >
              School login <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

export function PublicPage({
  eyebrow,
  title,
  intro,
  aside,
  children,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <PublicSiteShell>
      <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-white via-white to-indigo-50/35 px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-28 size-96 rounded-full bg-indigo-200/35 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 left-1/3 size-72 rounded-full bg-violet-100/40 blur-3xl"
        />
        <div
          className={`relative mx-auto max-w-[1440px] ${
            aside ? "grid gap-8 lg:grid-cols-[1.12fr_0.88fr] lg:items-center" : ""
          }`}
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-xl border border-indigo-100 bg-indigo-50/90 px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-700 shadow-2xs">
              <Sparkles className="size-3.5" /> {eyebrow}
            </div>
            <h1 className="mt-5 max-w-4xl text-4xl font-bold tracking-[-0.035em] text-slate-950 sm:text-5xl">
              {title}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
              {intro}
            </p>
          </div>
          {aside && <div className="relative">{aside}</div>}
        </div>
      </section>
      <section className="px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="mx-auto max-w-[1440px] space-y-6">{children}</div>
      </section>
    </PublicSiteShell>
  );
}

export function ContentCard({
  id,
  number,
  title,
  children,
}: {
  id?: string;
  number?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition duration-200 hover:border-indigo-200/80 hover:shadow-[0_14px_38px_rgba(79,70,229,0.06)] sm:p-8"
    >
      <div className="flex items-center gap-3">
        {number && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-xs font-black text-indigo-700 ring-1 ring-indigo-100">
            {number}
          </span>
        )}
        <h2 className="text-lg font-bold tracking-tight text-slate-950 sm:text-xl">
          {title}
        </h2>
      </div>
      <div className="mt-3.5 space-y-3 text-sm leading-6 text-slate-600 sm:text-[15px] sm:leading-7">
        {children}
      </div>
    </section>
  );
}
