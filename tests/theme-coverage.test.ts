import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";

function read(path: string) {
  return readFileSync(path, "utf8");
}

function pageFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) return pageFiles(path);
    return entry.name === "page.tsx" ? [path] : [];
  });
}

test("every web page inherits the application theme scope", () => {
  const pages = pageFiles("src/app");
  const rootLayout = read("src/app/layout.tsx");

  assert.ok(pages.length >= 170, `expected the full route set, found ${pages.length}`);
  assert.match(rootLayout, /<body className="schooldb-theme-scope /);
  assert.match(rootLayout, /ThemeProvider/);
  assert.match(rootLayout, /defaultTheme="light"/);
  assert.match(rootLayout, /enableSystem/);
  assert.match(read("src/components/theme/ThemeToggle.tsx"), /THEME_ORDER = \["light", "dark", "system"\]/);
  assert.match(read("src/components/theme/ThemeToggle.tsx"), /onClick=\{\(\) => setTheme\(next\)\}/);
  assert.match(read("src/components/ui/sonner.tsx"), /theme = "light"/);
  assert.match(rootLayout, /prefers-color-scheme: dark/);
});

test("legacy light utilities receive semantic dark-mode colors", () => {
  const css = read("src/app/globals.css");

  for (const selector of [
    ".dark .schooldb-theme-scope .bg-white",
    ".dark .schooldb-theme-scope .bg-slate-50",
    ".dark .schooldb-theme-scope .text-slate-950",
    ".dark .schooldb-theme-scope .text-slate-600",
    ".dark .schooldb-theme-scope .border-slate-200",
    ".dark .schooldb-theme-scope .hover\\:bg-slate-50:hover",
    ".dark .schooldb-theme-scope .from-white",
  ]) {
    assert.ok(css.includes(selector), `missing dark-mode bridge for ${selector}`);
  }

  assert.match(read("src/components/theme/ThemeToggle.tsx"), /aria-label=\{title\}/);
  assert.match(read("src/components/layout/AppHeader.tsx"), /ThemeToggle/);
  assert.match(read("src/components/self-service/SelfServiceHeader.tsx"), /ThemeToggle/);
  assert.match(read("src/components/ui/sonner.tsx"), /useTheme/);
});

test("printable school documents remain light in dark mode", () => {
  for (const path of [
    "src/features/exams/components/StudentYearlyPerformanceReport.tsx",
    "src/features/exams/components/StudentReportCardPage.tsx",
    "src/features/student-fees/components/FeeReceipt.tsx",
    "src/features/students/components/id-cards/StudentIdCard.tsx",
    "src/app/[schoolSlug]/(app)/students/[id]/certificates/[type]/page.tsx",
    "src/app/[schoolSlug]/(app)/admissions/[id]/print/page.tsx",
  ]) {
    assert.match(read(path), /theme-force-light/, `${path} must opt out of dark surfaces`);
  }

  const css = read("src/app/globals.css");
  assert.match(css, /@media print\s*\{[\s\S]*body \*\s*\{\s*visibility: hidden !important;\s*\}\s*[^{}]*\.yearly-performance-print,\s*\.yearly-performance-print \*[^{}]*\{\s*visibility: visible !important;/);
  assert.match(css, /\.schooldb-print-sheet,\s*\.schooldb-print-sheet \*[^{}]*\{\s*visibility: visible !important;/);

  for (const path of [
    "src/app/[schoolSlug]/(app)/management-analytics/page.tsx",
    "src/app/[schoolSlug]/(app)/staff-operations/payslips/[entryId]/page.tsx",
    "src/app/[schoolSlug]/(app)/teacher/profile/payslips/[entryId]/page.tsx",
    "src/app/[schoolSlug]/(app)/ptm/briefing/[studentId]/page.tsx",
    "src/app/[schoolSlug]/(app)/admissions/[id]/print/page.tsx",
    "src/app/[schoolSlug]/(app)/admissions/intake/[id]/undertaking/page.tsx",
    "src/app/[schoolSlug]/(app)/audit-logs/page.tsx",
    "src/features/exams/components/StudentResultDetailsPage.tsx",
  ]) {
    assert.match(read(path), /schooldb-print-sheet/, `${path} must opt into print visibility`);
  }
});

test("shared workspace chrome retains dark contrast", () => {
  const header = read("src/components/layout/AppHeader.tsx");
  const sidebar = read("src/components/layout/AppSidebar.tsx");
  const css = read("src/app/globals.css");

  assert.match(header, /border-border\/70 bg-card\/85/);
  assert.match(header, /text-primary/);
  assert.match(css, /\.dark\s*\{[^}]*--card:[^}]*--primary:[^}]*--secondary:/);
  assert.match(sidebar, /dark:text-slate-300/);
  assert.match(sidebar, /dark:text-slate-400/);
});

test("mobile workspace chrome provides adaptive navigation and safe PWA status", () => {
  const shell = read("src/components/layout/AppShell.tsx");
  const dock = read("src/components/layout/MobileNavigationDock.tsx");
  const pwa = read("src/components/pwa/PwaRegistration.tsx");

  assert.match(shell, /MobileNavigationDock/);
  assert.match(shell, /calc\(6rem\+env\(safe-area-inset-bottom\)\)/);
  assert.match(dock, /Mobile workspace navigation/);
  assert.match(dock, /isRouteAllowed/);
  assert.match(dock, /Open all workspace navigation/);
  assert.match(pwa, /You&apos;re offline/);
  assert.match(pwa, /Reconnect before saving changes/);
});
