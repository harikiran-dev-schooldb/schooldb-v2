# SchoolDB 8.0 — School Assistant (phase 1)

Open School Analytics → School Assistant as a school administrator or super administrator. The feature requires the analytics route and the relevant source module/route. Each question is mapped locally to one supported reporting topic; the overview includes only permitted topics. Answers use the active academic year and the default reporting period, not the filters on the page or dates in the question. Workflow counts are live and school-wide. Source links and notes identify the report basis.

The assistant is read-only with respect to school records. It does not run arbitrary SQL, access individual student records, approve requests, send messages, or store question history. The existing rate limiter records hashed keys and usage counts. Do not enter personal information in questions.

## Optional AI guidance

Local factual answers work without an AI key. To enable optional generic checklists, set these server-only deployment environment variables:

- SCHOOL_ASSISTANT_AI_ENABLED=true (disabled otherwise)
- SCHOOL_ASSISTANT_AI_MODEL=<a supported model ID available in the configured OpenAI account>
- OPENAI_API_KEY=<server-side secret, already used by support AI if configured>

Do not expose these variables to client-side code. The administrator must explicitly select the optional guidance checkbox. The request sends only the allowlisted generic topic token and fixed instructions to the existing OpenAI Responses API integration pattern. It does not send question text, school names, IDs, counts, amounts or report values. The provider request sets store:false; this is not a guarantee of zero provider retention. Guidance is displayed separately from local report facts. Provider errors leave the factual answer available. Limits: 15 local queries per user per minute; 3 optional AI requests per user per minute; 30 optional AI requests per school per day. Review provider billing and data-processing terms before enabling.

## Validation before release

Run npm test, npm run typecheck, npm run lint and npm run build. Verify restricted school packages, non-admin roles, cross-school membership, rate limits, unsupported questions, missing active years, and provider failures in staging. Confirm school report calculations against the source workspaces. Do not enable AI in production until verified. No database migration is required. No Android or authentication changes are included.

This first phase is topic-based rather than open-ended generative chat. It does not identify individual students, interpret arbitrary date ranges, or perform autonomous actions. Academic metrics are recorded marks, not necessarily published results; no ranking or predictive assessment is produced.
