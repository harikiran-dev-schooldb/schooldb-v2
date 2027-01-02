# Verified base-role module matrix

Generated from the effective-permission resolver with all school features enabled, no template, and no individual override. Parent/Student self-service rights are independently scoped to linked children/self; NONE here means no staff-module grant, not no self-service access. Privacy authority is independent.

| Module | SUPER_ADMIN | SCHOOL_ADMIN | TEACHER | ACCOUNTANT | RECEPTIONIST | PARENT | STUDENT |
|---|---|---|---|---|---|---|---|
| DASHBOARD | MANAGE | MANAGE | NONE | VIEW | VIEW | NONE | NONE |
| STUDENTS | MANAGE | MANAGE | VIEW | VIEW | MANAGE | NONE | NONE |
| STUDENT_RECORDS | MANAGE | MANAGE | NONE | NONE | NONE | NONE | NONE |
| STUDENT_IDS | MANAGE | MANAGE | NONE | NONE | MANAGE | NONE | NONE |
| CERTIFICATES | MANAGE | MANAGE | NONE | NONE | NONE | NONE | NONE |
| ADMISSIONS | MANAGE | MANAGE | NONE | NONE | MANAGE | NONE | NONE |
| ATTENDANCE | MANAGE | MANAGE | MANAGE | NONE | NONE | NONE | NONE |
| LEARNING | MANAGE | MANAGE | MANAGE | NONE | NONE | NONE | NONE |
| FEES | MANAGE | MANAGE | NONE | MANAGE | NONE | NONE | NONE |
| TIMETABLE | MANAGE | MANAGE | VIEW | NONE | NONE | NONE | NONE |
| ACADEMICS | MANAGE | MANAGE | NONE | NONE | NONE | NONE | NONE |
| REPORTS | MANAGE | MANAGE | NONE | NONE | NONE | NONE | NONE |
| STAFF | MANAGE | MANAGE | NONE | MANAGE | NONE | NONE | NONE |
| FRONT_OFFICE | MANAGE | MANAGE | NONE | NONE | MANAGE | NONE | NONE |
| INVENTORY | MANAGE | MANAGE | NONE | MANAGE | NONE | NONE | NONE |
| LIBRARY | MANAGE | MANAGE | NONE | NONE | NONE | NONE | NONE |
| TRANSPORT | MANAGE | MANAGE | NONE | NONE | NONE | NONE | NONE |
| CALENDAR | MANAGE | MANAGE | VIEW | NONE | NONE | NONE | NONE |
| COMMUNICATION | MANAGE | MANAGE | MANAGE | NONE | NONE | NONE | NONE |
| SUPPORT | MANAGE | MANAGE | VIEW | VIEW | VIEW | NONE | NONE |
