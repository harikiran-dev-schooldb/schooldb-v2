export type StudioSchemaQuery = <T>(strings: TemplateStringsArray, ...values: unknown[]) => Promise<T>;

/** Inspect catalog metadata before using the new enum or saved-report table. */
export async function readStudioSchemaReady(query: StudioSchemaQuery) {
  const rows = await query<{ enumReady: boolean; tableReady: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM pg_enum e
      JOIN pg_type t ON t.oid=e.enumtypid
      JOIN pg_namespace n ON n.oid=t.typnamespace
      WHERE t.typname='StrategicWorkflowType' AND n.nspname=current_schema()
        AND e.enumlabel='REPORT_REVIEW'
    ) AS "enumReady",
    to_regclass('"SavedSchoolReport"') IS NOT NULL AS "tableReady"
  `;
  return rows[0]?.enumReady === true && rows[0]?.tableReady === true;
}
