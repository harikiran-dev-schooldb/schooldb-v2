"use client";

import { Activity, Banknote, Boxes, CircleDollarSign, HeartPulse, IndianRupee, ShieldCheck, TrendingUp, UsersRound, Wrench } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency, MetricCard, OperationsData } from "./shared";

export function ManagementAnalytics({ data }: { data: OperationsData }) {
  const metrics = data.metrics ?? {};
  const fees = Number(metrics.monthlyFees ?? 0);
  const expenses = Number(metrics.monthlyExpenses ?? 0);
  const payroll = Number(metrics.monthlyPayroll ?? 0);
  const operatingOutflow = expenses + payroll;
  const balance = fees - operatingOutflow;
  const staffTotal = Number(metrics.activeStaff ?? 0);
  const staffPresent = Number(metrics.presentStaff ?? 0);
  const staffAttendance = staffTotal ? Math.round((staffPresent / staffTotal) * 100) : 0;
  return <div className="space-y-4 pb-10 sm:space-y-5">
    <section className="rounded-2xl border border-border bg-card p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Management command centre</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-foreground">Live operational overview</h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-muted-foreground">People, campus safety, finance, health, inventory and maintenance signals combined for daily management review.</p>
        </div>
        <div className="shrink-0 rounded-xl border border-indigo-200/70 bg-indigo-50/70 px-4 py-3 dark:border-indigo-900/60 dark:bg-indigo-950/35">
          <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">Current-month operating position</p>
          <p className={`mt-1 text-2xl font-black tabular-nums ${balance >= 0 ? "text-foreground" : "text-rose-600 dark:text-rose-400"}`}>{formatCurrency(balance)}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Fees collected minus posted expenses &amp; payroll</p>
        </div>
      </div>
    </section>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><MetricCard label="Active students" value={String(metrics.activeStudents ?? 0)} icon={UsersRound} /><MetricCard label="Active staff" value={staffTotal} detail={`${staffAttendance}% marked present today`} icon={Activity} tone="emerald" /><MetricCard label="Visitors on campus" value={String(metrics.activeVisitors ?? 0)} icon={ShieldCheck} tone={Number(metrics.activeVisitors) ? "amber" : "emerald"} /><MetricCard label="Open maintenance" value={String(metrics.openMaintenance ?? 0)} icon={Wrench} tone={Number(metrics.openMaintenance) ? "amber" : "emerald"} /></div>
    <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]"><Card className="rounded-2xl shadow-xs"><CardHeader><CardTitle>Monthly financial snapshot</CardTitle><CardDescription>Operational cash signals for the current calendar month.</CardDescription></CardHeader><CardContent className="space-y-3"><FinanceRow label="Fees collected" value={fees} icon={IndianRupee} tone="text-emerald-700 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-300" /><FinanceRow label="School expenses" value={expenses} icon={CircleDollarSign} tone="text-amber-700 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-300" /><FinanceRow label="Generated payroll" value={payroll} icon={Banknote} tone="text-indigo-700 bg-indigo-50 dark:bg-indigo-500/15 dark:text-indigo-300" /><div className="flex items-center justify-between border-t pt-4"><div><p className="font-semibold">Operating position</p><p className="text-xs text-muted-foreground">Before other accruals and outstanding liabilities</p></div><p className={`text-xl font-black tabular-nums ${balance >= 0 ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}`}>{formatCurrency(balance)}</p></div></CardContent></Card><Card className="rounded-2xl shadow-xs"><CardHeader><CardTitle>Attention required</CardTitle><CardDescription>Items that may need management action today.</CardDescription></CardHeader><CardContent className="space-y-3"><Attention label="Pending staff leave" value={Number(metrics.pendingLeave ?? 0)} icon={UsersRound} /><Attention label="Low-stock inventory" value={Number(metrics.lowStock ?? 0)} icon={Boxes} /><Attention label="Health visits this month" value={Number(metrics.healthVisits ?? 0)} icon={HeartPulse} neutral /><Attention label="Open maintenance" value={Number(metrics.openMaintenance ?? 0)} icon={Wrench} /></CardContent></Card></div>
  </div>;
}

function FinanceRow({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof IndianRupee; tone: string }) { return <div className="flex items-center justify-between gap-4 rounded-2xl border p-4"><div className="flex items-center gap-3"><div className={`flex size-10 items-center justify-center rounded-xl ${tone}`}><Icon className="size-4" /></div><p className="font-semibold">{label}</p></div><p className="text-lg font-black">{formatCurrency(value)}</p></div>; }
function Attention({ label, value, icon: Icon, neutral }: { label: string; value: number; icon: typeof TrendingUp; neutral?: boolean }) { return <div className="flex items-center justify-between rounded-2xl border p-4"><div className="flex items-center gap-3"><Icon className={`size-5 ${!neutral && value ? "text-amber-600" : "text-muted-foreground"}`} /><span className="text-sm font-medium">{label}</span></div><span className={`text-lg font-black ${!neutral && value ? "text-amber-700" : ""}`}>{value}</span></div>; }
