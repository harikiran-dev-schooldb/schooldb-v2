"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Cake,
  CalendarDays,
  Gift,
  Loader2,
  Send,
  PartyPopper,
  Users,
  Clock3,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";

import { PageHeader } from "@/components/common/PageHeader";
import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

type BirthdayStudent = {
  id: string;
  admissionNo: string;
  fullName: string | null;
  dob: string;
  imageUrl: string | null;
  whatsappOptIn: boolean;
  birthdayMonth: number;
  birthdayDay: number;
  nextBirthday: string;
  ageTurning: number;
  wishStatus: {
    status: string;
    sentCount: number;
    deliveredCount: number;
    readCount: number;
    failedCount: number;
  } | null;
  enrollments: Array<{
    class: { name: string };
    section: { name: string };
  }>;
};

type ResponseData = {
  birthdays: BirthdayStudent[];
  next7: BirthdayStudent[];
  thisMonth: BirthdayStudent[];
  total: number;
};

const EMPTY: ResponseData = {
  birthdays: [],
  next7: [],
  thisMonth: [],
  total: 0,
};

function birthdayDate(student: BirthdayStudent) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
  }).format(new Date(student.nextBirthday));
}

function StudentCard({
  student,
  showDate = false,
  onWish,
  sending = false,
}: {
  student: BirthdayStudent;
  showDate?: boolean;
  onWish?: (student: BirthdayStudent) => void;
  sending?: boolean;
}) {
  const enrollment = student.enrollments[0];

  return (
    <Link href={`students/${student.id}`} className="group block h-full">
      <Card className="premium-card h-full overflow-hidden transition-colors group-hover:border-primary/30">
        <CardContent className="flex items-center gap-3 p-4">
          {student.imageUrl ? (
            // URLs can come from each school's configured image provider.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={student.imageUrl}
              alt=""
              className="size-11 shrink-0 rounded-xl object-cover ring-1 ring-border"
            />
          ) : (
            <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-base font-bold text-primary">
              {student.fullName?.charAt(0) || "S"}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate font-bold tracking-tight text-foreground">
                {student.fullName || "Unnamed Student"}
              </p>
              {showDate && (
                <Badge variant="outline" className="rounded-full border-primary/15 bg-primary/[0.035] text-[11px] font-bold text-primary dark:border-primary/30 dark:bg-primary/15 dark:text-primary">{birthdayDate(student)}</Badge>
              )}
            </div>

            <p className="mt-1 text-xs font-medium text-slate-500">
              {student.admissionNo}
              {enrollment
                ? ` · ${enrollment.class.name} - ${enrollment.section.name}`
                : ""}
              {" · Turns "}
              {student.ageTurning}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              {student.whatsappOptIn ? (
                <Badge variant="secondary" className="rounded-full bg-emerald-50 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-300 dark:hover:bg-emerald-500/20">
                  <CheckCircle2 className="mr-1 size-3" />
                  WhatsApp enabled
                </Badge>
              ) : (
                <Badge variant="outline" className="rounded-full text-[10px] font-medium text-slate-500">WhatsApp not opted in</Badge>
              )}
              {student.wishStatus && (
                <Badge variant="outline" className="rounded-full text-[10px] font-semibold">{student.wishStatus.status}</Badge>
              )}
            </div>
          </div>

          {onWish && (
            <button
              type="button"
              disabled={!student.whatsappOptIn || sending}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                onWish(student);
              }}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-primary/15 bg-primary/5 px-3 text-xs font-bold text-primary transition-colors hover:bg-primary/10 disabled:opacity-50 dark:border-primary/30 dark:bg-primary/15 dark:text-primary dark:hover:bg-primary/25"
            >
              {sending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Send className="size-3.5" />
              )}
              {student.wishStatus ? "Retry" : "Send Wish"}
            </button>
          )}

          {!onWish && <ChevronRight className="size-4 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />}
        </CardContent>
      </Card>
    </Link>
  );
}

export default function BirthdaysPage() {
  const [data, setData] = useState<ResponseData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [weekPage, setWeekPage] = useState(1);
  const [monthPage, setMonthPage] = useState(1);
  const [monthPageSize, setMonthPageSize] = useState(12);

  async function load() {
    try {
      const response = await fetch("/api/v1/birthdays", {
        cache: "no-store",
      });
      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(json.message || "Failed to load birthdays.");
      }

      setData(json.data);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to load birthdays.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // Initial client-side fetch. The async loader owns the loading/data state updates.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  async function sendWish(student: BirthdayStudent) {
    setSendingId(student.id);

    try {
      const response = await fetch(
        `/api/v1/birthdays/${student.id}/wish`,
        { method: "POST" },
      );
      const json = await response.json();

      if (!response.ok || !json.success) {
        throw new Error(json.message || "Unable to send birthday wish.");
      }

      toast.success(json.message || "Birthday wish processed.");
      await load();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to send birthday wish.",
      );
    } finally {
      setSendingId(null);
    }
  }

  return (
    <div className="schooldb-page-enter space-y-4 pb-8 sm:space-y-5">
      <PageHeader
        eyebrow="Student life"
        title="Birthdays"
        description={
          loading
            ? "Today's celebrations and upcoming student birthdays."
            : `Today's celebrations and upcoming student birthdays · ${data.birthdays.length} ${data.birthdays.length === 1 ? "birthday" : "birthdays"} today.`
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Card className="premium-card">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Today</p>
              <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-foreground">{loading ? "—" : data.birthdays.length}</p>
              <p className="mt-1 text-[11px] text-slate-500">Celebrating today</p>
            </div>
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-accent/5 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent">
              <Cake className="size-4.5" />
            </div>
          </CardContent>
        </Card>

        <Card className="premium-card">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">This Week</p>
              <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-foreground">{loading ? "—" : data.next7.length}</p>
              <p className="mt-1 text-[11px] text-slate-500">Coming up soon</p>
            </div>
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-accent/5 text-brand-accent dark:bg-brand-accent/15">
              <Clock3 className="size-4.5" />
            </div>
          </CardContent>
        </Card>

        <Card className="premium-card col-span-2 sm:col-span-1">
          <CardContent className="flex items-center justify-between gap-3 p-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">This Month</p>
              <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-foreground">{loading ? "—" : data.thisMonth.length}</p>
              <p className="mt-1 text-xs text-slate-500">Monthly celebrations</p>
            </div>
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent dark:bg-brand-accent/15 dark:text-brand-accent">
              <CalendarDays className="size-4.5" />
            </div>
          </CardContent>
        </Card>
      </div>

      {loading ? (
        <div className="flex min-h-52 items-center justify-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" />
          Loading birthdays...
        </div>
      ) : (
        <>
          <section className="premium-card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 md:px-7">
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-accent/5 text-brand-accent ring-1 ring-brand-accent/15 dark:bg-brand-accent/15 dark:text-brand-accent dark:ring-brand-accent/25"><PartyPopper className="size-4" /></div>
              <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-accent">Celebrate Today</p>
              <h2 className="mt-0.5 text-lg font-bold text-slate-950">Today&apos;s Birthdays</h2>
              <p className="text-xs text-slate-500">Students celebrating today.</p></div>
            </div>
            <div className="p-4 md:p-6">
            {data.birthdays.length ? (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.birthdays.map((student) => (
                  <StudentCard
                    key={student.id}
                    student={student}
                    onWish={sendWish}
                    sending={sendingId === student.id}
                  />
                ))}
              </div>
            ) : (
              <Card>
                <CardContent className="flex min-h-36 flex-col items-center justify-center">
                  <Gift className="size-8 text-brand-accent" />
                  <p className="mt-2 text-sm text-muted-foreground">
                    No birthdays today.
                  </p>
                </CardContent>
              </Card>
            )}
            </div>
          </section>

          <section className="premium-card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 md:px-7">
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-accent/5 text-brand-accent ring-1 ring-brand-accent/15 dark:bg-brand-accent/15 dark:text-brand-accent dark:ring-brand-accent/25"><Clock3 className="size-4" /></div>
              <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-accent">Coming Up</p>
              <h2 className="mt-0.5 text-lg font-bold text-slate-950">This Week</h2>
              <p className="text-xs text-slate-500">Birthdays coming up in the next seven days.</p></div>
            </div>
            <div className="p-4 md:p-6">
            {data.next7.length ? (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {data.next7.slice((weekPage - 1) * 12, weekPage * 12).map((student) => (
                    <StudentCard
                      key={student.id}
                      student={student}
                      showDate
                    />
                  ))}
                </div>
                <PaginationBar
                  page={weekPage}
                  pageSize={12}
                  totalItems={data.next7.length}
                  itemLabel="students"
                  onPageChange={setWeekPage}
                />
              </div>
            ) : (
              <div className="flex min-h-28 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 text-center"><Clock3 className="mb-2 size-6 text-slate-300" /><p className="text-sm text-slate-500">No birthdays this week.</p></div>
            )}
            </div>
          </section>

          <section className="premium-card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-5 md:px-7">
              <div className="flex size-10 items-center justify-center rounded-xl bg-brand-accent/10 text-brand-accent ring-1 ring-brand-accent/20 dark:bg-brand-accent/15 dark:text-brand-accent dark:ring-brand-accent/25"><Users className="size-4" /></div>
              <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-brand-accent">Monthly View</p>
              <h2 className="mt-0.5 text-lg font-bold text-slate-950">This Month</h2>
              <p className="text-xs text-slate-500">All student birthdays in the current month.</p></div>
            </div>
            <div className="p-4 md:p-6">
            {data.thisMonth.length ? (
              <div className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {data.thisMonth.slice((monthPage - 1) * monthPageSize, monthPage * monthPageSize).map((student) => (
                    <StudentCard
                      key={student.id}
                      student={student}
                      showDate
                    />
                  ))}
                </div>
                <PaginationBar
                  page={monthPage}
                  pageSize={monthPageSize}
                  pageSizeOptions={[12, 24, 48]}
                  totalItems={data.thisMonth.length}
                  itemLabel="students"
                  onPageChange={setMonthPage}
                  onPageSizeChange={(nextSize) => {
                    setMonthPageSize(nextSize);
                    setMonthPage(1);
                  }}
                />
              </div>
            ) : (
              <div className="flex min-h-28 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/60 text-center"><Gift className="mb-2 size-6 text-slate-300" /><p className="text-sm text-slate-500">No birthdays this month.</p></div>
            )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
