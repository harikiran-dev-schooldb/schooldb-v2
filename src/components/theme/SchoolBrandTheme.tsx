"use client";

import { useEffect } from "react";
import { applySchoolLogoBrandColor, clearSchoolLogoBrandColor } from "@/lib/logo-brand-color";
import { isSchoolBrandColor, schoolBrandPalette, type SchoolBrandColors } from "@/lib/school-brand-palette";

export function SchoolBrandTheme({ schoolSlug, logoUrl, primaryColor, accentColor }: SchoolBrandColors & {
  schoolSlug: string;
  logoUrl: string | null;
}) {
  const primary = isSchoolBrandColor(primaryColor) ? primaryColor : "#2345c8";
  const palette = schoolBrandPalette(primary);
  const accent = schoolBrandPalette(isSchoolBrandColor(accentColor) ? accentColor : primary);
  useEffect(() => {
    const controller = new AbortController();
    void applySchoolLogoBrandColor(schoolSlug, logoUrl, controller.signal, { primaryColor, accentColor });
    return () => {
      controller.abort();
      clearSchoolLogoBrandColor();
    };
  }, [schoolSlug, logoUrl, primaryColor, accentColor]);
  // Validated hex values make this safe to render on the server. The initial
  // palette is available before hydration, and portals inherit the same root.
  return <style data-school-theme>{`:root {
    --school-brand-light: ${palette.light};
    --school-brand-dark: ${palette.dark};
    --school-accent-light: ${accent.light};
    --school-accent-dark: ${accent.dark};
    --school-workspace-brand: ${primary};
  }`}</style>;
}
