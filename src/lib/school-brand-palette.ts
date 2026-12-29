const HEX_COLOR = /^#[\da-f]{6}$/i;

export type SchoolBrandColors = { primaryColor: string | null; accentColor: string | null };

/** Allowlist only public colors; administration profiles contain private fields. */
export function readSchoolBrandColors(profile: unknown): SchoolBrandColors {
  const values = profile && typeof profile === "object" ? profile as Record<string, unknown> : {};
  return {
    primaryColor: isSchoolBrandColor(values.primaryColor) ? values.primaryColor : null,
    accentColor: isSchoolBrandColor(values.accentColor) ? values.accentColor : null,
  };
}

export function isSchoolBrandColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR.test(value);
}

function channels(hex: string) {
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}

export function brandContrast(left: string, right: string) {
  function luminance(hex: string) {
    const linear = channels(hex).map((channel) => {
      const value = channel / 255;
      return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
  }
  const values = [luminance(left), luminance(right)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

function accessibleColor(color: string, foreground: string, target: number) {
  const source = channels(color);
  for (let step = 0; step <= 100; step++) {
    const amount = step / 100;
    const candidate = `#${source.map((value) =>
      Math.round(value + (target - value) * amount).toString(16).padStart(2, "0"),
    ).join("")}`;
    if (brandContrast(candidate, foreground) >= 7) return candidate;
  }
  return color;
}

/** Preserve the logo hue while keeping small text and button labels readable. */
export function schoolBrandPalette(color: string) {
  if (!isSchoolBrandColor(color)) throw new Error("Expected a six-digit hex brand color.");
  return {
    light: accessibleColor(color, "#ffffff", 0),
    dark: accessibleColor(color, "#0b1220", 255),
  };
}
