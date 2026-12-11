# Staff Activity & Audit Centre

Administrator-only review at /{schoolSlug}/audit-logs. Existing AuditLog records
and the schema are preserved. Select a staff account or click a recorded actor
to review their history. Daily/monthly counts and filter dates use IST.

- Sensitive action counts and filtering are review signals, not automatic
  accusations or outbound alerts.
- Session observed records mean an authenticated staff workspace or mobile
  context was accessed for the first time in that session/channel on an IST day. They do not
  establish the exact sign-in time. Existing sessions may first be observed
  after deployment. No Clerk session IDs, OTPs or raw identifiers are stored.
- Web logout records represent a requested sign-out, not confirmed termination.
  Android logout and Clerk-side revocations are not covered.
- Rejected OTP verification is recorded without an actor identity; it may
  represent a staff member, family member or unknown requester.
- Existing business operation logs are preserved; not all operations are
  instrumented. Before/after display is restricted to reviewed admission-year
  availability boolean metadata. Other metadata is not exposed.
- Excel export uses the selected school and filters and rejects more than
  5,000 matching rows. The export itself is audited. Browser print/save PDF
  covers the current page, not the full filtered dataset.
- Existing audit writes are best effort except where included in the business
  transaction. Audit failures are reported in server logs.

## Database statement evidence

The additive migration installs INSERT, UPDATE and DELETE statement triggers on
77 explicitly selected business tables. Each affected school receives a separate
DB_INSERT, DB_UPDATE or DB_DELETE event with the affected record count. Zero-row
statements create no event; rolled-back changes leave no audit event. No row
contents, record IDs, personal information or inferred human actors are copied.
Updates that assign an existing value still count as affected records.

These events supplement, not replace, human-attributed application logs. Both
may represent the same operation, so event counts are not unique staff actions.
The database write and audit evidence are atomic: a failure to write the
database audit event aborts the corresponding business transaction.
The triggers do not cover TRUNCATE, schema changes, read access, or tables
outside the explicit allowlist. They do not make AuditLog tamper-proof against
database owners. Existing retention and school deletion behavior is unchanged.
No historical events are invented.

Run scripts/verify-business-statement-audit.sql only against an isolated
validation database with the migration applied and a demo school. The script
rolls back all synthetic data and validates two-tenant isolation, mutation
types, private-value exclusion and rollback behavior. Benchmark large imports
and verify application/Android flows before production deployment.

No automatic notification delivery or historical login backfill is performed.
