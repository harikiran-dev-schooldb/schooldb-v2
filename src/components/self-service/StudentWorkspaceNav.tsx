"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  BookOpenCheck, BusFront, CalendarCheck2, CalendarClock, CalendarDays,
  ClipboardList, CreditCard, FolderLock, GraduationCap, LayoutDashboard, LibraryBig,
  ScrollText, Trophy,
} from "lucide-react";

import { cn } from "@/lib/utils";

const sections = [
  {
    title: "Workspace",
    links: [
      { path: "", label: "Overview", icon: LayoutDashboard },
      { path: "/homework", label: "Homework", icon: BookOpenCheck },
      { path: "/courses", label: "Courses", icon: GraduationCap },
      { path: "/timetable", label: "Timetable", icon: CalendarDays },
      { path: "/attendance", label: "Attendance", icon: CalendarCheck2 },
    ],
  },
  {
    title: "Academics",
    links: [
      { path: "/exams", label: "Exams", icon: ClipboardList },
      { path: "/results", label: "Results", icon: Trophy },
      { path: "/report-card", label: "Report card", icon: ScrollText },
    ],
  },
  {
    title: "School services",
    links: [
      { path: "/fees", label: "Fees", icon: CreditCard },
      { path: "/leave-requests", label: "Leave requests", icon: CalendarClock },
      { path: "/transport", label: "Transport", icon: BusFront },
      { path: "/library", label: "Library", icon: LibraryBig },
      { path: "/documents", label: "Documents", icon: FolderLock },
    ],
  },
];

const alumniSections = [{
  title: "Workspace",
  links: [{ path: "/alumni", label: "Alumni profile", icon: GraduationCap }],
}];

export function StudentWorkspaceNav({ base, alumni }: { base: string; alumni: boolean }) {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth) return;
    const active = nav.querySelector('[aria-current="page"]');
    if (!active) return;
    const viewport = nav.getBoundingClientRect();
    const link = active.getBoundingClientRect();
    if (link.left < viewport.left || link.right > viewport.right) {
      nav.scrollLeft += link.left - viewport.left - (viewport.width - link.width) / 2;
    }
  }, [pathname]);

  return (
    <nav
      ref={navRef}
      aria-label="Student workspace"
      className="premium-card flex min-w-0 gap-1 overflow-x-auto p-2 lg:block lg:space-y-4 lg:p-3.5"
    >
      {(alumni ? alumniSections : sections).map(({ title, links }) => (
        <div key={title} className="flex shrink-0 gap-1 lg:block lg:space-y-1">
          <p className="mb-1.5 hidden px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground lg:block">{title}</p>
          {links.map(({ path, label, icon: Icon }) => {
            const href = base + path;
            const active = pathname === href || (path !== "" && pathname.startsWith(href + "/"));
            return (
              <Link
                key={path}
                href={href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-2.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-[background-color,color,box-shadow] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:min-h-9",
                  active
                    ? "bg-primary font-semibold text-primary-foreground shadow-[0_4px_12px_-4px_color-mix(in_oklab,var(--primary)_60%,transparent)]"
                    : "text-slate-600 hover:bg-secondary/70 hover:text-secondary-foreground dark:text-slate-300",
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                {label}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
