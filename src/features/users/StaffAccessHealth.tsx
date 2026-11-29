import { AlertTriangle, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { summarizeStaffAccess, type StaffAccessRecord } from "./staff-access-health";

export function StaffAccessHealth({ records }: { records: readonly StaffAccessRecord[] }) {
  const health = summarizeStaffAccess(records);
  const measures = [
    { label: "Mobile coverage", value: health.mobileCoverage, count: health.mobilePresent, icon: Smartphone },
    { label: "Registered email coverage", value: health.emailCoverage, count: health.emailRegistered, icon: Mail },
  ];
  return (
    <section aria-labelledby="staff-access-health" className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-5 py-5 md:px-7">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-indigo-500/10 p-3 text-indigo-600 dark:text-indigo-300"><ShieldCheck className="size-5" aria-hidden="true" /></div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Access readiness</p>
            <h2 id="staff-access-health" className="text-xl font-bold tracking-tight">Staff login health</h2>
            <p className="mt-1 text-sm text-muted-foreground">Review contact coverage and recovery options for active staff in this school.</p>
          </div>
        </div>
        <p className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground">{health.active} active · {health.disabled} disabled</p>
      </div>
      <div className="grid gap-4 p-5 md:grid-cols-2 md:p-7">
        {measures.map(({ label, value, count, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-sm font-semibold"><Icon className="size-4 text-muted-foreground" aria-hidden="true" />{label}</p>
              <p className="text-xl font-bold tabular-nums">{value === null ? "—" : value + "%"}</p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-indigo-500" style={{ width: (value ?? 0) + "%" }} />
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{count} of {health.active} active accounts</p>
          </div>
        ))}
        <div className="rounded-2xl border border-border p-4 md:col-span-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-4 text-amber-600" aria-hidden="true" />
            <h3 className="font-semibold">Accounts to review</h3>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              ["No valid mobile", health.missingMobile],
              ["No registered email", health.missingEmail],
              ["Neither contact", health.missingBoth],
              ["Email not yet confirmed", health.emailFirstUse],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="text-2xl font-bold tabular-nums">{value}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Missing contact details may affect sign-in or recovery. Email registration does not guarantee delivery. Review affected roles in the directory below; disabled accounts are excluded from coverage.</p>
        </div>
        {health.roles.length > 0 && (
          <div className="overflow-x-auto rounded-2xl border border-border md:col-span-2">
            <table className="w-full text-left text-sm">
              <caption className="px-4 py-3 text-left font-semibold">Coverage gaps by role</caption>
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
