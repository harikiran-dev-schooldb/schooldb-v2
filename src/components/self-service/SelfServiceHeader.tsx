import Link from "next/link";
import { Building2, CalendarDays, CircleHelp, Ellipsis, LogOut, MessagesSquare, Repeat2, Settings, Users } from "lucide-react";

import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { NotificationMenu } from "@/features/notifications/NotificationMenu";

export function SelfServiceHeader({
  schoolName,
  schoolLogo,
  schoolSlug,
  role,
  showStudentPicker,
  unreadCount,
}: {
  schoolName: string;
  schoolLogo: string | null;
  schoolSlug: string;
  role: string;
  showStudentPicker: boolean;
  unreadCount: number;
}) {
  const home = `/${schoolSlug}/my`;
  const parent = role === "PARENT";
  const menuLinks = [
    ...(showStudentPicker ? [{ href: home, label: "Switch student", icon: Users, mobileOnly: true }] : []),
    { href: `${home}/calendar`, label: "School calendar", icon: CalendarDays, mobileOnly: true },
    ...(parent ? [{ href: `${home}/messages`, label: "Parent-teacher inbox", icon: MessagesSquare, mobileOnly: false }] : []),
    { href: `/${schoolSlug}/switch-account`, label: "Switch account", icon: Repeat2, mobileOnly: false },
    { href: "/choose-school", label: "Change school", icon: Building2, mobileOnly: false },
    { href: `${home}/settings`, label: "Account settings", icon: Settings, mobileOnly: false },
    { href: `${home}/guide`, label: "User guide", icon: CircleHelp, mobileOnly: false },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-indigo-100/70 bg-background/80 pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur-2xl dark:border-white/[0.07] print:hidden">
      <div className="mx-auto flex h-14 w-full max-w-[1920px] items-center justify-between gap-2 px-3 sm:h-16 sm:px-5 md:px-6 xl:px-8 2xl:px-10">
        <Link href={home} className="flex min-w-0 items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <SchoolLogo
            src={schoolLogo}
            schoolName={schoolName}
            sizes="44px"
            className="size-9 rounded-xl sm:size-10"
          />
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold leading-5 sm:text-sm">{schoolName}</span>
            <span className="block truncate text-[11px] text-muted-foreground">
              {parent ? "Family workspace" : "Student workspace"}
            </span>
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-0.5 rounded-2xl border border-border/60 bg-card/75 p-1 shadow-sm sm:gap-1.5 sm:p-1.5">
          <Badge variant="secondary" className="hidden md:inline-flex">
            {parent ? "Parent" : "Student"}
          </Badge>
          {showStudentPicker && (
            <Button asChild variant="outline" size="sm" className="hidden sm:inline-flex">
              <Link href={home}>
                <Users aria-hidden="true" className="size-4" />
                Switch student
              </Link>
            </Button>
          )}
          <Button asChild variant="ghost" size="icon-sm" className="hidden sm:inline-flex">
            <Link href={`${home}/calendar`} aria-label="School calendar">
              <CalendarDays aria-hidden="true" className="size-4" />
            </Link>
          </Button>
          <ThemeToggle />
          <NotificationMenu
            schoolSlug={schoolSlug}
            notificationsHref={`${home}/notifications`}
            initialUnreadCount={unreadCount}
          />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Workspace and account options">
                <Ellipsis aria-hidden="true" className="size-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {menuLinks.map(({ href, label, icon: Icon, mobileOnly }) => (
                <DropdownMenuItem key={href} asChild className={mobileOnly ? "sm:hidden" : undefined}>
                  <Link href={href}><Icon aria-hidden="true" />{label}</Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild variant="destructive">
                <Link href={`/${schoolSlug}/logout`} prefetch={false}><LogOut aria-hidden="true" />Sign out</Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
