"use client";

import Link, { useLinkStatus } from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { navigation } from "@/lib/navigation";
import { isRouteAllowed } from "@/lib/route-access";
import { isAdmissionsOnlySchool } from "@/lib/route-access";
import { isMemberRouteAllowed } from "@/lib/navigation-access";
import { cn } from "@/lib/utils";
import { isTeacherRouteAllowed } from "@/lib/teacher-access";

const STORAGE_KEY = "schooldb-sidebar-collapsed";

// One selection treatment for all workspace navigation, including standalone links.
const ACTIVE_NAV_CLASS = "bg-indigo-50/90 text-indigo-700 font-semibold shadow-[inset_0_0_0_1px_rgba(99,102,241,0.16)] dark:bg-indigo-500/15 dark:text-indigo-200 dark:shadow-[inset_0_0_0_1px_rgba(129,140,248,0.22)]";
const ACTIVE_NAV_ICON_CLASS = "text-indigo-600 dark:text-indigo-300";
const ACTIVE_NAV_INDICATOR_CLASS = "bg-indigo-600 dark:bg-indigo-400";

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
  return pending ? <LoaderCircle aria-label="Loading page" className="ml-auto size-3.5 shrink-0 animate-spin text-indigo-600 dark:text-indigo-300" /> : null;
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
  const [searchQuery, setSearchQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const schoolLogo = school.logo
    ? `/api/v1/public/schools/${encodeURIComponent(school.slug)}/logo?v=${new Date(school.updatedAt).getTime()}`
    : null;
  const userName = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
  const initials = `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}` || "U";
  const roleLabel = role.toLowerCase().replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

  const canViewQueries = isRouteAllowed(school, "queries") && isMemberRouteAllowed(membership, "queries");
  const onQueryPage = pathname === `/${school.slug}/queries` || pathname.startsWith(`/${school.slug}/queries/`);
  const schoolSlug = school.slug;
  const userId = user.id;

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
      if (event.key.toLowerCase() !== "k" || (!event.metaKey && !event.ctrlKey) || !event.shiftKey) {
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
        "z-50 h-dvh shrink-0",
        "transition-[width] duration-300 ease-out",
        mobile
          ? "w-full p-0 [padding-top:env(safe-area-inset-top)] [padding-bottom:env(safe-area-inset-bottom)]"
          : ["sticky top-0 p-3", collapsed ? "w-[82px]" : "w-[254px]"],
      )}
    >
      <div
        className={cn(
          "flex h-full flex-col overflow-hidden",
          mobile ? "rounded-none" : "rounded-[20px]",
          "border border-sidebar-border",
          "bg-sidebar",
          "shadow-sm",
        )}
      >
        {/* ==================================================================
            SCHOOL BRAND
            ================================================================== */}

        <div
          className={cn(
            "shrink-0 border-b border-sidebar-border p-3",
            collapsed && "px-2",
            mobile && "pr-12",
          )}
        >
          <Link
            href={`/${school.slug}`}
            onClick={handleNavigation}
            className={cn(
              "group flex min-w-0 items-center rounded-xl border border-sidebar-border bg-sidebar-accent/55 shadow-[0_1px_2px_rgb(15_23_42_/_0.04)] transition-colors hover:bg-sidebar-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40",
              collapsed ? "justify-center p-2" : "gap-2.5 p-2.5",
            )}
          >
            <SchoolLogo
              src={schoolLogo}
              schoolName={school.name}
              priority
              sizes="40px"
              className="size-10 shrink-0 rounded-xl shadow-[0_7px_18px_rgba(79,70,229,.14)] transition group-hover:scale-[1.03]"
            />
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p
                  title={school.name}
                  className="line-clamp-2 break-words text-[13.5px] font-extrabold leading-[1.15] tracking-[-0.02em] text-slate-900 dark:text-slate-100"
                >
                  {school.name}
                </p>
                <div className="mt-1.5 flex min-w-0 items-center gap-1">
                  <Image
                    src="/schooldb-app-logo.png"
                    alt=""
                    width={13}
                    height={13}
                    className="size-3 shrink-0 rounded-[3px] object-cover opacity-80"
                  />
                  <span className="whitespace-nowrap text-[9px] font-medium tracking-[0.02em] text-slate-400 dark:text-slate-400">
                    Powered by <span className="font-bold text-slate-600 dark:text-slate-300">{isAdmissionsOnlySchool(school)?"SchoolDB Admissions":"SchoolDB"}</span>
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
                "border border-slate-200 dark:border-slate-800",
                "bg-slate-50/60 dark:bg-slate-900/55",
                "px-3",
                "text-[11px]",
                "text-slate-400",
                "transition-all duration-200",
                "hover:border-indigo-200",
                "hover:bg-white dark:hover:bg-slate-900",
                "hover:text-slate-600",
              )}
            >
              <Search className="size-3.5 text-slate-400 transition-colors group-hover:text-indigo-500 dark:text-slate-500 dark:group-hover:text-indigo-400" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search navigation..."
                aria-label="Search navigation"
                className="h-full min-w-0 flex-1 bg-transparent text-slate-700 outline-none placeholder:text-slate-400 dark:text-slate-200 dark:placeholder:text-slate-500 [&::-webkit-search-cancel-button]:hidden"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    searchInputRef.current?.focus();
                  }}
                  className="rounded-md p-1 text-slate-400 transition hover:bg-white hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  aria-label="Clear navigation search"
                >
                  <X className="size-3.5" />
                </button>
              ) : (
                <kbd
                  className={cn(
                    "rounded-md",
                    "border border-slate-200 dark:border-slate-700",
                    "bg-white dark:bg-slate-900",
                    "px-1.5 py-0.5",
                    "text-[9px]",
                    "text-slate-400",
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
          className={cn(
            "flex-1 overscroll-contain overflow-y-auto py-3 sm:py-4",
            "[scrollbar-width:thin]",
            "[scrollbar-color:rgba(100,116,139,0.15)_transparent]",
            collapsed ? "px-2" : "px-3",
          )}
        >
          {!collapsed && (
            <p className="mb-2 px-3 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-400">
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
                                "text-slate-400",
                                "hover:bg-slate-50 dark:hover:bg-slate-900/70",
                                "hover:text-indigo-600",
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
                        "group flex w-full items-center gap-3",
                        "rounded-xl px-3 py-2.5",
                        "text-[13px] font-medium",
                        "transition-all duration-200",
                        childIsActive
                          ? ACTIVE_NAV_CLASS
                          : [
                              "text-slate-600 dark:text-slate-300",
                              "hover:bg-slate-50 dark:hover:bg-slate-900/70",
                              "hover:text-slate-900 dark:hover:text-slate-100",
                            ],
                      )}
                    >
                      <item.icon
                        className={cn(
                          "size-[17px] shrink-0",
                          childIsActive
                            ? ACTIVE_NAV_ICON_CLASS
                            : "text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-200",
                        )}
                        strokeWidth={2}
                      />

                      <span className="flex-1 text-left">{item.title}</span>

                      <ChevronDown
                        className={cn(
                          "size-3.5 text-slate-300",
                          "transition-transform duration-200",
                          isOpen && "rotate-180 text-indigo-400",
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
                        <div className="ml-[21px] border-l border-sidebar-border pl-3 pt-1">
                          <div className="space-y-0.5">
                            {item.children!.map((child) => {
                              const href = `/${school.slug}/${child.href}`;

                              const active = isRouteActive(
                                pathname,
                                href,
                                child.exact,
                              );

                              return (
                                <Link
                                  key={child.title}
                                  href={href}
                                  aria-current={active ? "page" : undefined}
                                  onClick={handleNavigation}
                                  className={cn(
                                    "group relative flex items-center gap-2.5",
                                    "rounded-lg px-3 py-2.5",
                                    "text-[12px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40",
                                    "transition-all duration-200",
                                    active
                                      ? ACTIVE_NAV_CLASS
                                      : [
                                          "text-slate-500 dark:text-slate-400",
                                          "hover:bg-slate-50 dark:hover:bg-slate-900/70",
                                          "hover:text-slate-800 dark:hover:text-slate-100",
                                        ],
                                  )}
                                >
                                  {active && (
                                    <span className="absolute -left-[13px] top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-indigo-600 dark:bg-indigo-400" />
                                  )}

                                  <span
                                    className={cn(
                                      "size-1.5 shrink-0 rounded-full transition-all duration-200",
                                      active
                                        ? "bg-indigo-500 shadow-[0_0_7px_rgba(99,102,241,0.45)]"
                                        : "bg-slate-300 group-hover:bg-slate-400 dark:bg-slate-700 dark:group-hover:bg-slate-500",
                                    )}
                                  />

                                  <span className="truncate">
                                    {child.title}
                                  </span>

                                  <PendingNavIndicator />
                                  {child.href === "queries" && unreadQueries > 0 && (
                                    <span className="ml-auto min-w-5 rounded-full bg-rose-100 px-1.5 py-0.5 text-center text-[10px] font-bold text-rose-700 dark:bg-rose-500/15 dark:text-rose-300">
                                      {unreadQueries > 99 ? "99+" : unreadQueries}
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
                      aria-current={active ? "page" : undefined}
                      onClick={handleNavigation}
                      className={cn(
                        "flex size-11 w-full items-center justify-center",
                        "rounded-xl",
                        "transition-all duration-200",
                        active
                          ? ACTIVE_NAV_CLASS
                          : [
                              "text-slate-400",
                              "hover:bg-slate-50 dark:hover:bg-slate-900/70",
                              "hover:text-indigo-600",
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
                <Link
                  key={item.title}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  onClick={handleNavigation}
                  className={cn(
                    "group relative flex items-center gap-3",
                    "rounded-xl px-3 py-2.5",
                    "text-[13px] font-medium",
                    "transition-all duration-200",
                    active
                      ? ACTIVE_NAV_CLASS
                      : [
                          "text-slate-600 dark:text-slate-300",
                          "hover:bg-slate-50 dark:hover:bg-slate-900/70",
                          "hover:text-slate-900 dark:hover:text-slate-100",
                        ],
                  )}
                >
                  {active && (
                    <span aria-hidden="true" className={cn("absolute -left-1 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-full", ACTIVE_NAV_INDICATOR_CLASS)} />
                  )}

                  <item.icon
                    className={cn(
                      "size-[17px] shrink-0",
                      active
                        ? ACTIVE_NAV_ICON_CLASS
                        : "text-slate-400 group-hover:text-slate-600 dark:text-slate-400 dark:group-hover:text-slate-200",
                    )}
                    strokeWidth={2}
                  />

                  <span>{item.title}</span>
                  <PendingNavIndicator />

                  {active && (
                    <span aria-hidden="true" className={cn("ml-auto size-1.5 shrink-0 rounded-full", ACTIVE_NAV_INDICATOR_CLASS)} />
                  )}
                </Link>
              );
            })}
            {!filteredNavigation.length && !collapsed && (
              <div className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center dark:border-slate-800">
                <Search className="mx-auto size-5 text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-600">
                  No navigation found
                </p>
                <p className="mt-1 text-[10px] text-slate-400">
                  Try another page or feature name.
                </p>
              </div>
            )}
          </div>
        </nav>

        {/* ==================================================================
            SYSTEM STATUS
            ================================================================== */}

        {!collapsed && (
          <div className="px-3 pb-2">
            <div
              className={cn(
                "flex items-center gap-2",
                "rounded-lg px-3 py-2",
                "border border-emerald-100 dark:border-emerald-500/20",
                "bg-emerald-50/70 dark:bg-emerald-500/10",
              )}
              role="status"
            >
              <span className="size-1.5 rounded-full bg-emerald-500" />

              <span className="text-[10px] font-medium text-emerald-700/70 dark:text-emerald-300/80">
                Workspace online
              </span>
            </div>
          </div>
        )}

        {/* ==================================================================
            FOOTER
            ================================================================== */}

        <div className="border-t border-sidebar-border p-3">
          {!collapsed && (isRouteAllowed(school, "settings") || !mobile) && (
            <div className="mb-2 flex gap-1">
              {isRouteAllowed(school, "settings") && (
                <Link
                  href={`/${school.slug}/settings`}
                  aria-current={settingsActive ? "page" : undefined}
                  onClick={handleNavigation}
                  className={cn(
                    "flex flex-1 items-center gap-2",
                    "rounded-lg px-2.5 py-2",
                    "text-[11px]",
                    "transition-all duration-200",
                    settingsActive ? ACTIVE_NAV_CLASS : [
                      "text-slate-500 dark:text-slate-400",
                      "hover:bg-slate-50 dark:hover:bg-slate-900/70",
                      "hover:text-slate-800 dark:hover:text-slate-100",
                    ],
                  )}
                >
                  <Settings className={cn("size-3.5", settingsActive && ACTIVE_NAV_ICON_CLASS)} />
                  Settings
                  <PendingNavIndicator />
                  {settingsActive && <span aria-hidden="true" className={cn("ml-auto size-1.5 rounded-full", ACTIVE_NAV_INDICATOR_CLASS)} />}
                </Link>
              )}

              {!mobile && (
                <button
                  type="button"
                  onClick={toggleSidebar}
                  className={cn(
                    "flex items-center justify-center",
                    "rounded-lg px-2.5",
                    "text-slate-400",
                    "transition-all duration-200",
                    "hover:bg-slate-50 dark:hover:bg-slate-900/70",
                    "hover:text-indigo-600",
                    !isRouteAllowed(school, "settings") && "flex-1 py-2",
                  )}
                  title="Collapse sidebar"
                >
                  <PanelLeftClose className="size-4" />
                </button>
              )}
            </div>
          )}

          {collapsed && (
            <button
              type="button"
              onClick={toggleSidebar}
              className={cn(
                "mb-2 flex size-11 w-full items-center justify-center",
                "rounded-xl",
                "text-slate-400",
                "transition-all duration-200",
                "hover:bg-slate-50 dark:hover:bg-slate-900/70",
                "hover:text-indigo-600",
              )}
              title="Expand sidebar"
            >
              <PanelLeftOpen className="size-4" />
            </button>
          )}

          {/* Signed-in user */}
          <div
            className={cn(
              "flex items-center rounded-xl",
              "border border-slate-200 dark:border-slate-800",
              "bg-slate-50/60 dark:bg-slate-900/70",
              "transition-colors duration-200",
              "hover:bg-slate-50 dark:hover:bg-slate-900/75",
              collapsed ? "justify-center p-2" : "gap-3 px-2.5 py-2.5",
            )}
          >
            <Avatar className="size-8 shrink-0 border border-indigo-100 shadow-sm dark:border-indigo-500/20">
              <AvatarImage src={user.imageUrl ?? undefined} alt={`${userName} profile`} />
              <AvatarFallback className="bg-indigo-50 text-[10px] font-extrabold text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300">{initials}</AvatarFallback>
            </Avatar>

            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                  {userName}
                </p>

                <p className="truncate text-[10px] text-slate-400 dark:text-slate-400">
                  {roleLabel}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
