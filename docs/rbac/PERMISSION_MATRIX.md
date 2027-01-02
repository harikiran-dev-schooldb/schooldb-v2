# SchoolDB — Role, Designation, Module, Scope & Action Permission Matrix

**Status:** Planning Specification (Phase 1)  
**Design Invariant:** Preserve the **exact 7 base roles** in `enum Role`. Never add job designations as base roles.

---

## 1. Layer 1 — Seven Base Roles (Immutable)

| Base Role | Category | Primary Responsibility | Can Hold Privacy Authority? | Delegable via Custom Permissions? |
|---|---|---|---|---|
| `SUPER_ADMIN` | Operational (Platform) | Platform operations, school provisioning, admin onboarding | **No** (Platform config only; never school Vault owner or contact-request approver) | No (Protected) |
| `SCHOOL_ADMIN` | Operational (School) | Full school administration, staff & policy governance | **Only if explicitly designated as School Privacy Authority** (separate non-delegable flag/record) | No (Protected) |
| `TEACHER` | Operational (School) | Teaching, attendance, homework, exams, assigned-class workflows | **No** | Yes (Module + scoped actions; subject to `Teacher` feature switches) |
| `ACCOUNTANT` | Operational (School) | Fee collection, receipts, billing, payroll prep, inventory | **No** | Yes (Module + scoped actions; subject to Financial SoD) |
| `RECEPTIONIST` | Operational (School) | Front office, admissions intake, student directory, ID cards | **No** | Yes (Module + scoped actions) |
| `PARENT` | Self-Service | Linked children's academics, attendance, fees, communication | **No** | No (Self-service only) |
| `STUDENT` | Self-Service | Own profile, timetable, homework, results, alumni self-service | **No** | No (Self-service only) |

---

## 2. Layer 2 — Default Designation-to-Base-Role Mapping

Designations define organizational title and optional **default permission templates** (Phase 4). They **never** confer Privacy Authority, Vault ownership, or non-delegable role powers.

| Default Designation | Suggested Base Role | Default Scope | Suggested Template Focus | Grants Privacy Authority? |
|---|---|---|---|---|
| Principal | `SCHOOL_ADMIN` | Current School | Full operational modules | **NO** (Must be granted explicitly via Layer 6 Privacy Authority) |
| Vice Principal | `SCHOOL_ADMIN` | Current School | Full operational modules | **NO** (Never auto-inherits Principal privacy) |
| HR Manager | `SCHOOL_ADMIN` | Current School | `STAFF:MANAGE`, `CALENDAR:MANAGE`, `REPORTS:VIEW` | **NO** |
| Academic Coordinator | `TEACHER` | Assigned Dept / School | `ACADEMICS:MANAGE`, `LEARNING:MANAGE`, `TIMETABLE:MANAGE`, `ATTENDANCE:VIEW` | **NO** |
| Head of Department | `TEACHER` | Assigned Dept | `LEARNING:MANAGE`, `ATTENDANCE:VIEW`, `TIMETABLE:VIEW`, `STUDENTS:VIEW` | **NO** |
| Examination Officer | `TEACHER` | Current School | `LEARNING:MANAGE`, `STUDENTS:VIEW`, `REPORTS:VIEW` | **NO** |
| Class Teacher | `TEACHER` | Assigned Classes/Sections | `ATTENDANCE:MANAGE`, `LEARNING:MANAGE`, `STUDENTS:VIEW`, `COMMUNICATION:MANAGE` | **NO** |
| Admissions Officer | `RECEPTIONIST` | Current School | `ADMISSIONS:MANAGE`, `STUDENTS:VIEW`, `COMMUNICATION:MANAGE` | **NO** |
| Librarian | `RECEPTIONIST` | Current School | `LIBRARY:MANAGE`, `STUDENTS:VIEW` | **NO** |
| Transport Manager | `RECEPTIONIST` | Current School | `TRANSPORT:MANAGE`, `STUDENTS:VIEW` | **NO** |
| Inventory Manager | `ACCOUNTANT` | Current School | `INVENTORY:MANAGE`, `DASHBOARD:VIEW` | **NO** |

---

## 3. Layer 3 — Module Permission Matrix (20 Existing Modules)

Preserves `NONE`, `VIEW`, and `MANAGE` from `src/lib/staff-permissions.ts`. When `customPermissionsEnabled = true` (or a designation template + overrides are active), effective permissions **replace** defaults rather than merely adding to them.

| Module Key | `SUPER_ADMIN` | `SCHOOL_ADMIN` | `TEACHER` (Default) | `ACCOUNTANT` (Default) | `RECEPTIONIST` (Default) | `PARENT` / `STUDENT` |
|---|---|---|---|---|---|---|
| `DASHBOARD` | `MANAGE` | `MANAGE` | `NONE` | `VIEW` | `VIEW` | Self-service portal |
| `STUDENTS` | `MANAGE` | `MANAGE` | `VIEW` (Assigned) | `VIEW` | `MANAGE` | Linked / Self |
| `STUDENT_RECORDS` | `MANAGE` | `MANAGE` | `NONE` | `NONE` | `NONE` | Linked / Self (read) |
| `STUDENT_IDS` | `MANAGE` | `MANAGE` | `NONE` | `NONE` | `MANAGE` | Self (read) |
| `CERTIFICATES` | `MANAGE` | `MANAGE` | `NONE` | `NONE` | `NONE` | Self (read) |
| `ADMISSIONS` | `MANAGE` | `MANAGE` | `NONE` | `NONE` | `MANAGE` | Public / Applicant |
| `ATTENDANCE` | `MANAGE` | `MANAGE` | `MANAGE` (Assigned) | `NONE` | `NONE` | Linked / Self (read) |
| `LEARNING` | `MANAGE` | `MANAGE` | `MANAGE` (Assigned) | `NONE` | `NONE` | Linked / Self |
| `FEES` | `MANAGE` | `MANAGE` | `NONE` | `MANAGE` (SoD) | `NONE` | Linked / Self (pay/read) |
| `TIMETABLE` | `MANAGE` | `MANAGE` | `VIEW` (Assigned) | `NONE` | `NONE` | Linked / Self (read) |
| `ACADEMICS` | `MANAGE` | `MANAGE` | `NONE` | `NONE` | `NONE` | `NONE` |
| `REPORTS` | `MANAGE` | `MANAGE` | `NONE` | `NONE` | `NONE` | `NONE` |
| `STAFF` | `MANAGE` | `MANAGE` | `NONE` | `MANAGE` (SoD) | `NONE` | `NONE` |
| `FRONT_OFFICE` | `MANAGE` | `MANAGE` | `NONE` | `NONE` | `MANAGE` | `NONE` |
| `INVENTORY` | `MANAGE` | `MANAGE` | `NONE` | `MANAGE` | `NONE` | `NONE` |
| `LIBRARY` | `MANAGE` | `MANAGE` | `NONE` | `NONE` | `NONE` | Self (read) |
| `TRANSPORT` | `MANAGE` | `MANAGE` | `NONE` | `NONE` | `NONE` | Linked / Self (read) |
| `CALENDAR` | `MANAGE` | `MANAGE` | `VIEW` | `NONE` | `NONE` | Read |
| `COMMUNICATION` | `MANAGE` | `MANAGE` | `MANAGE` (Assigned) | `NONE` | `NONE` | Read / Reply |
| `SUPPORT` | `MANAGE` | `MANAGE` | `VIEW` | `VIEW` | `VIEW` | Own queries |

---

## 4. Layer 4 — Data Scope Hierarchy

Every server-side query must enforce the actor's resolved data scope:

1. `PLATFORM` — Platform-level operations (`SUPER_ADMIN` / `requirePlatformOwner` only; never bypasses school Contact Vault encryption).
2. `SCHOOL` — All records where `schoolId === membership.schoolId`.
3. `DEPARTMENT` — Records linked to classes/subjects/staff in the actor's assigned department(s).
4. `ASSIGNED_CLASSES` — Classes in `TeacherAllocation` or `ClassTeacherAssignment` for the actor.
5. `ASSIGNED_SECTIONS` — Specific `(academicYearId, classId, sectionId)` tuples assigned to the actor.
6. `ASSIGNED_SUBJECTS` — Specific `(academicYearId, classId, sectionId, subjectId)` tuples for marks/homework/exams.
7. `ASSIGNED_STUDENTS` — Active students enrolled in the actor's assigned classes/sections.
8. `LINKED_CHILDREN` — Active `ParentStudentLink` records for `PARENT` (`student.status = "ACTIVE"`).
9. `SELF` — Only the actor's own `User`/`Student`/`Teacher` record.

---

## 5. Layer 5 — Sensitive Action-Level Permissions

Ordinary CRUD remains governed by module `VIEW`/`MANAGE`. Granular action permissions apply **only** to high-risk operations:

| Domain | Action Key | Default Allowed | Delegable? | Recent Auth Required? | SoD / Maker-Checker? |
|---|---|---|---|---|---|
| **Fees** | `FEES:COLLECT`, `FEES:RECEIPT` | `SCHOOL_ADMIN`, `ACCOUNTANT` | Yes (via `FEES:MANAGE`) | No | No |
| **Fees** | `FEES:CONCESSION_REQUEST`, `FEES:REFUND_REQUEST`, `FEES:REVERSAL_REQUEST` | `SCHOOL_ADMIN`, `ACCOUNTANT` | Yes | No | Initiates approval |
| **Fees** | `FEES:CONCESSION_APPROVE`, `FEES:REFUND_APPROVE`, `FEES:REVERSAL_APPROVE` | `SCHOOL_ADMIN` (Approver) | Restricted (School Admin / designated approver) | Optional / Threshold | **Yes (No self-approval)** |
| **Fees** | `FEES:REFUND_PROCESS` | `SCHOOL_ADMIN`, `ACCOUNTANT` | Configurable | No | Requires `APPROVED` request |
| **Expenses / Payroll** | `EXPENSES:APPROVE`, `PAYROLL:APPROVE`, `PAYROLL:PUBLISH` | `SCHOOL_ADMIN` | Restricted | Optional / Threshold | **Yes (No self-approval)** |
| **Exports & Imports** | `REPORTS:EXPORT_SENSITIVE`, `STUDENTS:IMPORT`, `BULK:EXECUTE` | `SCHOOL_ADMIN`, `SUPER_ADMIN` | Explicitly opt-in | Recommended for financial/PII | Audited |
| **Exams** | `EXAMS:PUBLISH`, `EXAMS:UNLOCK` | `SCHOOL_ADMIN` | Explicitly opt-in (e.g., Exam Officer) | No | Audited |
| **Records** | `RECORDS:ARCHIVE`, `RECORDS:RESTORE`, `RECORDS:DELETE` | `SCHOOL_ADMIN` | Explicitly opt-in | No | Audited |
| **Governance** | `PERMISSIONS:ASSIGN`, `DESIGNATIONS:MANAGE` | `SCHOOL_ADMIN`, `SUPER_ADMIN` | **Never** beyond actor's own boundary | No | Audited |

---

## 6. Layer 6 — Independent Privacy Authority & Financial SoD

### 6.1 Privacy Authority Boundaries (Non-Delegable)

| Operation | `SUPER_ADMIN` | Ordinary `SCHOOL_ADMIN` | School Privacy Authority (Vault Owner) | Other Staff |
|---|---|---|---|---|
| Platform-level auth feature flags (env/global) | Allowed | Denied | Denied | Denied |
| View privacy rollout / migration readiness status | Read-only (aggregate/no PII) | Read-only | Allowed | Denied |
| Configure school privacy policy & contact visibility | **Denied** (or platform-onboarding only before Vault active) | **Denied** | **Allowed** (+ Recent Auth) | Denied |
| Approve / reject / revoke `ContactAccessRequest` & `ContactAccessGrant` | **Denied** | **Denied** | **Allowed** (+ Recent Auth) | Denied |
| Decrypt / manage `SchoolVault`, approve `VaultDevice`, rotate keys | **Denied** | **Denied** | **Allowed** (+ Recent Auth + Approved Device) | Denied |
| Transfer Vault ownership / Emergency staff revocation | **Denied** | **Denied** | **Allowed** (+ Recent Auth + Approved Device) | Denied |

### 6.2 Financial Separation of Duties Matrix

| Financial Operation | `ACCOUNTANT` | Authorized Approver (`SCHOOL_ADMIN` / Designated) | Small-School Policy Override |
|---|---|---|---|
| Collect fees | Allowed | Configurable | Allowed |
| Generate receipts | Allowed | Configurable | Allowed |
| Request concession / discount / scholarship | Allowed | Allowed | Allowed |
| Approve concession / discount / scholarship | **Restricted** | **Allowed** (No self-approval) | Explicitly enabled, audited single-approver policy |
| Request refund | Allowed | Allowed | Allowed |
| Approve refund | **Restricted** | **Allowed** (No self-approval) | Explicitly enabled, audited single-approver policy |
| Process approved refund | Allowed (only after `APPROVED`) | Configurable | Allowed |
| Request payment void / transaction reversal | Allowed | Allowed | Allowed |
| Approve payment void / transaction reversal | **Restricted** | **Allowed** (No self-approval) | Explicitly enabled, audited single-approver policy |
| Approve expense (above threshold) / payroll run | **Restricted** | **Allowed** (No self-approval) | Explicitly enabled, audited single-approver policy |

---

## 7. Phase 4 Implementation Alignment Notes (2027-01-02)
- **Default Designations & Templates (`src/features/designations/defaults.ts`):** Seeded 13 default school designations and 11 role-derived permission templates per school on demand. None confer Privacy Authority or Vault ownership.
- **Effective Permission Precedence (`src/lib/authorization/engine.ts`):** `ADMIN_ROLE` / `SELF_SERVICE_ROLE` / `STAFF_OVERRIDE` (`customPermissionsEnabled = true`) > `PERMISSION_TEMPLATE` (live inheritance) > `BASE_ROLE` defaults.
- **Granular Action Matrix (`src/lib/authorization/actions.ts`):** Enforces valid resource→action pairs (`VIEW`, `CREATE`, `UPDATE`, `DELETE`, `APPROVE`, `REJECT`, `EXPORT`, `IMPORT`, `ASSIGN`, `LOCK`, `UNLOCK`, `PUBLISH`, `ARCHIVE`) with deny-by-default for unknown resources/actions and backward-compatible derivation from `VIEW`/`MANAGE`. Phase 5 financial approval actions (`FEES:APPROVE`, `FEES:REJECT`) and privacy/vault actions are explicitly excluded from Phase 4 action grants.
- **Data Scopes (`src/lib/authorization/scopes.ts`):** Enforces schema-backed scopes `OWN`, `ASSIGNED`, `CLASS`, `SECTION`, and `SCHOOL`. `DEPARTMENT` is explicitly deferred and rejected at validation time because `prisma/schema.prisma` has no `Department` model or column.
