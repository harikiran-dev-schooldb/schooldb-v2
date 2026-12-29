import { BookOpenCheck, CalendarClock, LibraryBig, RotateCcw } from "lucide-react";
import { SelfServiceEmptyState, SelfServicePage } from "@/components/self-service/SelfServicePage";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { getStudentLibraryPageData } from "@/features/self-service/service";
import { requireStudentAccess } from "@/lib/student-access";
import { WorkspaceFilters, WorkspacePagination } from "@/components/self-service/WorkspaceFilters";

export default async function StudentLibraryPage({ params, searchParams }: { params: Promise<{ schoolSlug: string; studentId: string }>; searchParams: Promise<{ status?: string; page?: string }> }) {
  const { schoolSlug, studentId } = await params; const { membership } = await requireStudentAccess(schoolSlug, studentId);
  const query = await searchParams;
  const { options, status, total, activeCount, pagination, loans, active, history } =
    await getStudentLibraryPageData({
      schoolId: membership.schoolId,
      studentId,
      status: query.status,
      page: query.page,
    });
  return <SelfServicePage title="My Library" description="Borrowed books, due dates, renewals and return history."><WorkspaceFilters filters={[{ name: "status", label: "Loan status", value: status, options }]} /><section className="premium-card p-4 sm:p-5"><LibraryBig className="size-5 text-primary" /><h2 className="mt-2 text-xl font-semibold tracking-tight">Your reading shelf</h2><p className="mt-1 text-sm text-muted-foreground">{activeCount} book{activeCount === 1 ? "" : "s"} currently borrowed.</p></section>{loans.length === 0 ? <Card><CardContent className="p-0"><SelfServiceEmptyState icon={BookOpenCheck} title="No matching loans" description="Books issued by the school library will appear here." className="min-h-60" /></CardContent></Card> : <>{status !== "RETURNED" && <LoanList title="Currently borrowed" loans={active} />}{history.length > 0 && <LoanList title="Return history" loans={history} />}</>}<WorkspacePagination page={pagination.page} pages={pagination.pages} total={total} /></SelfServicePage>;
}
function LoanList({ title, loans }: { title: string; loans: Array<{ id: string; issuedAt: Date; dueAt: Date; returnedAt: Date | null; renewedCount: number; fineAmount: { toString(): string }; copy: { barcode: string; book: { title: string; author: string; shelf: string | null } } }> }) { return <section className="space-y-4"><h3 className="text-xl font-bold">{title}</h3>{loans.length === 0 ? <Card><CardContent className="p-8 text-center text-sm text-muted-foreground">Nothing here right now.</CardContent></Card> : <div className="grid gap-4 md:grid-cols-2">{loans.map((loan) => { const overdue = !loan.returnedAt && loan.dueAt < new Date(); return <Card key={loan.id}><CardContent className="p-5"><div className="flex items-start justify-between gap-3"><div className="flex size-11 items-center justify-center rounded-2xl bg-brand-accent/10 text-brand-accent dark:text-brand-accent"><BookOpenCheck className="size-5" /></div><Badge variant={loan.returnedAt ? "success" : overdue ? "destructive" : "info"}>{loan.returnedAt ? "RETURNED" : overdue ? "OVERDUE" : "BORROWED"}</Badge></div><h4 className="mt-4 font-bold">{loan.copy.book.title}</h4><p className="mt-1 text-sm text-muted-foreground">{loan.copy.book.author}</p><div className="mt-4 space-y-2 border-t pt-4 text-sm"><p className="flex items-center gap-2"><CalendarClock className="size-4 text-brand-accent dark:text-brand-accent" />Due {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(loan.dueAt)}</p>{loan.renewedCount > 0 && <p className="flex items-center gap-2 text-muted-foreground"><RotateCcw className="size-4" />Renewed {loan.renewedCount} time{loan.renewedCount === 1 ? "" : "s"}</p>}<p className="text-xs text-muted-foreground">Copy {loan.copy.barcode}{loan.copy.book.shelf ? ` · Shelf ${loan.copy.book.shelf}` : ""}</p></div></CardContent></Card>; })}</div>}</section>; }
