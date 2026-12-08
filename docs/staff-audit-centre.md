# Staff Activity & Audit Centre

Administrator-only review at /{schoolSlug}/audit-logs. Existing AuditLog records
and the schema are preserved. Select a staff account or click a recorded actor
to review their history. Daily/monthly counts and filter dates use IST.

- Sensitive action counts and filtering are review signals, not automatic
  accusations or outbound alerts.
- Session observed records mean an authenticated staff workspace or mobile
  context was accessed for the first time in that session/channel. They do not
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

No automatic notification delivery or historical login backfill is performed.
