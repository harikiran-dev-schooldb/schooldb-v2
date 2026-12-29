"use client";

import {
  BookOpen,
  Building2,
  ChevronDown,
  ChevronRight,
  LogOut,
  Menu,
  Repeat2,
  User,
} from "lucide-react";
import { useParams, usePathname, useRouter } from "next/navigation";

import { useSchool } from "@/contexts/school-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationMenu } from "@/features/notifications/NotificationMenu";
import { GlobalSearch } from "@/features/search/GlobalSearch";
import { navigation } from "@/lib/navigation";
import { isRouteAllowed } from "@/lib/route-access";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

function currentPageContext(pathname: string, schoolSlug: string) {
  const route = pathname
    .replace(new RegExp(`^/${schoolSlug}/?`), "")
    .replace(/\/$/, "");
  const matches = navigation
    .flatMap((item) =>
      item.children?.length
        ? item.children.map((child) => ({
            group: item.title,
            title: child.title,
            href: child.href,
          }))
        : [
            {
              group: undefined as string | undefined,
              title: item.title,
              href: item.href,
            },
          ],
    )
    .filter(
      (
        entry,
      ): entry is { group: string | undefined; title: string; href: string } =>
        Boolean(entry.href),
    );
  const match = matches
    .filter(({ href }) => route === href || route.startsWith(`${href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];

  if (match) {
    const rest = route.slice(match.href.length).replace(/^\//, "");
    const segment = rest.split("/").at(-1);
    const isReadableSegment =
      Boolean(segment) &&
      segment!.length <= 24 &&
      !/\d/.test(segment!) &&
      !/^[a-z0-9]{20,}$/i.test(segment!);
    return {
      group: match.group,
      title: match.title,
      detail: isReadableSegment
        ? segment!
            .replaceAll("-", " ")
            .replace(/\b\w/g, (letter) => letter.toUpperCase())
        : undefined,
    };
  }
  if (!route)
    return { group: undefined, title: "Dashboard", detail: undefined };
  const readableFallback = route
    .split("/")
    .filter(
      (part) =>
        Boolean(part) &&
        part.length <= 24 &&
        !/\d/.test(part) &&
        !/^[a-z0-9]{20,}$/i.test(part),
    )
    .at(-1);
  return {
    group: undefined,
    title:
      readableFallback
        ?.replaceAll("-", " ")
        .replace(/\b\w/g, (letter) => letter.toUpperCase()) ?? "Workspace",
    detail: undefined,
  };
}

function formatRole(role: string) {
  return role
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function getSchoolInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "SC";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

type Props = {
  onMenuClick?: () => void;
};

export function AppHeader({ onMenuClick }: Props) {
  const { role, school, user, membership } = useSchool();
  const router = useRouter();
  const pathname = usePathname();

  const params = useParams<{ schoolSlug: string }>();
  const schoolSlug = params.schoolSlug;
  const pageContext = currentPageContext(pathname, schoolSlug);
  const pageTitle = pageContext.title;

  const initials =
    `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}` || "U";
  const schoolInitials = getSchoolInitials(school.name);

  const handleLogout = () => {
    router.push(`/${schoolSlug}/logout`);
  };

  return (
    <header className="relative z-30 border-b border-border/70 bg-card/85 pt-[env(safe-area-inset-top)] shadow-[0_1px_2px_rgb(15_23_42/0.04),0_12px_28px_-24px_rgb(15_23_42/0.22)] backdrop-blur-2xl supports-[backdrop-filter]:bg-card/78">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-primary/70 to-transparent"
      />
      <div className="mx-auto flex h-14 w-full max-w-[1920px] items-center justify-between gap-3 px-3 sm:h-15 sm:px-5 lg:px-7 2xl:px-10">
        {/* Workspace breadcrumb & title */}
        <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open main navigation"
            className="size-9 shrink-0 rounded-xl border border-border/70 bg-background/80 shadow-xs hover:bg-muted xl:hidden"
            onClick={onMenuClick}
          >
            <Menu className="size-4.5" />
          </Button>

          <div className="flex min-w-0 items-center gap-3">
            <div
              aria-hidden="true"
              className="hidden size-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/14 via-primary/8 to-transparent text-xs font-extrabold tracking-tight text-primary ring-1 ring-inset ring-primary/20 shadow-xs min-[420px]:flex"
            >
              {schoolInitials}
            </div>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                <span className="truncate uppercase tracking-[0.06em] text-primary/90">
                  {school.name}
                </span>
                {pageContext.group ? (
                  <>
                    <ChevronRight
                      className="hidden size-3 shrink-0 text-muted-foreground/50 sm:block"
                      aria-hidden="true"
                    />
                    <span className="hidden truncate sm:block">
                      {pageContext.group}
                    </span>
                  </>
                ) : null}
              </div>
              <div className="flex min-w-0 items-center gap-2">
                <p className="max-w-[46vw] truncate text-sm font-bold tracking-[-0.02em] text-foreground sm:max-w-[440px] sm:text-[15px]">
                  {pageTitle}
                  {pageContext.detail && pageContext.detail.length <= 24 ? (
                    <span className="ml-1.5 hidden text-xs font-medium text-muted-foreground lg:inline">
                      / {pageContext.detail}
                    </span>
                  ) : null}
                </p>
                <span className="hidden items-center rounded-full border border-border/80 bg-card px-2 py-0.5 text-[10px] font-semibold text-foreground/80 shadow-xs xl:inline-flex">
                  {formatRole(role)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Utility cluster & account pill */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <GlobalSearch
            key={`${schoolSlug}:${membership.id}:${new Date(membership.updatedAt).getTime()}`}
            schoolSlug={schoolSlug}
          />

          <div className="flex h-10 shrink-0 items-center gap-0.5 rounded-full border border-border/80 bg-card px-1 shadow-xs">
            <ThemeToggle />
            {isRouteAllowed(school, "notification-inbox") && (
              <NotificationMenu schoolSlug={schoolSlug} />
            )}
          </div>

          {/* User menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Account menu for ${[user.firstName, user.lastName].filter(Boolean).join(" ") || "current user"}`}
                className="h-10 gap-2 rounded-full border border-border/80 bg-card pl-1 pr-2 shadow-xs transition-all hover:border-primary/35 hover:bg-secondary/35 sm:gap-2.5 sm:pl-1.5 sm:pr-3"
              >
                <Avatar className="size-7.5 ring-2 ring-primary/15">
                  <AvatarImage
                    src={user.imageUrl ?? undefined}
                    alt={`${user.firstName ?? "User"} profile`}
                  />
                  <AvatarFallback className="bg-primary text-[11px] font-bold text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>

                <div className="hidden min-w-0 text-left md:block">
                  <p className="max-w-36 truncate text-xs font-semibold leading-tight text-foreground">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="max-w-36 truncate text-[10px] leading-tight text-muted-foreground">
                    {formatRole(role)}
                  </p>
                </div>

                <ChevronDown className="hidden size-3.5 text-muted-foreground md:block" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-64 rounded-2xl border-border/80 p-2 shadow-xl"
            >
              {/* User information */}
              <div className="rounded-xl bg-muted/40 px-3 py-2.5">
                <p className="truncate text-sm font-semibold text-foreground">
                  {user.firstName} {user.lastName}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {formatRole(role)} · {school.name}
                </p>
              </div>

              <DropdownMenuSeparator className="my-1.5" />

              <DropdownMenuItem
                className="cursor-pointer rounded-xl py-2.5"
                onClick={() => router.push(`/${schoolSlug}/user-guide`)}
              >
                <BookOpen className="mr-2 size-4 text-muted-foreground" />
                User guide
              </DropdownMenuItem>

              {/* Profile */}
              {isRouteAllowed(school, "settings") && (
                <>
                  <DropdownMenuItem
                    className="cursor-pointer rounded-xl py-2.5"
                    onClick={() => router.push(`/${schoolSlug}/settings`)}
                  >
                    <User className="mr-2 size-4 text-muted-foreground" />
                    Profile
                  </DropdownMenuItem>

                  <DropdownMenuSeparator className="my-1.5" />
                </>
              )}

              <DropdownMenuItem
                className="cursor-pointer rounded-xl py-2.5"
                onClick={() => router.push("/choose-school")}
              >
                <Building2 className="mr-2 size-4 text-muted-foreground" />
                Change school
              </DropdownMenuItem>

              <DropdownMenuItem
                className="cursor-pointer rounded-xl py-2.5"
                onClick={() => router.push(`/${schoolSlug}/switch-account`)}
              >
                <Repeat2 className="mr-2 size-4 text-muted-foreground" />
                Switch account or role
              </DropdownMenuItem>

              <DropdownMenuSeparator className="my-1.5" />

              {/* Logout */}
              <DropdownMenuItem
                className="cursor-pointer rounded-xl py-2.5 text-red-600 focus:bg-red-50 focus:text-red-600 dark:text-red-400 dark:focus:bg-red-500/10 dark:focus:text-red-300"
                onClick={handleLogout}
              >
                <LogOut className="mr-2 size-4" />
                Logout
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
