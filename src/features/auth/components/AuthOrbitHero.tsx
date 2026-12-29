import { Banknote, CalendarCheck, GraduationCap, School, Sparkles, Users } from "lucide-react";

import { AnimeEmblemSparks } from "@/components/layout/AnimeLaunchBackdrop";

const highlights = [
  { label: "Attendance", detail: "Daily overview", icon: CalendarCheck, position: "left-[2%] top-[5%]", accent: "bg-secondary text-primary", bar: "bg-primary" },
  { label: "Fees & receipts", detail: "Payment history", icon: Banknote, position: "right-[2%] top-[5%]", accent: "bg-secondary text-primary", bar: "bg-primary" },
  { label: "Results", detail: "Academic progress", icon: GraduationCap, position: "bottom-0 left-[2%]", accent: "bg-secondary text-primary", bar: "bg-primary" },
  { label: "Student records", detail: "Connected profiles", icon: Users, position: "bottom-0 right-[2%]", accent: "bg-secondary text-primary", bar: "bg-primary" },
];

export function AuthOrbitHero() {
  return (
    <section className="relative hidden min-h-[660px] min-w-0 xl:block 2xl:min-h-[720px]" aria-label="Connected school platform">
      <div className="absolute inset-x-0 top-6 max-w-[760px]">
        <span className="schooldb-anime-ribbon inline-flex items-center gap-2 bg-primary px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-primary-foreground shadow-md">
          <span className="inline-flex skew-x-12 items-center gap-1.5">
            <Sparkles className="size-3.5" aria-hidden="true" /> One connected school ecosystem
          </span>
        </span>
        <h2 className="mt-5 text-[clamp(2.75rem,4vw,5rem)] font-black leading-[0.96] tracking-[-0.06em] text-foreground">
          Every school day,<span className="schooldb-gradient-text block dark:bg-none! dark:text-primary!">in one orbit.</span>
        </h2>
        <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground">
          Attendance, fees, academics, communication, and student records move together in one secure workspace.
        </p>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[365px] overflow-hidden 2xl:h-[400px]" aria-hidden="true">
        {/* Anime speedlines burst behind the orbital core */}
        <div className="schooldb-anime-speedlines absolute left-1/2 top-1/2 size-[680px] -translate-x-1/2 -translate-y-1/2 opacity-20" />
        {/* Double shockwave pulse rings */}
        <div className="schooldb-anime-shockwave schooldb-anime-shockwave-one absolute left-1/2 top-1/2 size-44 -translate-x-1/2 -translate-y-1/2 rounded-full" />
        <div className="schooldb-anime-shockwave schooldb-anime-shockwave-two absolute left-1/2 top-1/2 size-44 -translate-x-1/2 -translate-y-1/2 rounded-full" />
        <div className="schooldb-orbit schooldb-orbit-one absolute left-1/2 top-1/2 h-[245px] w-[82%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-primary/30" />
        <div className="schooldb-orbit schooldb-orbit-two absolute left-1/2 top-1/2 h-[330px] w-[98%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-dashed border-brand-accent/30" />
        <svg className="absolute inset-0 size-full opacity-70" viewBox="0 0 760 420" fill="none">
          <path className="schooldb-data-path" d="M145 95 C245 112 260 170 370 210" />
          <path className="schooldb-data-path schooldb-data-path-delay" d="M620 105 C520 120 500 175 390 210" />
          <path className="schooldb-data-path schooldb-data-path-delay" d="M145 325 C245 305 275 250 370 220" />
          <path className="schooldb-data-path" d="M625 320 C500 300 495 250 390 220" />
        </svg>
        <div className="schooldb-core schooldb-anime-logo-pop absolute left-1/2 top-1/2 flex size-44 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border-2 border-primary/40 bg-card text-center shadow-xl shadow-primary/20 ring-4 ring-white/70">
          <AnimeEmblemSparks />
          <span className="relative z-10 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md"><School className="size-7" /></span>
          <p className="relative z-10 mt-3 text-sm font-extrabold text-card-foreground">SchoolDB</p>
          <p className="relative z-10 mt-1 text-xs font-semibold text-muted-foreground">Connected workspace</p>
        </div>
        {highlights.map(({ label, detail, icon: Icon, position, accent, bar }, index) => (
          <div key={label} className={"schooldb-float-card absolute w-[30%] rounded-[20px] border border-border bg-card/95 p-3 shadow-lg shadow-slate-900/10 backdrop-blur-sm 2xl:p-4 " + position} style={{ animationDelay: `${index * -1.35}s` }}>
            <span aria-hidden="true" className="pointer-events-none absolute right-2.5 top-2.5 size-2.5 border-r border-t border-primary/30" />
            <span className={"flex size-10 items-center justify-center rounded-xl shadow-sm " + accent}><Icon className="size-5" /></span>
            <p className="mt-3 text-sm font-extrabold text-card-foreground">{label}</p>
            <p className="mt-0.5 text-xs font-medium text-muted-foreground">{detail}</p>
            <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-muted"><span className={"schooldb-card-progress block h-full rounded-full " + bar} /></span>
          </div>
        ))}
      </div>
    </section>
  );
}
