"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import { usePathname } from "next/navigation";

import { WorkspaceConnectionBanner } from "./WorkspaceConnectionBanner";
import { AppHeader } from "./AppHeader";
import { AppSidebar } from "./AppSidebar";
import { MobileNavigationDock } from "./MobileNavigationDock";
import { WorkspaceEntryTransition } from "./WorkspaceEntryTransition";
import { useSchool } from "@/contexts/school-context";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";

type Props = {
  children: ReactNode;
};

export function AppShell({ children }: Props) {
  const pathname = usePathname();
  const { school } = useSchool();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const schoolLogo = school.logo
    ? `/api/v1/public/schools/${encodeURIComponent(school.slug)}/logo?v=${new Date(school.updatedAt).getTime()}`
    : null;

  if (/\/presentation\/?$/.test(pathname)) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-background">
      <a href="#workspace-main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:border focus:bg-card focus:p-3">Skip to workspace content</a>
      <WorkspaceEntryTransition
        schoolSlug={school.slug}
        schoolName={school.name}
        schoolLogo={schoolLogo}
      />
      <div className="flex min-h-screen">
        {/* ================================================================
            SIDEBAR
            ================================================================ */}

        <div className="hidden print:hidden xl:block">
          <AppSidebar />
        </div>

        <Sheet
          open={mobileNavigationOpen}
          onOpenChange={setMobileNavigationOpen}
        >
          <SheetContent
            side="left"
            className="w-[min(92vw,340px)] gap-0 border-0 bg-transparent p-0 xl:hidden [&_[data-slot=sheet-close]]:right-3 [&_[data-slot=sheet-close]]:top-3 [&_[data-slot=sheet-close]]:z-[60] [&_[data-slot=sheet-close]]:bg-background/95 [&_[data-slot=sheet-close]]:shadow-sm"
          >
            <SheetTitle className="sr-only">Main navigation</SheetTitle>
            <SheetDescription className="sr-only">
              Navigate to another area of the SchoolDB workspace.
            </SheetDescription>
            <AppSidebar
              mobile
              onNavigate={() => setMobileNavigationOpen(false)}
            />
          </SheetContent>
        </Sheet>

        {/* ================================================================
            MAIN APPLICATION AREA
            ================================================================ */}

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="print:hidden">
            <AppHeader
              onMenuClick={() => setMobileNavigationOpen(true)}
            />
          </div>

          <WorkspaceConnectionBanner />
          <main id="workspace-main" tabIndex={-1} className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-[1920px] px-3 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] print:max-w-none print:p-0 sm:px-4 sm:pt-4 sm:pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-5 xl:px-6 xl:py-4 2xl:px-8">
              {children}
            </div>
          </main>
        </div>
      </div>
      <MobileNavigationDock onMore={() => setMobileNavigationOpen(true)} />
    </div>
  );
}
