"use client";

import { FormEvent, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookCopy, BookOpenCheck, LibraryBig, Plus, RotateCcw, Search, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { PaginationBar } from "@/components/common/PaginationBar";
import { SearchableStudentSelect } from "@/components/common/select/SearchableStudentSelect";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { refreshTable } from "@/lib/table-event";

export type LibraryData = {
  categories: Array<{ id: string; name: string }>;
  books: Array<{ id: string; accessionNo: string; isbn: string | null; title: string; author: string; publisher: string | null; edition: string | null; shelf: string | null; category: { name: string } | null; copies: Array<{ id: string; barcode: string; status: string }> }>;
  loans: Array<{ id: string; borrowerType: string; issuedAt: string; dueAt: string; returnedAt: string | null; renewedCount: number; fineAmount: string; notes: string | null; copy: { barcode: string; book: { title: string; author: string } }; studentEnrollment: { student: { fullName: string | null; admissionNo: string }; class: { name: string }; section: { name: string } } | null; teacher: { fullName: string; employeeId: string } | null }>;
};

async function save(action: string, data: unknown) { const response = await fetch("/api/v1/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, data }) }); const result = await response.json(); if (!response.ok || !result.success) throw new Error(result.message || "Unable to update library."); }
const object = (form: HTMLFormElement) => Object.fromEntries(new FormData(form));
const date = (value: string) => new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value));

type LibraryManagerProps = { data: LibraryData; academicYearId: string | null; teachers: Array<{ id: string; fullName: string; employeeId: string }>; canManage?: boolean };

export function LibraryManager({ canManage = true, ...props }: LibraryManagerProps) {
  return canManage ? <LibraryWorkspace {...props} /> : <LibraryReadOnly data={props.data} />;
}

function LibraryWorkspace({ data, academicYearId, teachers }: Omit<LibraryManagerProps, "canManage">) {
  const router = useRouter(); const [pending, startTransition] = useTransition();
  const [studentId, setStudentId] = useState(""); const [borrowerType, setBorrowerType] = useState("STUDENT"); const [teacherId, setTeacherId] = useState(""); const [search, setSearch] = useState("");
  const [bookPage, setBookPage] = useState(1); const [bookPageSize, setBookPageSize] = useState(12);
  const [loanPage, setLoanPage] = useState(1); const [loanPageSize, setLoanPageSize] = useState(10);
  const availableBooks = data.books.filter((book) => book.copies.some((copy) => copy.status === "AVAILABLE"));
  const activeLoans = useMemo(() => data.loans.filter((loan) => !loan.returnedAt), [data.loans]); const [now] = useState(() => Date.now());
  const filteredBooks = useMemo(() => { const query = search.trim().toLowerCase(); return query ? data.books.filter((book) => `${book.title} ${book.author} ${book.accessionNo} ${book.isbn || ""}`.toLowerCase().includes(query)) : data.books; }, [data.books, search]);


  const safeBookPage = Math.min(bookPage, Math.max(1, Math.ceil(filteredBooks.length / bookPageSize)));
  const paginatedBooks = useMemo(() => filteredBooks.slice((safeBookPage - 1) * bookPageSize, safeBookPage * bookPageSize), [filteredBooks, safeBookPage, bookPageSize]);
  const safeLoanPage = Math.min(loanPage, Math.max(1, Math.ceil(activeLoans.length / loanPageSize)));
  const paginatedLoans = useMemo(() => activeLoans.slice((safeLoanPage - 1) * loanPageSize, safeLoanPage * loanPageSize), [activeLoans, safeLoanPage, loanPageSize]);
  function submit(action: string, form: HTMLFormElement, extra: Record<string, unknown> = {}) { startTransition(async () => { try { await save(action, { ...object(form), ...extra }); toast.success("Library updated successfully."); form.reset(); refreshTable("library"); router.refresh(); } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to update library."); } }); }
  function action(name: string, payload: unknown) { startTransition(async () => { try { await save(name, payload); toast.success(name === "RETURN" ? "Book returned." : "Loan renewed for 14 days."); refreshTable("library"); router.refresh(); } catch (error) { toast.error(error instanceof Error ? error.message : "Unable to update loan."); } }); }
  const totalCopies = data.books.reduce((sum, book) => sum + book.copies.length, 0); const available = data.books.reduce((sum, book) => sum + book.copies.filter((copy) => copy.status === "AVAILABLE").length, 0); const overdue = activeLoans.filter((loan) => new Date(loan.dueAt).getTime() < now).length;
  return <div className="space-y-4 p-4 pb-10 sm:p-6">
    <section className="grid grid-cols-3 gap-3"><Metric value={totalCopies} label="Total copies" /><Metric value={available} label="Available copies" /><Metric value={overdue} label="Overdue loans" /></section>
    <Tabs defaultValue="catalog"><TabsList className="grid w-full grid-cols-2 sm:w-[420px]"><TabsTrigger value="catalog"><LibraryBig className="mr-2 size-4" />Catalog</TabsTrigger><TabsTrigger value="circulation"><BookOpenCheck className="mr-2 size-4" />Issue & return</TabsTrigger></TabsList>
      <TabsContent value="catalog" className="space-y-5"><div className="grid gap-5 xl:grid-cols-[0.65fr_1.35fr]">
        <Card><CardHeader><CardTitle>Add category</CardTitle><CardDescription>Organize the catalog for faster discovery.</CardDescription></CardHeader><CardContent><form className="flex gap-2" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); submit("CREATE_CATEGORY", e.currentTarget); }}><Input name="name" required placeholder="Science" /><Button disabled={pending} size="icon"><Plus className="size-4" /></Button></form><div className="mt-4 flex flex-wrap gap-2">{data.categories.map((category) => <Badge key={category.id} variant="outline">{category.name}</Badge>)}</div></CardContent></Card>
        <Card><CardHeader><CardTitle>Add book and copies</CardTitle><CardDescription>Copies receive automatic barcodes from the accession number.</CardDescription></CardHeader><CardContent><form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); submit("CREATE_BOOK", e.currentTarget); }}><div className="grid gap-4 sm:grid-cols-2"><Field label="Accession number"><Input name="accessionNo" required /></Field><Field label="ISBN"><Input name="isbn" /></Field></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Title"><Input name="title" required /></Field><Field label="Author"><Input name="author" required /></Field></div><div className="grid gap-4 sm:grid-cols-3"><Field label="Category"><Select name="categoryId" defaultValue="none"><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Uncategorized</SelectItem>{data.categories.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}</SelectContent></Select></Field><Field label="Shelf"><Input name="shelf" placeholder="A-12" /></Field><Field label="Number of copies"><Input name="copies" type="number" min="1" defaultValue="1" required /></Field></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Publisher"><Input name="publisher" /></Field><Field label="Edition"><Input name="edition" /></Field></div><Button disabled={pending}><Plus className="size-4" />Add to catalog</Button></form></CardContent></Card>
      </div><div className="flex items-center gap-2 rounded-2xl border bg-card p-3"><Search className="size-4 text-muted-foreground" /><Input value={search} onChange={(e) => setSearch(e.target.value)} className="border-0 shadow-none" placeholder="Search title, author, ISBN or accession number" /></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{paginatedBooks.length ? paginatedBooks.map((book) => <BookCard key={book.id} book={book} />) : <Empty text="No books found in the catalog." />}</div><PaginationBar page={safeBookPage} pageSize={bookPageSize} totalItems={filteredBooks.length} pageSizeOptions={[12, 24, 48]} onPageChange={setBookPage} onPageSizeChange={(next) => { setBookPageSize(next); setBookPage(1); }} itemLabel="books" /></TabsContent>
      <TabsContent value="circulation" className="grid gap-5 xl:grid-cols-[0.75fr_1.35fr]"><Card><CardHeader><CardTitle>Issue a book</CardTitle><CardDescription>The first available physical copy is reserved safely.</CardDescription></CardHeader><CardContent><form className="grid gap-4" onSubmit={(e: FormEvent<HTMLFormElement>) => { e.preventDefault(); submit("ISSUE", e.currentTarget, { borrowerType, borrowerId: borrowerType === "STUDENT" ? studentId : teacherId, academicYearId }); }}><Field label="Borrower type"><Select value={borrowerType} onValueChange={setBorrowerType}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="STUDENT">Student</SelectItem><SelectItem value="TEACHER">Teacher</SelectItem></SelectContent></Select></Field>{borrowerType === "STUDENT" ? <Field label="Student"><SearchableStudentSelect value={studentId} onChange={setStudentId} academicYearId={academicYearId ?? undefined} /></Field> : <Field label="Teacher"><Select value={teacherId} onValueChange={setTeacherId}><SelectTrigger><SelectValue placeholder="Choose teacher" /></SelectTrigger><SelectContent>{teachers.map((teacher) => <SelectItem key={teacher.id} value={teacher.id}>{teacher.fullName} · {teacher.employeeId}</SelectItem>)}</SelectContent></Select></Field>}<Field label="Book"><Select name="bookId"><SelectTrigger><SelectValue placeholder="Choose available book" /></SelectTrigger><SelectContent>{availableBooks.map((book) => <SelectItem key={book.id} value={book.id}>{book.title} · {book.copies.filter((copy) => copy.status === "AVAILABLE").length} available</SelectItem>)}</SelectContent></Select></Field><div className="grid gap-4 sm:grid-cols-2"><Field label="Issue date"><Input name="issuedAt" type="date" defaultValue={new Date(now).toISOString().slice(0,10)} required /></Field><Field label="Due date"><Input name="dueAt" type="date" required /></Field></div><Field label="Notes"><Textarea name="notes" /></Field><Button disabled={pending || (borrowerType === "STUDENT" ? !studentId : !teacherId)}><BookCopy className="size-4" />Issue book</Button></form></CardContent></Card><div className="space-y-4">{paginatedLoans.length ? paginatedLoans.map((loan) => <LoanCard key={loan.id} loan={loan} now={now} pending={pending} onReturn={(fineAmount) => action("RETURN", { loanId: loan.id, fineAmount })} onRenew={() => action("RENEW", { loanId: loan.id })} />) : <Empty text="No books are currently issued." />}<PaginationBar page={safeLoanPage} pageSize={loanPageSize} totalItems={activeLoans.length} onPageChange={setLoanPage} onPageSizeChange={(next) => { setLoanPageSize(next); setLoanPage(1); }} itemLabel="loans" /></div></TabsContent>
    </Tabs>
  </div>;
}
function LibraryReadOnly({ data }: { data: LibraryData }) { const activeLoans = data.loans.filter((loan) => !loan.returnedAt); return <div className="space-y-6 p-4 sm:p-6"><div className="rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-sm text-indigo-950 dark:border-indigo-500/25 dark:bg-indigo-500/10 dark:text-indigo-100"><p className="font-semibold">View-only library access</p><p className="mt-1 text-indigo-800 dark:text-indigo-200">You can review the catalog and current loans. A library manager is required to change records.</p></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{data.books.map((book) => <BookCard key={book.id} book={book} />)}</div><Card><CardHeader><CardTitle>Active loans</CardTitle><CardDescription>{activeLoans.length} books currently issued</CardDescription></CardHeader><CardContent className="space-y-3">{activeLoans.map((loan) => <div key={loan.id} className="rounded-xl border p-3"><p className="font-semibold">{loan.copy.book.title}</p><p className="mt-1 text-xs text-muted-foreground">{loan.studentEnrollment?.student.fullName || loan.teacher?.fullName || "Borrower"} · Due {date(loan.dueAt)}</p></div>)}</CardContent></Card></div>; }
function Metric({ value, label }: { value: number; label: string }) { return <div className="rounded-2xl border border-white/80 bg-white/70 p-4 shadow-sm backdrop-blur-sm"><p className="text-3xl font-black text-slate-950">{value}</p><p className="text-xs font-semibold text-slate-500">{label}</p></div>; }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div className="space-y-2"><Label>{label}</Label>{children}</div>; }
function Empty({ text }: { text: string }) { return <Card className="min-h-44"><CardContent className="flex flex-1 items-center justify-center p-8 text-center text-sm text-muted-foreground">{text}</CardContent></Card>; }
function BookCard({ book }: { book: LibraryData["books"][number] }) { const available = book.copies.filter((copy) => copy.status === "AVAILABLE").length; return <Card><CardHeader><div className="flex items-start justify-between gap-3"><div className="flex size-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300"><LibraryBig className="size-5" /></div><Badge variant={available ? "success" : "warning"}>{available} available</Badge></div><CardTitle className="mt-3">{book.title}</CardTitle><CardDescription>{book.author}</CardDescription></CardHeader><CardContent className="space-y-2 text-xs text-muted-foreground"><p>{book.accessionNo} · {book.copies.length} copies</p><p>{book.category?.name || "Uncategorized"}{book.shelf ? ` · Shelf ${book.shelf}` : ""}</p>{book.isbn && <p>ISBN {book.isbn}</p>}</CardContent></Card>; }
function LoanCard({ loan, now, pending, onReturn, onRenew }: { loan: LibraryData["loans"][number]; now: number; pending: boolean; onReturn: (fine: number) => void; onRenew: () => void }) {
  const [returnOpen, setReturnOpen] = useState(false);
  const [fineAmount, setFineAmount] = useState("0");
  const overdue = new Date(loan.dueAt).getTime() < now;
  const borrower = loan.studentEnrollment
    ? `${loan.studentEnrollment.student.fullName || loan.studentEnrollment.student.admissionNo} · ${loan.studentEnrollment.class.name} ${loan.studentEnrollment.section.name}`
    : `${loan.teacher?.fullName} · ${loan.teacher?.employeeId}`;

  function requestReturn() {
    setFineAmount("0");
    setReturnOpen(true);
  }

  function confirmReturn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const fine = overdue ? Number(fineAmount) : 0;

    if (!Number.isFinite(fine) || fine < 0) {
      toast.error("Enter a valid fine amount of ₹0 or more.");
      return;
    }

    setReturnOpen(false);
    onReturn(fine);
  }

  return (
    <>
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap gap-2">
                <Badge variant={overdue ? "destructive" : "info"}>
                  {overdue ? "OVERDUE" : "ISSUED"}
                </Badge>
                <Badge variant="outline">{loan.borrowerType}</Badge>
              </div>
              <h3 className="mt-3 font-bold">{loan.copy.book.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{borrower}</p>
            </div>
            <span className="text-xs font-semibold text-muted-foreground">
              {loan.copy.barcode}
            </span>
          </div>

          <div className="mt-4 grid gap-2 border-t pt-4 text-sm sm:grid-cols-2">
            <p>Issued {date(loan.issuedAt)}</p>
            <p className={overdue ? "font-bold text-destructive" : ""}>
              Due {date(loan.dueAt)}
            </p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={pending || loan.renewedCount >= 2}
              onClick={onRenew}
            >
              <RotateCcw className="size-3.5" />
              Renew ({loan.renewedCount}/2)
            </Button>
            <Button size="sm" disabled={pending} onClick={requestReturn}>
              <Undo2 className="size-3.5" />
              Return book
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={returnOpen}
        onOpenChange={(open) => {
          if (!pending) setReturnOpen(open);
        }}
      >
        <DialogContent className="gap-0 overflow-hidden rounded-3xl border-border/70 bg-background p-0 shadow-2xl sm:max-w-md">
          <form onSubmit={confirmReturn}>
            <DialogHeader className="relative overflow-hidden border-b border-border/60 bg-gradient-to-br from-primary/[0.1] via-primary/[0.025] to-transparent px-6 py-6 text-left">
              <div className="absolute -right-10 -top-10 size-32 rounded-full bg-primary/15 blur-3xl" />
              <div className="relative flex items-start gap-4">
                <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-sm ring-1 ring-primary/15">
                  <Undo2 className="size-5" />
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">
                    Library return
                  </p>
                  <DialogTitle className="mt-1 text-xl">
                    Confirm book return
                  </DialogTitle>
                  <DialogDescription className="mt-1">
                    Review the loan and record any applicable fine before returning the copy.
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>

            <div className="space-y-4 px-6 py-5">
              <div className="rounded-2xl border border-border/70 bg-muted/25 p-4">
                <p className="font-semibold text-foreground">
                  {loan.copy.book.title}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{borrower}</p>
                <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Copy {loan.copy.barcode}</span>
                  <span>Due {date(loan.dueAt)}</span>
                </div>
              </div>

              {overdue ? (
                <div className="space-y-2">
                  <Label htmlFor={`fine-${loan.id}`}>Fine amount (₹)</Label>
                  <Input
                    id={`fine-${loan.id}`}
                    type="number"
                    min="0"
                    step="0.01"
                    inputMode="decimal"
                    value={fineAmount}
                    onChange={(event) => setFineAmount(event.target.value)}
                    className="h-11 rounded-xl"
                    autoFocus
                    required
                  />
                  <p className="text-xs leading-5 text-amber-700">
                    This loan is overdue. Enter ₹0 if the fine is being waived.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs leading-5 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-500/15 dark:text-emerald-200">
                  This book is being returned on time. No fine will be recorded.
                </div>
              )}
            </div>

            <DialogFooter className="border-t border-border/60 bg-muted/[0.3] px-6 py-4">
              <Button
                type="button"
                variant="outline"
                disabled={pending}
                onClick={() => setReturnOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                <Undo2 className="size-4" />
                Confirm return
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
