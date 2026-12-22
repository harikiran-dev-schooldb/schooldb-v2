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
  const route = pathname.replace(new RegExp(`^/${schoolSlug}/?`), "").replace(/\/$/, "");
  const matches = navigation.flatMap((item) =>
    item.children?.length
      ? item.children.map((child) => ({ group: item.title, title: child.title, href: child.href }))
      : [{ group: undefined as string | undefined, title: item.title, href: item.href }],
  ).filter((entry): entry is { group: string | undefined; title: string; href: string } => Boolean(entry.href));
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
        ? segment!.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
        : undefined,
    };
  }
  if (!route) return { group: undefined, title: "Dashboard", detail: undefined };
  return {
    group: undefined,
    title: route.split("/").at(-1)?.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()) ?? "Workspace",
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

  const handleLogout = () => {
    router.push(`/${schoolSlug}/logout`);
  };

  return (
    <header className="border-b border-border bg-card/95 pt-[env(safe-area-inset-top)] shadow-[0_1px_0_rgb(11_18_32/0.06),0_8px_22px_-16px_rgb(11_18_32/0.24)] backdrop-blur-xl supports-[backdrop-filter]:bg-card/88">
      <div aria-hidden="true" className="h-[3px] w-full bg-gradient-to-r from-[#1E3BB5] via-[#2E54E4] to-[#1E3BB5] dark:from-[#6F95FF] dark:via-[#8AA9FF] dark:to-[#6F95FF]" />
      <div className="mx-auto flex min-h-[3.25rem] w-full max-w-[1920px] items-center justify-between gap-2 px-3 sm:min-h-14 sm:px-5 lg:px-7 2xl:px-10">
        {/* Workspace context */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Open main navigation"
            className="size-10 shrink-0 rounded-xl border border-border/70 bg-card/80 shadow-sm xl:hidden"
            onClick={onMenuClick}
          >
            <Menu className="size-5" />
          </Button>

          <div className="flex min-w-0 items-center gap-3">
            <div className="hidden size-9 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-secondary text-primary shadow-xs min-[420px]:flex">
              <Building2 className="size-4.5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex min-w-0 items-center gap-1 text-xs font-semibold text-muted-foreground">
                <span className="truncate text-primary">{school.name}</span>
                {pageContext.group ? (
                  <>
                    <ChevronRight className="hidden size-3 shrink-0 text-muted-foreground/60 sm:block" aria-hidden="true" />
                    <span className="hidden truncate sm:block">{pageContext.group}</span>
                  </>
                ) : null}
              </div>
              <p className="max-w-[46vw] truncate text-sm font-extrabold tracking-[-0.025em] text-foreground sm:max-w-[480px] sm:text-base">
                {pageTitle}
                {pageContext.detail && pageContext.detail.length <= 24 ? (
                  <span className="ml-1.5 hidden text-xs font-medium text-muted-foreground lg:inline">
                    / {pageContext.detail}
                  </span>
                ) : null}
              </p>
              <p className="hidden text-[11px] font-medium text-muted-foreground 2xl:block">{formatRole(role)} portal</p>
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          <GlobalSearch key={`${schoolSlug}:${membership.id}:${new Date(membership.updatedAt).getTime()}`} schoolSlug={schoolSlug} />

          <ThemeToggle />
          {isRouteAllowed(school, "notification-inbox") && (
            <NotificationMenu schoolSlug={schoolSlug} />
          )}

          <div className="mx-1 hidden h-7 w-px bg-border/80 sm:block md:mx-2" />

          {/* User menu */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Account menu for ${[user.firstName, user.lastName].filter(Boolean).join(" ") || "current user"}`}
                className="h-auto gap-2 rounded-xl px-1.5 py-1.5 hover:bg-muted/70 hover:shadow-sm sm:gap-3 sm:px-2"
              >
                <Avatar className="size-9 border border-border bg-muted">
                  <AvatarImage
                    src={user.imageUrl ?? undefined}
                    alt={`${user.firstName ?? "User"} profile`}
                  />
                  <AvatarFallback className="bg-primary text-xs font-bold text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>

                <div className="hidden min-w-0 text-left md:block">
                  <p className="max-w-40 truncate text-sm font-semibold text-foreground">
                    {user.firstName} {user.lastName}
                  </p>

                  <p className="max-w-40 truncate text-[11px] text-muted-foreground">
                    {formatRole(role)}
                  </p>
                </div>

                <ChevronDown className="hidden size-4 text-muted-foreground md:block" />
              </Button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="w-60 rounded-2xl p-2"
            >
              {/* User information */}
              <div className="px-3 py-2">
                <p className="truncate text-sm font-semibold text-foreground">
                  {user.firstName} {user.lastName}
                </p>

                <p className="truncate text-xs text-muted-foreground">
                  {formatRole(role)}
                </p>
              </div>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                className="cursor-pointer rounded-xl py-2.5"
                onClick={() => router.push(`/${schoolSlug}/user-guide`)}
              >
                <BookOpen className="mr-2 size-4" />
                User guide
              </DropdownMenuItem>

              {/* Profile */}
              {isRouteAllowed(school, "settings") && (
                <>
                  <DropdownMenuItem
                    className="cursor-pointer rounded-xl py-2.5"
                    onClick={() => router.push(`/${schoolSlug}/settings`)}
                  >
                    <User className="mr-2 size-4" />
                    Profile
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />
                </>
              )}

              <DropdownMenuItem
                className="cursor-pointer rounded-xl py-2.5"
                onClick={() => router.push("/choose-school")}
              >
                <Building2 className="mr-2 size-4" />
                Change school
              </DropdownMenuItem>

              <DropdownMenuItem
                className="cursor-pointer rounded-xl py-2.5"
                onClick={() => router.push(`/${schoolSlug}/switch-account`)}
              >
                <Repeat2 className="mr-2 size-4" />
                Switch account or role
              </DropdownMenuItem>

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
