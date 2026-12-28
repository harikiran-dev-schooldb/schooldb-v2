import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getOperationalIntelligence, type OperationsPermissions } from "./operational-intelligence";
import type { DecisionScope } from "./decision-evidence";
import { decisionRate as rate } from "./decision-metrics";

const inr = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);

function Metrics({ rows }: { rows: [string, string | number][] }) {
  return (
    <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="rounded-xl border border-border/75 bg-muted/25 p-3"
        >
          <dt className="text-[11px] font-medium text-muted-foreground">
            {label}
          </dt>
          <dd className="mt-1 text-lg font-extrabold tracking-tight tabular-nums text-foreground">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function SectionBlock({
  title,
  href,
  cta,
  children,
}: {
  title: string;
  href: string;
  cta: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-2xl border border-border/75 bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        <Button asChild size="sm" variant="outline" className="h-8 text-xs">
          <Link href={href}>
            {cta}
            <ArrowRight className="size-3.5" />
          </Link>
        </Button>
      </div>
      {children}
    </section>
  );
}

export async function OperationalIntelligencePanel({
  schoolSlug,
  permissions,
  ...scope
}: DecisionScope & { schoolSlug: string; permissions: OperationsPermissions }) {
  const data = await getOperationalIntelligence(scope, permissions);
  const { finance, admissions, staff, daily } = data;
  if (!Object.values(permissions).some(Boolean)) return null;

  return (
    <Card
      aria-label="Operational decision intelligence"
      className="overflow-hidden border-border/80 bg-card shadow-xs print:hidden"
    >
      <CardHeader className="border-b border-border/70 bg-card px-5 py-4">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
          Operational intelligence
        </p>
        <CardTitle className="mt-0.5 text-lg font-extrabold tracking-tight">
          Principal daily decision brief
        </CardTitle>
        <CardDescription>
          As of {data.asOf} (IST). Review evidence before taking action. No automatic messages, payments, or personnel decisions.
        </CardDescription>
      </CardHeader>

      <CardContent className="grid gap-4 p-4 sm:p-5">
        {permissions.daily && (
          <SectionBlock
            title="Interventions due"
            href={`/${schoolSlug}/student-follow-ups`}
            cta="Review tasks"
          >
            {daily ? (
              <Metrics
                rows={[
                  ["Overdue", daily.overdue],
                  ["Due today", daily.dueToday],
                  ["Next 7 days (excl. today)", daily.dueNext7],
                  ["All open", daily.open],
                ]}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Task evidence unavailable.
              </p>
            )}
          </SectionBlock>
        )}

        {permissions.finance && (
          <SectionBlock
            title="Fee collection intelligence"
            href={`/${schoolSlug}/fees/outstanding?academicYearId=${encodeURIComponent(scope.academicYearId)}`}
            cta="Review fee ledger"
          >
            {finance ? (
              <>
                <Metrics
                  rows={[
                    ["Collected / net payable", rate(finance.paid, finance.payable)],
                    ["Overdue balance", inr(finance.overdue)],
                    ["Due today – next 7 days", inr(finance.dueNext7)],
                    ["Overdue > 30 days", inr(finance.overdue30)],
                    ["Overdue > 60 days", inr(finance.overdue60)],
                    ["RTE waivers", inr(finance.rteWaivers)],
                  ]}
                />
                <p className="text-[11px] leading-5 text-muted-foreground">
                  Current active ledger, not a historical balance. Older debt bands overlap; do not add them together. Financial balances never contribute to student academic risk.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Fee evidence unavailable.
              </p>
            )}
          </SectionBlock>
        )}

        {permissions.admissions && (
          <SectionBlock
            title="Admission conversion intelligence"
            href={`/${schoolSlug}/admissions/reviews`}
            cta="Review applications"
          >
            {scope.sectionId ? (
              <p className="rounded-xl border border-dashed border-border bg-muted/20 p-3 text-sm text-muted-foreground">
                Clear the section filter to compare admissions; enquiries do not have a section.
              </p>
            ) : admissions ? (
              <>
                <Metrics
                  rows={[
                    ["Enquiries", admissions.enquiries],
                    ["Enquiries linked", rate(admissions.linked, admissions.enquiries)],
                    ["Applications", admissions.applications],
                    ["Conversion rate", rate(admissions.converted, admissions.applications)],
                    ["Awaiting review", admissions.pendingReview],
                    ["Approved, pending", admissions.approved],
                    ["Waitlisted", admissions.waitlisted],
                    ["Rejected", admissions.rejected],
                  ]}
                />
                <p className="text-[11px] leading-5 text-muted-foreground">
                  Records created in the selected dates; stages are current. Conversion is a share of applications, not of all enquiries.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Admission evidence unavailable.
              </p>
            )}
          </SectionBlock>
        )}

        {permissions.staff && (
          <SectionBlock
            title="Teacher workload intelligence"
            href={`/${schoolSlug}/timetable/teacher`}
            cta="Review timetable"
          >
            {scope.syllabusId || scope.branchId || scope.classId || scope.sectionId ? (
              <p className="rounded-xl border border-dashed border-border bg-muted/20 p-3 text-sm text-muted-foreground">
                Clear syllabus, branch, class and section filters to review whole-school weekly workload.
              </p>
            ) : staff ? (
              <>
                <Metrics
                  rows={[
                    ["Active teachers", staff.teachers],
                    ["No subject allocation", staff.unallocated],
                    ["No timetable slots", staff.withoutTimetable],
                    ["Weekly timetable slots", staff.weeklySlots],
                    ["Avg slots / teacher", staff.averageSlots],
                    ["Highest assigned slots", staff.maxSlots],
                  ]}
                />
                <p className="text-[11px] leading-5 text-muted-foreground">
                  Counts scheduled weekly slots, not worked hours. Consider duties, leave, class size, and subject difficulty before making staffing decisions.
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Workload evidence unavailable.
              </p>
            )}
          </SectionBlock>
        )}
      </CardContent>
    </Card>
  );
}
