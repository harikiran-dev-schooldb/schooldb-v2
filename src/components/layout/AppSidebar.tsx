"use client";

import Link, { useLinkStatus } from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ArrowLeftRight,
  ChevronDown,
  LoaderCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  X,
} from "lucide-react";

import { useSchool } from "@/contexts/school-context";
import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { navigation } from "@/lib/navigation";
import { isRouteAllowed, isAdmissionsOnlySchool } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { cn } from "@/lib/utils";
import { isTeacherRouteAllowed } from "@/lib/teacher-access";

const STORAGE_KEY = "schooldb-sidebar-collapsed";

// Refined light-native active selection treatment aligned with AppHeader.
const ACTIVE_NAV_CLASS =
  "bg-primary/[0.10] text-primary font-semibold shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_20%,transparent)] dark:bg-primary/20";
const ACTIVE_NAV_ICON_CLASS = "text-primary";
const ACTIVE_NAV_INDICATOR_CLASS = "bg-primary";

/* ==========================================================================
   SIDEBAR PERSISTENCE
   ========================================================================== */

function subscribeToSidebarStorage(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange);
  window.addEventListener("schooldb-sidebar-change", onStoreChange);

  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener("schooldb-sidebar-change", onStoreChange);
  };
}

function getSidebarSnapshot() {
  return window.localStorage.getItem(STORAGE_KEY) === "true";
}

function getSidebarServerSnapshot() {
  return false;
}

function useSidebarCollapsed() {
  return useSyncExternalStore(
    subscribeToSidebarStorage,
    getSidebarSnapshot,
    getSidebarServerSnapshot,
  );
}

function setSidebarCollapsed(collapsed: boolean) {
  window.localStorage.setItem(STORAGE_KEY, String(collapsed));
  window.dispatchEvent(new Event("schooldb-sidebar-change"));
}

/* ==========================================================================
   ROUTE HELPERS
   ========================================================================== */

function PendingNavIndicator() {
  const { pending } = useLinkStatus();
  return pending ? <LoaderCircle aria-label="Loading page" className="ml-auto size-3.5 shrink-0 animate-spin opacity-90" /> : null;
}

function isRouteActive(pathname: string, href: string, exact = false) {
  return pathname === href || (!exact && pathname.startsWith(`${href}/`));
}

/* ==========================================================================
   COMPONENT
   ========================================================================== */

type Props = {
  mobile?: boolean;
  onNavigate?: () => void;
};

export function AppSidebar({ mobile = false, onNavigate }: Props) {
  const pathname = usePathname();
  const { school, membership, role, teacherAccess, user } = useSchool();

  const storedCollapsed = useSidebarCollapsed();
  const collapsed = mobile ? false : storedCollapsed;

  const [menuOverride, setMenuOverride] = useState<{ pathname: string; title: string | null } | null>(null);
  const [unreadQueries, setUnreadQueries] = useState(0);
  const [pendingPrivacy, setPendingPrivacy] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const schoolLogo = school.logo
    ? `/api/v1/public/schools/${encodeURIComponent(school.slug)}/logo?v=${new Date(school.updatedAt).getTime()}`
    : null;

  const canViewQueries = isRouteAllowed(school, "queries") && isMemberRouteAllowed(membership, "queries");
  const canViewPrivacy = isRouteAllowed(school, "privacy-security") && isMemberRouteAllowed(membership, "privacy-security");
  const onQueryPage = pathname === `/${school.slug}/queries` || pathname.startsWith(`/${school.slug}/queries/`);
  const onPrivacyPage = pathname === `/${school.slug}/privacy-security` || pathname.startsWith(`/${school.slug}/privacy-security/`);
  const schoolSlug = school.slug;
  const userId = user.id;

  useEffect(() => {
    if (!canViewPrivacy) return;

    const controller = new AbortController();

    const refresh = () => fetch(`/api/v1/privacy/pending-count?schoolSlug=${encodeURIComponent(schoolSlug)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { count?: number } | null) => {
        if (typeof data?.count === "number") setPendingPrivacy(data.count);
      })
      .catch(() => undefined);

    void refresh();
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    const interval = window.setInterval(onVisible, 60_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [schoolSlug, userId, canViewPrivacy, onPrivacyPage]);

  useEffect(() => {
    if (!canViewQueries) return;

    const controller = new AbortController();

    const refresh = () => fetch(`/api/v1/support/tickets/unread?schoolSlug=${encodeURIComponent(schoolSlug)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { count?: number } | null) => {
        if (typeof data?.count === "number") setUnreadQueries(data.count);
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          console.error("Unable to load unread query count", error);
        }
      });

    void refresh();
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    const interval = window.setInterval(onVisible, 60_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [schoolSlug, userId, canViewQueries, onQueryPage]);

  const visibleNavigation = useMemo(() => {
    const routeAccess = {
      routeAccessRestricted: school.routeAccessRestricted,
      allowedRoutes: school.allowedRoutes,
    };
    const memberAccess = {
      role,
      customPermissionsEnabled: membership.customPermissionsEnabled,
      permissions: membership.permissions,
    };
    const roleNavigation = navigation.flatMap((item) => {
        if (!item.children) {
          return isMemberRouteAllowed(memberAccess, item.href) &&
            (role !== "TEACHER" || isTeacherRouteAllowed(teacherAccess, item.href))
            ? [item]
            : [];
        }

        const children = item.children.filter(
          (child) =>
            isMemberRouteAllowed(memberAccess, child.href) &&
            (role !== "TEACHER" || isTeacherRouteAllowed(teacherAccess, child.href)),
        );
        return children.length ? [{ ...item, children }] : [];
      });

    return roleNavigation.flatMap((item) => {
      if (!item.children) {
        return isRouteAllowed(routeAccess, item.href) ? [item] : [];
      }

      const children = item.children.filter((child) =>
        isRouteAllowed(routeAccess, child.href),
      );
      return children.length ? [{ ...item, children }] : [];
    });
  }, [membership.customPermissionsEnabled, membership.permissions, role, school.allowedRoutes, school.routeAccessRestricted, teacherAccess]);

  const normalizedSearch = searchQuery.trim().toLowerCase();
  const filteredNavigation = useMemo(() => {
    if (!normalizedSearch) return visibleNavigation;

    return visibleNavigation.flatMap((item) => {
      if (item.title.toLowerCase().includes(normalizedSearch)) return [item];
      if (!item.children?.length) return [];

      const children = item.children.filter((child) =>
        child.title.toLowerCase().includes(normalizedSearch),
      );
      return children.length ? [{ ...item, children }] : [];
    });
  }, [normalizedSearch, visibleNavigation]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key?.toLowerCase() !== "k" || (!event.metaKey && !event.ctrlKey) || !event.shiftKey) {
        return;
      }
      event.preventDefault();
      if (collapsed) setSidebarCollapsed(false);
      window.setTimeout(() => searchInputRef.current?.focus(), 0);
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, [collapsed]);

  function toggleSidebar() {
    setSidebarCollapsed(!collapsed);
  }

  function toggleMenu(title: string, isOpen: boolean) {
    setMenuOverride({ pathname, title: isOpen ? null : title });
  }

  function handleNavigation() {
    setSearchQuery("");
    onNavigate?.();
  }

  const settingsActive = isRouteActive(pathname, `/${school.slug}/settings`);

  const activeParents = useMemo(() => {
    const active = new Set<string>();

    for (const item of visibleNavigation) {
      if (!item.children?.length) {
        continue;
      }

      const hasActiveChild = item.children.some((child) => {
        const href = `/${school.slug}/${child.href}`;

        return isRouteActive(pathname, href, child.exact);
      });

      if (hasActiveChild) {
        active.add(item.title);
      }
    }

    return active;
  }, [pathname, school.slug, visibleNavigation]);

  return (
    <aside
      className={cn(
        "z-50 h-dvh shrink-0 [&_a:focus-visible]:outline-none [&_a:focus-visible]:ring-2 [&_a:focus-visible]:ring-inset [&_a:focus-visible]:ring-primary/35 [&_button:focus-visible]:outline-none [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-inset [&_button:focus-visible]:ring-primary/35",
        "transition-[width] duration-300 ease-out",
        mobile
          ? "w-full p-0 [padding-top:env(safe-area-inset-top)] [padding-bottom:env(safe-area-inset-bottom)]"
          : ["sticky top-0 p-3", collapsed ? "w-[82px]" : "w-[276px]"],
      )}
    >
      <div
        className={cn(
          "relative flex h-full flex-col overflow-hidden",
          mobile ? "rounded-none" : "rounded-2xl",
          "border border-sidebar-border/80",
          "bg-sidebar/92 text-sidebar-foreground backdrop-blur-2xl",
          "shadow-[0_1px_2px_rgb(11_18_32/0.05),0_12px_30px_-18px_rgb(11_18_32/0.16),inset_0_1px_0_rgb(255_255_255/0.85)] dark:shadow-[0_1px_2px_rgb(0_0_0/0.35),0_14px_30px_-18px_rgb(0_0_0/0.55),inset_0_1px_0_rgb(255_255_255/0.06)]",
        )}
      >
        {/* Subtle top hairline gradient matching AppHeader */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-primary/55 to-transparent"
        />

        {/* ==================================================================
            SCHOOL BRAND
            ================================================================== */}

        <div
          className={cn(
            "shrink-0 border-b border-sidebar-border/75 p-3",
            collapsed && "px-2",
            mobile && "pr-12",
          )}
        >
          <Link
            href={`/${school.slug}`}
            onClick={handleNavigation}
            className={cn(
              "group flex min-w-0 items-center rounded-xl border border-border/70 bg-gradient-to-br from-primary/[0.06] via-card/80 to-card shadow-[0_1px_3px_rgb(15_23_42/0.04)] transition-all hover:border-primary/30 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
              collapsed ? "justify-center p-1.5" : "gap-2.5 p-2.5",
            )}
          >
            <div className="relative shrink-0">
              <SchoolLogo
                src={schoolLogo}
                schoolName={school.name}
                priority
                sizes="40px"
                className="size-9 shrink-0 rounded-xl shadow-[0_6px_14px_color-mix(in_srgb,var(--primary)_14%,transparent)] transition group-hover:scale-[1.03]"
              />
              <span
                title="Workspace online"
                className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-card"
              />
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p
                  title={school.name}
                  className="line-clamp-2 break-words text-[13px] font-bold leading-[1.2] tracking-[-0.015em] text-sidebar-foreground"
                >
                  {school.name}
                </p>
                <div className="mt-1 flex min-w-0 items-center gap-1.5">
                  <Image
                    src="/schooldb-app-logo.png"
                    alt=""
                    width={12}
                    height={12}
                    className="size-3 shrink-0 rounded-[3px] object-cover opacity-90"
                  />
                  <span className="truncate text-[10.5px] font-medium tracking-[0.01em] text-muted-foreground">
                    {isAdmissionsOnlySchool(school) ? "SchoolDB Admissions" : "SchoolDB"}
                  </span>
                  <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-1.5 py-0.5 text-[9.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Online
                  </span>
                </div>
              </div>
            )}
          </Link>
        </div>

        {/* ==================================================================
            SEARCH
            ================================================================== */}

        {!collapsed && (
          <div className="px-3 pt-3">
            <div
              className={cn(
                "group flex h-9 w-full items-center gap-2",
                "rounded-lg",
                "border border-sidebar-border",
                "bg-muted/55",
                "px-3",
                "text-[11px]",
                "text-muted-foreground",
                "transition-all duration-200",
                "hover:border-primary/30",
                "hover:bg-card",
              )}
            >
              <Search className="size-3.5 text-muted-foreground transition-colors group-hover:text-primary" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search navigation..."
                aria-label="Search navigation"
                className="h-full min-w-0 flex-1 bg-transparent text-sidebar-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    searchInputRef.current?.focus();
                  }}
                  className="rounded-md p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                  aria-label="Clear navigation search"
                >
                  <X className="size-3.5" />
                </button>
              ) : (
                <kbd
                  className={cn(
                    "rounded-md",
                    "border border-sidebar-border",
                    "bg-card",
                    "px-1.5 py-0.5",
                    "text-[11px]",
                    "text-muted-foreground",
                  )}
                >
                  ⇧⌘K
                </kbd>
              )}
            </div>
          </div>
        )}

        {/* ==================================================================
            NAVIGATION
            ================================================================== */}

        <nav
          aria-label="Main workspace navigation"
          className={cn(
            "min-h-0 flex-1 overscroll-contain overflow-y-auto pt-3 pb-5 sm:pt-4",
            "[scrollbar-width:thin]",
            "[scrollbar-color:rgba(100,116,139,0.15)_transparent]",
            collapsed ? "px-2" : "px-3",
          )}
        >
          {!collapsed && (
            <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-400">
              {normalizedSearch ? "Search results" : "Workspace"}
            </p>
          )}

          <div className="space-y-1">
            {filteredNavigation.map((item) => {
              const hasChildren = Boolean(item.children?.length);

              /* ============================================================
                 PARENT WITH CHILDREN
                 ============================================================ */

              if (hasChildren) {
                const childIsActive = item.children!.some((child) => {
                  const href = `/${school.slug}/${child.href}`;

                  return isRouteActive(pathname, href, child.exact);
                });

                const isOpen =
                  Boolean(normalizedSearch) ||
                  (menuOverride?.pathname === pathname ? menuOverride.title === item.title : activeParents.has(item.title));

                /* ----------------------------------------------------------
                   COLLAPSED
                   ---------------------------------------------------------- */

                if (collapsed) {
                  return (
                    <div key={item.title} className="group relative">
                      <button
                        type="button"
                        onClick={() => {
                          setSidebarCollapsed(false);

                          setMenuOverride({ pathname, title: item.title });
                        }}
                        className={cn(
                          "flex size-11 w-full items-center justify-center",
                          "rounded-xl",
                          "transition-all duration-200",
                          childIsActive
                            ? ACTIVE_NAV_CLASS
                            : [
                                "text-muted-foreground",
                                "hover:bg-muted/70",
                                "hover:text-primary",
                              ],
                        )}
                        aria-label={`Open ${item.title}`}
                      >
                        <item.icon className="size-[18px]" strokeWidth={2} />
                      </button>

                      <div
                        className={cn(
                          "pointer-events-none absolute left-full top-1/2 z-[100]",
                          "ml-3 -translate-y-1/2 whitespace-nowrap",
                          "rounded-lg",
                          "border border-slate-200 dark:border-slate-700",
                          "bg-white dark:bg-slate-900",
                          "px-3 py-2",
                          "text-xs font-medium text-slate-800 dark:text-slate-100",
                          "opacity-0 shadow-xl",
                          "transition-opacity duration-150",
                          "group-hover:opacity-100",
                        )}
                      >
                        {item.title}
                      </div>
                    </div>
                  );
                }

                /* ----------------------------------------------------------
                   EXPANDED
                   ---------------------------------------------------------- */

                return (
                  <div key={item.title}>
                    <button
                      type="button"
                      onClick={() => toggleMenu(item.title, isOpen)}
                      aria-expanded={isOpen}
                      className={cn(
                        "group flex min-h-11 w-full items-center gap-3 xl:min-h-0",
                        "rounded-xl px-3 py-2",
                        "text-[13px] font-medium",
                        "transition-all duration-150",
                        childIsActive
                          ? ACTIVE_NAV_CLASS
                          : [
                              "text-slate-700 dark:text-slate-300",
                              "hover:bg-muted/85",
                              "hover:text-sidebar-foreground",
                            ],
                      )}
                    >
                      <item.icon
                        className={cn(
                          "size-[17px] shrink-0",
                          childIsActive
                            ? ACTIVE_NAV_ICON_CLASS
                            : "text-muted-foreground group-hover:text-primary",
                        )}
                        strokeWidth={2}
                      />

                      <span className="flex-1 text-left">{item.title}</span>

                      <ChevronDown
                        className={cn(
                          "size-3.5 text-muted-foreground",
                          "transition-transform duration-200",
                          isOpen && "rotate-180 text-primary",
                        )}
                      />
                    </button>

                    {/* Children */}
                    <div
                      className={cn(
                        "grid transition-[grid-template-rows,opacity] duration-200",
                        isOpen
                          ? "grid-rows-[1fr] opacity-100"
                          : "grid-rows-[0fr] opacity-0",
                      )}
                    >
                      <div className="min-h-0 overflow-hidden">
                        <div className="ml-4 border-l border-sidebar-border pl-2.5 pt-1">
                          <div className="space-y-0.5">
                            {item.children!.map((child) => {
                              const href = `/${school.slug}/${child.href}`;
                              const matches = isRouteActive(
                                pathname,
                                href,
                                child.exact,
                              );
                              const hasLongerMatch = matches && item.children!.some((sibling) => {
                                if (sibling.href === child.href) return false;
                                const siblingHref = `/${school.slug}/${sibling.href}`;
                                return (
                                  siblingHref.length > href.length &&
                                  isRouteActive(pathname, siblingHref, sibling.exact)
                                );
                              });
                              const active = matches && !hasLongerMatch;

                              return (
                                <Link
                                  key={child.title}
                                  href={href}
                                  title={child.title}
                                  aria-current={active ? "page" : undefined}
                                  onClick={handleNavigation}
                                  className={cn(
                                    "group relative flex min-h-11 items-center gap-2 xl:min-h-0",
                                    "rounded-lg px-2.5 py-2",
                                    "text-[12px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-primary/40",
                                    "transition-all duration-150",
                                    active
                                      ? ACTIVE_NAV_CLASS
                                      : [
                                          "text-slate-600 dark:text-slate-400",
                                          "hover:bg-secondary/60",
                                          "hover:text-secondary-foreground",
                                        ],
                                  )}
                                >
                                  {active && (
                                    <span className={cn("absolute -left-[13px] top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full", ACTIVE_NAV_INDICATOR_CLASS)} />
                                  )}

                                  <span
                                    className={cn(
                                      "size-1.5 shrink-0 rounded-full transition-all duration-200",
                                      active
                                        ? "bg-primary shadow-[0_0_6px_color-mix(in_srgb,var(--primary)_35%,transparent)]"
                                        : "bg-slate-400 group-hover:bg-primary dark:bg-slate-600 dark:group-hover:bg-primary",
                                    )}
                                  />

                                  <span className="leading-snug">
                                    {child.title}
                                  </span>

                                  <PendingNavIndicator />
                                  {child.href === "queries" && unreadQueries > 0 && (
                                    <span className="ml-auto min-w-5 rounded-full bg-rose-500/12 px-1.5 py-0.5 text-center text-[11px] font-bold text-rose-700 ring-1 ring-inset ring-rose-500/20 dark:text-rose-300">
                                      {unreadQueries > 99 ? "99+" : unreadQueries}
                                    </span>
                                  )}
                                  {child.href === "privacy-security" && pendingPrivacy > 0 && (
                                    <span className="ml-auto min-w-5 rounded-full bg-amber-500/15 px-1.5 py-0.5 text-center text-[11px] font-bold text-amber-700 ring-1 ring-inset ring-amber-500/25 dark:text-amber-300">
                                      {pendingPrivacy > 99 ? "99+" : pendingPrivacy}
                                    </span>
                                  )}
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              }

              /* ============================================================
                 SINGLE NAVIGATION ITEM
                 ============================================================ */

              const href = `/${school.slug}/${item.href}`;

              const active = isRouteActive(pathname, href);

              /* ----------------------------------------------------------
                 COLLAPSED
                 ---------------------------------------------------------- */

              if (collapsed) {
                return (
                  <div key={item.title} className="group relative">
                    <Link
                      href={href}
                      aria-label={item.title}
                      aria-current={active ? "page" : undefined}
                      onClick={handleNavigation}
                      className={cn(
                        "flex size-11 w-full items-center justify-center",
                        "rounded-xl",
                        "transition-all duration-200",
                        active
                          ? ACTIVE_NAV_CLASS
                          : [
                              "text-muted-foreground",
                              "hover:bg-muted/70",
                              "hover:text-primary",
                            ],
                      )}
                    >
                      <item.icon className="size-[18px]" strokeWidth={2} />
                    </Link>

                    <div
                      className={cn(
                        "pointer-events-none absolute left-full top-1/2 z-[100]",
                        "ml-3 -translate-y-1/2 whitespace-nowrap",
                        "rounded-lg",
                        "border border-border",
                        "bg-popover",
                        "px-3 py-2",
                        "text-xs font-medium text-popover-foreground",
                        "opacity-0 shadow-xl",
                        "transition-opacity duration-150",
                        "group-hover:opacity-100",
                      )}
                    >
                      {item.title}
                    </div>
                  </div>
                );
              }

              /* ----------------------------------------------------------
                 EXPANDED
                 ---------------------------------------------------------- */

              return (
                <Link
                  key={item.title}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={handleNavigation}
                  className={cn(
                    "group relative flex min-h-11 items-center gap-3 xl:min-h-0",
                    "rounded-xl px-3 py-2",
                    "text-[13px] font-medium",
                    "transition-all duration-150",
                    active
                      ? ACTIVE_NAV_CLASS
                      : [
                          "text-slate-700 dark:text-slate-300",
                          "hover:bg-muted/85",
                          "hover:text-sidebar-foreground",
                        ],
                  )}
                >
                  <item.icon
                    className={cn(
                      "size-[17px] shrink-0",
                      active
                        ? ACTIVE_NAV_ICON_CLASS
                        : "text-muted-foreground group-hover:text-primary",
                    )}
                    strokeWidth={2}
                  />

                  <span>{item.title}</span>
                  <PendingNavIndicator />

                  {active && (
                    <span aria-hidden="true" className="ml-auto size-1.5 shrink-0 rounded-full bg-primary" />
                  )}
                </Link>
              );
            })}
            {!filteredNavigation.length && !collapsed && (
              <div className="rounded-xl border border-dashed border-sidebar-border px-3 py-6 text-center">
                <Search className="mx-auto size-5 text-muted-foreground" />
                <p className="mt-2 text-xs font-semibold text-sidebar-foreground">
                  No navigation found
                </p>
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Try another page or feature name.
                </p>
              </div>
            )}
          </div>
        </nav>

        {/* ==================================================================
            FOOTER
            ================================================================== */}

        <div className="shrink-0 border-t border-sidebar-border/75 bg-sidebar/80 p-2.5">
          {!collapsed ? (
            <div className="space-y-1.5">
              <div className="flex items-center gap-1">
                {isRouteAllowed(school, "settings") && (
                  <Link
                    href={`/${school.slug}/settings`}
                    aria-current={settingsActive ? "page" : undefined}
                    onClick={handleNavigation}
                    className={cn(
                      "flex min-h-10 flex-1 items-center gap-2 xl:min-h-0",
                      "rounded-xl px-2.5 py-2",
                      "text-xs font-medium",
                      "transition-all duration-150",
                      settingsActive
                        ? ACTIVE_NAV_CLASS
                        : [
                            "text-muted-foreground",
                            "hover:bg-muted/80",
                            "hover:text-sidebar-foreground",
                          ],
                    )}
                  >
                    <Settings className={cn("size-3.5", settingsActive && ACTIVE_NAV_ICON_CLASS)} />
                    Settings
                    <PendingNavIndicator />
                    {settingsActive && (
                      <span aria-hidden="true" className="ml-auto size-1.5 rounded-full bg-primary" />
                    )}
                  </Link>
                )}

                {!mobile && (
                  <button
                    type="button"
                    onClick={toggleSidebar}
                    className={cn(
                      "flex size-8 items-center justify-center",
                      "rounded-xl border border-transparent",
                      "text-muted-foreground",
                      "transition-all duration-150",
                      "hover:border-border/80 hover:bg-card hover:text-primary",
                      !isRouteAllowed(school, "settings") && "w-full flex-1",
                    )}
                    title="Collapse sidebar"
                    aria-label="Collapse sidebar"
                  >
                    <PanelLeftClose className="size-4" />
                  </button>
                )}
              </div>

              <Link
                href="/workspaces"
                onClick={handleNavigation}
                className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/75 px-2.5 py-2 text-xs font-medium text-muted-foreground transition-all hover:border-primary/30 hover:bg-card hover:text-foreground"
              >
                <span className="flex items-center gap-2 truncate">
                  <ArrowLeftRight className="size-3.5 shrink-0 text-primary" />
                  <span className="truncate">Switch workspace</span>
                </span>
              </Link>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              {isRouteAllowed(school, "settings") && (
                <Link
                  href={`/${school.slug}/settings`}
                  aria-label="Settings"
                  title="Settings"
                  onClick={handleNavigation}
                  className={cn(
                    "flex size-10 items-center justify-center rounded-xl transition-all",
                    settingsActive
                      ? ACTIVE_NAV_CLASS
                      : "text-muted-foreground hover:bg-muted/80 hover:text-primary",
                  )}
                >
                  <Settings className="size-4" />
                </Link>
              )}
              <Link
                href="/workspaces"
                aria-label="Switch workspace"
                title="Switch workspace"
                onClick={handleNavigation}
                className="flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-all hover:bg-muted/80 hover:text-primary"
              >
                <ArrowLeftRight className="size-4" />
              </Link>
              <button
                type="button"
                onClick={toggleSidebar}
                className="flex size-10 items-center justify-center rounded-xl text-muted-foreground transition-all hover:bg-muted/80 hover:text-primary"
                title="Expand sidebar"
                aria-label="Expand sidebar"
              >
                <PanelLeftOpen className="size-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
