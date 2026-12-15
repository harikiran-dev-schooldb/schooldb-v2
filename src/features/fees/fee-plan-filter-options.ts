export type AcademicYearOption = {
  id: string;
  label: string;
  active?: boolean;
};

type NamedOption = { id: string; name: string };

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

// The academic-year options API returns label, not name.
export function parseAcademicYearOptions(value: unknown): AcademicYearOption[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((row: unknown) => {
    if (!row || typeof row !== "object") return [];
    const { id, label, active } = row as Record<string, unknown>;
    if (!isNonEmptyString(id) || !isNonEmptyString(label)) return [];
    return [{ id, label, active: active === true }];
  });
}

export function buildFeePlanYearOptions(
  planYears: readonly (NamedOption | null | undefined)[],
  years: readonly AcademicYearOption[],
): { id: string; label: string }[] {
  const options = new Map<string, string>();
  for (const year of planYears) {
    if (isNonEmptyString(year?.id) && isNonEmptyString(year?.name)) {
      options.set(year.id, year.name);
    }
  }
  for (const year of years) {
    if (isNonEmptyString(year?.id) && isNonEmptyString(year?.label)) {
      options.set(year.id, year.label);
    }
  }
  return Array.from(options, ([id, label]) => ({ id, label })).sort(
    (a, b) => b.label.localeCompare(a.label, undefined, { numeric: true }),
  );
}

export function buildFeePlanClassOptions(
  classes: readonly (NamedOption | null | undefined)[],
): { id: string; label: string }[] {
  const options = new Map<string, string>();
  for (const item of classes) {
    if (isNonEmptyString(item?.id) && isNonEmptyString(item?.name)) {
      options.set(item.id, item.name);
    }
  }
  return Array.from(options, ([id, label]) => ({ id, label })).sort(
    (a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }),
  );
}
