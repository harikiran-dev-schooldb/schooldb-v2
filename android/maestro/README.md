# Android Screenshot & Smoke Flows

Run these Maestro flows on an emulator or device signed into Student, Teacher, and Admin accounts (in both Light and Dark mode) before shipping UI updates:

```bash
maestro test android/maestro/smoke_all_roles.yaml
```

After deploying `src/lib/route-access.ts`, capture Teacher Dashboard, Attendance Marking, Homework, Results, Notices, and Profile plus Dark Mode screenshots for Student and Admin to complete full parity review.
