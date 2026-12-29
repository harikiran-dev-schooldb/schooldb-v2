import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

import { FloatingWhatsApp } from "./BrandMotion";
import { PublicMotion } from "./PublicMotion";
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
              <span className="hidden text-[9px] font-bold uppercase tracking-[0.2em] text-[#2345C8] sm:block">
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
                className="transition hover:text-[#2345C8]"
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#2345C8]"
            >
              Login
            </Link>
            <Link
              href="/#demo"
              className="inline-flex items-center gap-2 rounded-xl bg-[#2345C8] px-4 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(35,69,200,0.18)] transition hover:bg-[#1B37A6]"
            >
              Book a demo <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </header>

      <PublicMotion>{children}</PublicMotion>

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
                <span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-[#2345C8]">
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
                className="transition hover:text-[#2345C8]"
              >
                {label}
              </Link>
            ))}
          </nav>
          <div className="text-xs leading-5 text-slate-500">
            <p className="font-bold text-slate-700">Talk to SchoolDB</p>
            <a
              href={`mailto:${publicBusiness.email}`}
              className="mt-2 block hover:text-[#2345C8]"
            >
              {publicBusiness.email}
            </a>
            <a
              href={`tel:${publicBusiness.phoneHref}`}
              className="mt-1 block hover:text-[#2345C8]"
            >
              {publicBusiness.phone}
            </a>
            <Link
              href="/login"
              className="mt-4 inline-flex items-center gap-1 font-bold text-[#2345C8]"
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
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-gradient-to-br from-[#EAF0FF] via-[#F7F9FC] to-[#E6F7F4] px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.3]"
          style={{
            backgroundImage:
              "linear-gradient(to right, rgba(35,69,200,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(35,69,200,0.08) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse 80% 75% at 50% 50%, black 35%, transparent 100%)",
          }}
        />
        <span aria-hidden="true" className="pointer-events-none absolute left-4 top-4 h-6 w-6 border-l-2 border-t-2 border-[#2345C8]/40 sm:left-7 sm:top-5" />
        <span aria-hidden="true" className="pointer-events-none absolute right-4 top-4 h-6 w-6 border-r-2 border-t-2 border-[#2345C8]/40 sm:right-7 sm:top-5" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-4 left-4 h-6 w-6 border-b-2 border-l-2 border-[#0F766E]/40 sm:bottom-5 sm:left-7" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-4 right-4 h-6 w-6 border-b-2 border-r-2 border-[#0F766E]/40 sm:bottom-5 sm:right-7" />
        <div
          className={`relative mx-auto max-w-[1440px] ${
            aside ? "grid gap-8 lg:grid-cols-[1.12fr_0.88fr] lg:items-center" : ""
          }`}
        >
          <div className="schooldb-hero-copy">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2345C8]/20 bg-white/90 px-3.5 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#2345C8] shadow-xs">
              <Sparkles className="size-3" /> {eyebrow}
            </div>
            <h1 className="mt-5 max-w-4xl text-4xl font-bold tracking-[-0.035em] text-slate-950 sm:text-5xl">
              {title}
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600 sm:text-lg">
              {intro}
            </p>
          </div>
          {aside && <div data-public-reveal className="relative">{aside}</div>}
        </div>
      </section>
      <section className="px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="schooldb-public-content mx-auto max-w-[1440px] space-y-6">{children}</div>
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
      data-public-reveal
      className="relative scroll-mt-24 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_8px_30px_rgba(15,23,42,0.04)] transition duration-200 hover:border-[#2345C8]/35 hover:shadow-[0_14px_38px_rgba(35,69,200,0.06)] sm:p-8"
    >
      <span aria-hidden="true" className="pointer-events-none absolute right-3 top-3 size-3 border-r border-t border-[#2345C8]/25" />
      <div className="flex items-center gap-3">
        {number && (
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#EEF2FF] text-xs font-black text-[#2345C8] ring-1 ring-[#2345C8]/15">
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
