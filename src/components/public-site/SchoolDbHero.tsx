import Link from "next/link";
import { ArrowRight, Check, MonitorSmartphone } from "lucide-react";

import { InteractiveHeroPreview } from "./BrandShowcase";

export function SchoolDbHero() {
  return (
    <section
      id="main-content"
      aria-labelledby="schooldb-hero-title"
      className="schooldb-marketing-hero relative isolate overflow-hidden border-b border-slate-200 bg-[#F7F9FC] px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20"
    >
      <div
        aria-hidden="true"
        className="schooldb-hero-atmosphere pointer-events-none absolute -inset-12 -z-10 bg-[radial-gradient(ellipse_at_90%_20%,#DCE6FF_0%,transparent_55%),radial-gradient(ellipse_at_10%_90%,#E6F7F4_0%,transparent_45%)]"
      />
      <div className="mx-auto grid max-w-[1376px] min-w-0 items-center gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <div className="schooldb-hero-copy min-w-0 max-w-xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#2345C8]/15 bg-white px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.13em] text-[#2345C8]">
            <MonitorSmartphone className="size-4 shrink-0" aria-hidden="true" />
            Built for Indian schools
          </p>
          <h1 id="schooldb-hero-title" className="mt-6 text-[clamp(2.75rem,4.2vw,4.75rem)] font-black leading-[1.06] tracking-[-0.05em] text-slate-950">
            Your school,<br />
            <span className="text-[#2345C8]">made simpler.</span>
          </h1>
          <p className="mt-6 max-w-lg text-base leading-7 text-slate-600 sm:text-lg sm:leading-8">
            Bring admissions, attendance, fees and results together. Give your team and families one clear place for the school day.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <a href="#demo" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#2345C8] px-5 py-3 text-sm font-bold text-white shadow-[0_8px_24px_rgba(35,69,200,0.18)] transition hover:bg-[#1B37A6] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2345C8]">
              Book a school demo <ArrowRight className="size-4" aria-hidden="true" />
            </a>
            <Link href="/marketing/demo" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-[#2345C8] hover:text-[#2345C8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#2345C8]">
              Try interactive demo <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-xs font-medium text-slate-600">
            {["Your school’s branding", "Workspaces for every role", "Web + Android"].map((benefit) => (
              <li key={benefit} className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 shrink-0 text-[#0F766E]" aria-hidden="true" />{benefit}
              </li>
            ))}
          </ul>
        </div>
        <div className="schooldb-hero-preview min-w-0 w-full max-w-[720px] justify-self-center lg:justify-self-end">
          <div className="schooldb-hero-preview-motion">
            <InteractiveHeroPreview />
          </div>
        </div>
      </div>
    </section>
  );
}
