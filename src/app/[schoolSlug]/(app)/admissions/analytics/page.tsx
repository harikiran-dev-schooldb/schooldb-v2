import {
  Download,
  FileCheck2,
  Inbox,
  Sparkles,
  TrendingUp,
  UserRoundCheck,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import {
  AdmissionPanel,
  AdmissionSelect,
} from "@/features/admissions/AdmissionWorkspaceUI";
import { getAdmissionsAnalyticsData } from "@/features/admissions/admission.service";
import { requireRole } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { enquiryCloseReasonLabel } from "@/features/admissions/intake-policy";

const sourceNames: Record<string, string> = {
  WALK_IN: "Walk-in",
  WEBSITE: "Website",
  PHONE: "Phone",
  REFERRAL: "Referral",
  CAMPAIGN: "Campaign",
  OTHER: "Other",
};

function StatCard({
  label,
  value,
  helper,
  icon: Icon,
  tone = "primary",
}: {
  label: string;
  value: string | number;
  helper: string;
  icon: typeof Inbox;
  tone?: "primary" | "success" | "warning";
}) {
  const iconTone =
    tone === "success"
      ? "bg-emerald-500/12 text-emerald-600 ring-emerald-500/20 dark:text-emerald-400"
      : tone === "warning"
        ? "bg-amber-500/12 text-amber-600 ring-amber-500/20 dark:text-amber-400"
        : "bg-primary/10 text-primary ring-primary/15";
  return (
    <article className="flex items-center gap-3 rounded-2xl border border-border/80 bg-card px-3.5 py-3 shadow-xs">
      <div className={`grid size-9 shrink-0 place-items-center rounded-xl ring-1 ${iconTone}`}>
        <Icon className="size-4" />
      </div>
      <div className="min-w-0">
        <p className="text-xl font-black leading-tight tracking-tight tabular-nums text-foreground">
          {value}
        </p>
        <p
          className="truncate text-[11px] font-medium text-muted-foreground"
          title={`${label} — ${helper}`}
        >
          {label}
        </p>
      </div>
    </article>
  );
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ year?: string }>;
}) {
  const { schoolSlug } = await params;
  const query = await searchParams;
  const actor = await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  if (!["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(actor.role))
    throw new ApiError(403, "Administrator required.");
  const { years, year, data } = await getAdmissionsAnalyticsData(
    actor.schoolId,
    query.year,
  );
  if (!year || !data)
    return (
      <PageContainer>
        <PageHeader
          title="Admissions Analytics"
          description="No academic year enabled for admissions."
        />
      </PageContainer>
    );
  const { enquiries, applications, classes, sources, lostReasons } = data;
  const total = applications.reduce((sum, item) => sum + item._count._all, 0);
  const converted = applications
    .filter((item) => item.status === "CONVERTED")
    .reduce((sum, item) => sum + item._count._all, 0);
  const accepted = enquiries
    .filter((item) => ["OPEN", "LINKED", "CLOSED"].includes(item.state))
    .reduce((sum, item) => sum + item._count._all, 0);
  const conversion = total ? Math.round((converted / total) * 100) : 0;
  const closedTotal = lostReasons.reduce(
    (sum, item) => sum + item._count._all,
    0,
  );
  const sourceTotal = sources.reduce((sum, item) => sum + item._count._all, 0);

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Admissions intelligence"
        title="Admissions Analytics"
        description={`${actor.school.name} · ${year.name} admission funnel, class conversion, and enquiry sources`}
        actions={
          <form className="flex flex-wrap items-center gap-2">
            <AdmissionSelect
              key={year.id}
              name="year"
              label="Academic year"
              defaultValue={year.id}
              options={years}
              className="h-9 w-full rounded-xl bg-card text-xs sm:w-auto sm:min-w-28"
            />
            <Button type="submit" size="sm" className="h-9 rounded-xl px-4 text-xs font-semibold">
              Apply
            </Button>
          </form>
        }
      />
      <section
        aria-label="Admissions overview"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        <StatCard
          label="Enquiries"
          value={accepted}
          helper="Accepted enquiries, including closed records"
          icon={Inbox}
        />
        <StatCard
          label="Applications"
          value={total}
          helper={`${accepted ? Math.round((total / accepted) * 100) : 0}% of enquiries applied`}
          icon={FileCheck2}
        />
        <StatCard
          label="Converted"
          value={converted}
          helper="Students successfully enrolled"
          icon={UserRoundCheck}
          tone="success"
        />
        <StatCard
          label="Conversion rate"
          value={total === 0 ? "—" : `${conversion}%`}
          helper={
            total === 0
              ? "No application activity recorded yet"
              : conversion >= 60
                ? "Healthy application conversion"
                : "Opportunity to improve follow-up"
          }
          icon={TrendingUp}
          tone={total === 0 ? "primary" : conversion >= 60 ? "success" : "warning"}
        />
      </section>
      <div className="grid items-start gap-4 xl:grid-cols-[1.35fr_0.65fr]">
        <AdmissionPanel
          title="Class-wise conversion"
          description="Converted students compared with all applications"
        >
          {total === 0 ? (
            <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-6 text-center">
              <p className="text-sm font-semibold text-foreground">
                No admissions applications yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Class-wise conversion metrics will appear once applications are recorded for this academic year.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {classes.map((item) => {
                const rows = applications.filter(
                  (row) => row.applyingClassId === item.id,
                );
                const count = rows.reduce((sum, row) => sum + row._count._all, 0);
                const done = rows
                  .filter((row) => row.status === "CONVERTED")
                  .reduce((sum, row) => sum + row._count._all, 0);
                const rate = count ? Math.round((done / count) * 100) : 0;
                return (
                  <div
                    key={item.id}
                    className={`rounded-xl border px-3.5 py-2.5 ${count > 0 ? "border-border/80 bg-card" : "border-border/50 bg-muted/15 opacity-80"}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-baseline gap-2">
                        <p className="text-sm font-bold text-foreground">{item.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {done} of {count} converted
                        </p>
                      </div>
                      <span className={`shrink-0 text-xs font-black tabular-nums ${rate > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}>
                        {rate}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#2E54E4] to-emerald-500 transition-[width]"
                        style={{ width: `${rate}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </AdmissionPanel>
        <AdmissionPanel
          title="Enquiry sources"
          description="Where parent interest begins"
        >
          <div className="space-y-2.5">
            {sources.length ? (
              sources
                .sort((a, b) => b._count._all - a._count._all)
                .map((item) => {
                  const share = sourceTotal
                    ? Math.round((item._count._all / sourceTotal) * 100)
                    : 0;
                  return (
                    <div
                      key={item.source}
                      className="rounded-xl border border-border/70 bg-muted/15 p-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold text-foreground">
                          {sourceNames[item.source] ??
                            item.source.replaceAll("_", " ")}
                        </span>
                        <span className="text-sm font-black tabular-nums text-foreground">
                          {item._count._all}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${share}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] font-medium text-muted-foreground tabular-nums">
                        {share}% of all enquiries
                      </p>
                    </div>
                  );
                })
            ) : (
              <div className="rounded-xl border border-dashed border-border p-8 text-center">
                <Sparkles className="mx-auto size-5 text-muted-foreground" />
                <p className="mt-2 text-xs text-muted-foreground">
                  Source insights appear after enquiries arrive.
                </p>
              </div>
            )}
          </div>
        </AdmissionPanel>
      </div>
      <AdmissionPanel
        title="Lost admission opportunities"
        description="Currently closed enquiries for the selected academic year; duplicate enquiries are counted separately, not assumed to be lost admissions."
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <StatCard
            label="Closed enquiries"
            value={closedTotal}
            helper="Currently closed, including duplicates"
            icon={Inbox}
            tone="warning"
          />
          <StatCard
            label="Closure rate"
            value={`${accepted ? Math.round((closedTotal / accepted) * 100) : 0}%`}
            helper="Closed / accepted enquiries"
            icon={TrendingUp}
          />
        </div>
        <div className="mt-4 space-y-3">
          {lostReasons.length ? (
            [...lostReasons]
              .sort((a, b) => b._count._all - a._count._all)
              .map((item) => {
                const share = closedTotal
                  ? Math.round((item._count._all / closedTotal) * 100)
                  : 0;
                return (
                  <div
                    key={item.closeReason ?? "legacy"}
                    className="rounded-xl border border-border/60 p-3"
                  >
                    <div className="flex justify-between gap-3 text-sm">
                      <strong>
                        {enquiryCloseReasonLabel(item.closeReason)}
                      </strong>
                      <span className="tabular-nums">
                        {item._count._all} · {share}%
                      </span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-primary/70"
                        style={{ width: `${share}%` }}
                      />
                    </div>
                  </div>
                );
              })
          ) : (
            <p className="text-sm text-muted-foreground">
              No closed enquiries for this academic year.
            </p>
          )}
        </div>
      </AdmissionPanel>
      <div className="flex justify-end">
        <Button asChild variant="outline" className="rounded-xl">
          <a
            href={`/api/v1/admissions/report?year=${encodeURIComponent(year.id)}`}
          >
            <Download className="size-4" />
            Export applications CSV
          </a>
        </Button>
      </div>
    </PageContainer>
  );
}
