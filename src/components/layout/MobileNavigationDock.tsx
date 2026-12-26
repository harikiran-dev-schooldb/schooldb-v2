"use client";

import {
  BookOpenCheck,
  CalendarCheck,
  ClipboardList,
  Grid3X3,
  Home,
  IndianRupee,
  Megaphone,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { useSchool } from "@/contexts/school-context";
import { isRouteAllowed } from "@/lib/route-access";
import { workspacePages } from "@/lib/workspace-navigation";
import { cn } from "@/lib/utils";

type DockItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

const roleItems: Record<string, DockItem[]> = {
  TEACHER: [
    { label: "Home", href: "teacher/dashboard", icon: Home },
    { label: "Attendance", href: "attendance", icon: CalendarCheck },
    { label: "Homework", href: "homework", icon: BookOpenCheck },
    { label: "Notices", href: "notification-inbox", icon: Megaphone },
  ],
  ACCOUNTANT: [
    { label: "Home", href: "dashboard", icon: Home },
    { label: "Fees", href: "fees/dashboard", icon: IndianRupee },
    { label: "Outstanding", href: "fees/outstanding", icon: ClipboardList },
    { label: "Students", href: "students", icon: UsersRound },
  ],
  RECEPTIONIST: [
    { label: "Home", href: "dashboard", icon: Home },
    { label: "Admissions", href: "admissions/dashboard", icon: ClipboardList },
    { label: "Students", href: "students", icon: UsersRound },
    { label: "Notices", href: "notification-inbox", icon: Megaphone },
  ],
};

const adminItems: DockItem[] = [
  { label: "Home", href: "dashboard", icon: Home },
  { label: "Students", href: "students", icon: UsersRound },
  { label: "Attendance", href: "attendance", icon: CalendarCheck },
  { label: "Exams", href: "exams", icon: BookOpenCheck },
];

function isActive(pathname: string, schoolSlug: string, href: string) {
  const target = `/${schoolSlug}/${href}`;
  if (href === "dashboard" || href === "teacher/dashboard") return pathname === target;
  return pathname === target || pathname.startsWith(`${target}/`);
}

export function MobileNavigationDock({ onMore }: { onMore: () => void }) {
  const pathname = usePathname();
  const { role, school, membership, teacherAccess } = useSchool();
  const candidates = roleItems[role] ?? adminItems;
  const allowed = new Set(workspacePages(school, membership, teacherAccess).map(page => page.href));
  const fallback: DockItem[] = [
    { label: "Admissions", href: "admissions/dashboard", icon: ClipboardList },
    { label: "Enquiries", href: "admissions/intake", icon: ClipboardList },
    { label: "Support", href: "queries", icon: Megaphone },
    { label: "Inbox", href: "notification-inbox", icon: Megaphone },
  ];
  const items = [...candidates, ...fallback]
    .filter((item, index, all) => all.findIndex(other => other.href === item.href) === index)
    .filter(item => isRouteAllowed(school, item.href) && allowed.has(item.href)).slice(0, 4);

  return (
    <nav
      aria-label="Mobile workspace navigation"
      className="fixed inset-x-3 bottom-[max(0.6rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-md print:hidden xl:hidden"
    >
      <div className="relative grid min-h-[3.75rem] grid-flow-col auto-cols-fr items-stretch gap-0.5 overflow-hidden rounded-full border border-border/80 bg-card/88 p-1.5 shadow-[0_14px_38px_-10px_rgba(11,18,32,0.22),inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-2xl dark:border-border/75 dark:bg-card/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.58),inset_0_1px_0_rgba(255,255,255,0.06)] sm:gap-1">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-primary/45 to-transparent"
        />
        {items.map((item) => {
          const active = isActive(pathname, school.slug, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={`/${school.slug}/${item.href}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-1.5 text-[9.5px] font-semibold tracking-tight transition-all duration-150 sm:px-1.5 sm:text-[10.5px] sm:tracking-normal",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                active
                  ? "bg-primary/[0.12] text-primary shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_22%,transparent)] dark:bg-primary/25 dark:text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted/70 hover:text-foreground",
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-1 h-0.5 w-5 rounded-full bg-primary dark:bg-primary-foreground"
                />
              )}
              <Icon className="size-[18px]" strokeWidth={active ? 2.25 : 1.9} aria-hidden="true" />
              <span className="max-w-full truncate">{item.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onMore}
          className="flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-0.5 py-1.5 text-[9.5px] font-semibold tracking-tight text-muted-foreground transition-all hover:bg-muted/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:px-1.5 sm:text-[10.5px] sm:tracking-normal"
          aria-label="Open all workspace navigation"
        >
          <Grid3X3 className="size-[18px]" strokeWidth={1.9} aria-hidden="true" />
          <span>More</span>
        </button>
      </div>
    </nav>
  );
}
