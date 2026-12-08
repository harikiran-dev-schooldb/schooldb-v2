export const setupCountKeys = ["years", "syllabi", "branches", "classes", "sections", "subjects", "classSubjects", "periods"] as const;
export type SetupCountKey = typeof setupCountKeys[number];
export type SetupCounts = Record<SetupCountKey, number>;
export function emptySetupCounts(): SetupCounts {
  return { years: 0, syllabi: 0, branches: 0, classes: 0, sections: 0, subjects: 0, classSubjects: 0, periods: 0 };
}

// Null is a virtual ID for a not-yet-created record during preview.
// Never execute the create callback in preview, or mutate reused records.
export async function resolveSetupRecord(
  counts: { created: SetupCounts; reused: SetupCounts },
  apply: boolean,
  key: SetupCountKey,
  existing: { id: string } | null,
  create: () => Promise<{ id: string }>,
): Promise<string | null> {
  if (existing) {
    counts.reused[key]++;
    return existing.id;
  }
  if (!apply) {
    counts.created[key]++;
    return null;
  }
  const row = await create();
  counts.created[key]++;
  return row.id;
}
