# SchoolDB demonstration guide

18-slide presentation. Suggested discussion: 15–20 minutes. Figures are fictional demo data, not customer outcomes.

## 1. SchoolDB: A clearer school day

- Ask which task causes the most repeated work. Introduce the connected workflow.

## 2. Daily work repeats when records live apart

- Ask the audience which handoff happens most often in their school. Treat the left column as a discussion of common problems, not a measured survey.
- Do not promise a specific number of minutes saved. Establish a baseline during the pilot.

## 3. Each role needs a different starting point

- Explain that a common platform does not mean everyone can see every record. Role permissions and school membership still apply.
- Use the teacher or parent demo only with the appropriate dedicated demo account.

## 4. Principals can follow a number to the work

- Show the enrollment and fee views, then open a relevant drill-down without changing records.
- The 2,000 students shown belong to the fictional demo dataset. This is not a customer adoption claim.

## 5. Attendance connects the register to follow-up

- Use the attendance demo without finalizing or editing a live register. Corrections should use the supported history workflow.
- Explain the difference between not recorded and absent. Do not show missing attendance as zero attendance.

## 6. Teachers can finish routine work in one workspace

- Choose one real teacher workflow for the live demonstration. A short connected journey is stronger than a tour of every menu.
- Teacher attendance, homework and marks have documented offline queue support. Other writes may require a connection. Show queued versus saved status if discussing offline use.

## 7. Families can see what matters today

- This actual emulator screenshot is a STUDENT session. The shared family workspace also contains parent-specific flows in source, but a linked-parent session was not exercised in this review.
- Do not claim the screenshot proves multi-child switching or parent messaging persistence. Demonstrate those separately before the customer pilot.

## 8. Homework has a visible next action

- The screenshot shows the completion control. This read-only review did not submit completion or undo. Verify persistence after refresh and relaunch before release.
- The HomeworkCompletion database migration must be deployed with the compatible backend.

## 9. Fee balances and receipts share one view

- The captured demo school has online payments disabled. Do not offer or perform a real payment during the demonstration.
- The demo amounts illustrate the interface and are not a financial performance claim. Receipt save/share controls were visible but not executed.

## 10. Admissions stay connected to school records

- Ask which admission stage causes the most delay today. Demonstrate that stage rather than making a generic promise about conversion.
- The stages describe supported application modules, not an automatic acceptance decision. School staff retain responsibility for admissions decisions.

## 11. Grouped notices reduce inbox repetition

- The fresh production demo menu and inbox each showed one unread group. This is one observed state, not proof of every pagination or read-state case.
- Do not click Mark all read in a customer session for demonstration. Long histories and group paging remain items in the implementation prompt.

## 12. Operations extend beyond the classroom

- Select the modules the school will actually use. Access and completeness vary by role and workflow, so verify the required screens in the pilot.
- Do not claim integrations such as live vehicle tracking or biometric devices from the presence of a transport or attendance module.

## 13. Privacy depends on permissions and coverage

- Use docs/privacy-assurance-phase1.md as the claim boundary. The hosted client, authorised users and devices remain inside the trust boundary.
- Do not claim all data is encrypted, that SchoolDB cannot access every category, that a breach is impossible, or that the product holds an independent certification.
- Verify the school-specific Vault status, migration and device recovery setup before making school-specific assurances.

## 14. Audit history makes supported actions reviewable

- The screenshot shows a human-attributed attendance event alongside unattributed database insert events. Explain that they may describe parts of the same operation.
- A session observed record is not an exact login timestamp. Logs do not establish an accusation. Not all actions are instrumented.
- The selected database statement triggers exclude read access, TRUNCATE, schema changes and tables outside the allowlist. AuditLog is not tamper-proof against a database owner.
- Excel export is limited to 5,000 matches. Browser print covers the current page.

## 15. School groups keep each campus in context

- The product uses a shared database with school-scoped application access. A separate database per school is not part of this proposal.
- A multi-school organisation dashboard or cross-school reporting is not established by the screenshots. Record that as a requirement and validate it separately.

## 16. Roll out around the school’s working day

- This is a proposed rollout approach, not a contractual timeline or guaranteed migration service. Agree dates and responsibilities with the school.
- Use the normal reviewed migration and release process. Avoid importing real student information into a demonstration environment.

## 17. Measure the pilot against today’s routine

- Record a baseline with representative staff and comparable task scope. Measure observed time and errors during the pilot.
- Do not invent percentage savings, ROI or customer adoption numbers. Agree targets with the school and compare like-for-like work.

## 18. Choose one school and one workflow to begin

- Ask for the decision maker, student/staff scale, campuses, current system, priority workflow and desired start date.
- Close on a specific next step: scoped pilot, data template or follow-up demonstration. Do not invent pricing or commercial commitments.
- Website: https://www.schooldb.co.in

## Live demonstration

Open the dashboard, then follow one fictional student through attendance, homework and fees. Use the Android student screen to show the family experience. Switch to a dedicated linked parent account only when available. Use read-only screens or an approved isolated test workflow. Do not send real messages, mark live homework, finalise attendance or make payments.

The implementation prompt lists source-review findings to resolve before release. Confirm the compatible backend migration, release binary and role-specific end-to-end checks before promising readiness.
