import { AlertTriangle, CheckCircle2, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { summarizeStaffAccess, type StaffAccessRecord } from "./staff-access-health";

export function StaffAccessHealth({ records }: { records: readonly StaffAccessRecord[] }) {
  const health = summarizeStaffAccess(records);
  const measures = [
    { label: "Mobile coverage", value: health.mobileCoverage, count: health.mobilePresent, icon: Smartphone },
    { label: "Registered email coverage", value: health.emailCoverage, count: health.emailRegistered, icon: Mail },
  ];
  return (
    <section aria-labelledby="staff-access-health" className="overflow-hidden rounded-[2rem] border border-border/70 bg-card shadow-[0_20px_55px_-38px_rgba(15,23,42,0.3)]">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/70 bg-gradient-to-r from-indigo-500/[0.055] via-transparent to-transparent px-5 py-5 md:px-7 md:py-6">
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-indigo-500/10 p-3 text-indigo-600 ring-1 ring-inset ring-indigo-500/10 dark:text-indigo-300"><ShieldCheck className="size-5" aria-hidden="true" /></div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-600 dark:text-indigo-300">Access readiness</p>
            <h2 id="staff-access-health" className="mt-1 text-xl font-bold tracking-tight">Staff login health</h2>
            <p className="mt-1 text-sm text-muted-foreground">Review contact coverage and recovery options for active staff in this school.</p>
          </div>
        </div>
        <p className="inline-flex items-center gap-2 rounded-full border border-emerald-500/15 bg-emerald-500/[0.07] px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="size-3.5" />{health.active} active · {health.disabled} disabled</p>
      </div>
      <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-2 md:p-7">
        {measures.map(({ label, value, count, icon: Icon }) => (
          <div key={label} className="relative overflow-hidden rounded-2xl border border-border/70 bg-muted/[0.18] p-5">
            <div className="absolute -right-6 -top-8 size-24 rounded-full bg-indigo-500/[0.05] blur-2xl" />
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm font-semibold"><span className="flex size-8 items-center justify-center rounded-xl bg-background text-indigo-600 shadow-sm dark:text-indigo-300"><Icon className="size-4" aria-hidden="true" /></span>{label}</p>
              <p className="text-2xl font-black tracking-tight tabular-nums">{value === null ? "—" : value + "%"}</p>
            </div>
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-gradient-to-r from-indigo-600 to-violet-500 shadow-[0_0_12px_rgba(99,102,241,0.3)]" style={{ width: (value ?? 0) + "%" }} />
            </div>
            <p className="mt-2.5 text-xs font-medium text-muted-foreground">{count} of {health.active} active accounts protected</p>
          </div>
        ))}
        <div className="rounded-2xl border border-amber-500/15 bg-amber-500/[0.035] p-5 md:col-span-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-xl bg-amber-500/10"><AlertTriangle className="size-4 text-amber-600" aria-hidden="true" /></span>
            <h3 className="font-semibold">Accounts to review</h3>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border/60 bg-border/60 sm:grid-cols-4">
            {[
              ["No valid mobile", health.missingMobile],
              ["No registered email", health.missingEmail],
              ["Neither contact", health.missingBoth],
              ["Email not yet confirmed", health.emailFirstUse],
            ].map(([label, value]) => (
              <div key={label} className="bg-card px-4 py-3.5">
                <p className="text-2xl font-black tracking-tight tabular-nums">{value}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Missing contact details may affect sign-in or recovery. Email registration does not guarantee delivery. Disabled accounts are excluded from coverage.</p>
        </div>
        {health.roles.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-border/70 md:col-span-2">
            <table className="w-full text-left text-sm">
              <caption className="px-5 py-4 text-left text-sm font-bold">Coverage gaps by role</caption>
              <thead className="border-y border-border bg-muted/50 text-xs text-muted-foreground">
                <tr><th scope="col" className="px-4 py-3">Role</th><th scope="col" className="px-3 py-3 text-right">Active</th><th scope="col" className="px-3 py-3 text-right">No mobile</th><th scope="col" className="px-3 py-3 text-right">No email</th><th scope="col" className="px-4 py-3 text-right">Neither</th></tr>
              </thead>
              <tbody>
                {health.roles.map(role => (
                  <tr key={role.role} className="border-b border-border last:border-0">
                    <th scope="row" className="px-4 py-3 font-medium capitalize">{role.role.toLowerCase().replaceAll("_", " ")}</th>
                    <td className="px-3 py-3 text-right tabular-nums">{role.active}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{role.missingMobile}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{role.missingEmail}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{role.missingBoth}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
