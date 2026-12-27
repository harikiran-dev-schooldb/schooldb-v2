"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

import { SelectedStudentCard } from "@/features/student-fees/components/SelectedStudentCard";
import {
  FeeTermsCard,
  type Installment,
} from "@/features/student-fees/components/FeeTermsCard";
import { RecordFeePaymentDialog } from "@/features/student-fees/components/RecordFeePaymentDialog";
import { StaffCashfreePaymentDialog } from "@/features/online-payments/components/StaffCashfreeQrDialog";
import { StaffEasebuzzPaymentDialog } from "@/features/online-payments/components/StaffEasebuzzPaymentDialog";
import { StudentFeeSearch } from "./StudentFeeSearch";

type Student = {
  id: string;
  admissionNo: string;
  fullName: string | null;

  className: string | null;
  sectionName: string | null;
};

type FeeRow = {
  id: string;

  installmentName: string;
  sequence: number;

  dueDate: string;

  payableAmount: number;
  paidAmount: number;
  outstanding: number;

  status: "PAID" | "PENDING" | "PARTIAL";

  studentEnrollmentId: string;
  studentFeeId: string;

  feePlan: {
    id: string;
    name: string;
  };

  feeCategory: {
    name: string;
  };
};

type FeeDetailsResponse = {
  success?: boolean;
  message?: string;
  data?: {
    studentEnrollmentId?: string | null;
    academicYearId?: string;
    academicYears?: { id: string; name: string; active: boolean }[];
    rows?: FeeRow[];
  };
};

type Props = {
  schoolSlug: string;
  allowCashfreePayments?: boolean;
  allowEasebuzzPayments?: boolean;
  allowPartialTermPayments?: boolean;
};

export function FeeCollectionContainer({
  schoolSlug,
  allowCashfreePayments = false,
  allowEasebuzzPayments = false,
  allowPartialTermPayments = false,
}: Props) {
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  const [installments, setInstallments] = useState<Installment[]>([]);

  const [studentEnrollmentId, setStudentEnrollmentId] = useState<string | null>(
    null,
  );

  const [feesLoading, setFeesLoading] = useState(false);
  const [feeYears,setFeeYears]=useState<{id:string;name:string;active:boolean}[]>([]);
  const [feeYear,setFeeYear]=useState("");

  const [selectedInstallment, setSelectedInstallment] =
    useState<Installment | null>(null);

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [cashfreeInstallment, setCashfreeInstallment] = useState<Installment | null>(null);
  const [easebuzzInstallment, setEasebuzzInstallment] = useState<Installment | null>(null);

  const [feesError, setFeesError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(()=>()=>{activeRequest.current?.abort();},[]);

  /* ---------------------------------------------------------------------- */
  /* Select Student                                                         */
  /* ---------------------------------------------------------------------- */

  async function selectStudent(student: Student, academicYearId?:string) {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const version = ++requestVersion.current;
    try {
      setInstallments([]);
      setStudentEnrollmentId(null);
      setSelectedInstallment(null);
      setPaymentDialogOpen(false);
      setCashfreeInstallment(null);
      if(!academicYearId){setFeeYear("");setFeeYears([]);}
      setFeesError(null);
      setSelectedStudent(student);
      setFeesLoading(true);

      const response = await fetch(
        `/api/v1/fees/student-details?studentId=${encodeURIComponent(
          student.id,
        )}${academicYearId?`&academicYearId=${encodeURIComponent(academicYearId)}`:""}`,
        {
          cache: "no-store",
          signal: controller.signal,
        },
      );

      const text = await response.text();
      if (version !== requestVersion.current || controller.signal.aborted) return;

      let result: FeeDetailsResponse = {};

      try {
        result = text ? JSON.parse(text) : {};
      } catch {
        setFeesError("Unable to read fee details. Please retry.");
        return;
      }

      if (!response.ok || !result.success) {
        setFeesError(
          result.message || "Unable to load fee details for this student.",
        );

        return;
      }

      const rows: FeeRow[] = result.data?.rows ?? [];

      setStudentEnrollmentId(result.data?.studentEnrollmentId ?? null);
      setFeeYear(result.data?.academicYearId??"");
      setFeeYears(result.data?.academicYears??[]);

      setInstallments(
        rows.map((row) => ({
          id: row.id,
          name: row.installmentName,
          sequence: row.sequence,
          dueDate: row.dueDate,
          payableAmount: Number(row.payableAmount),
          paidAmount: Number(row.paidAmount),
          outstanding: Number(row.outstanding),
          status: row.status,
          studentFeeId: row.studentFeeId,
          feePlanId: row.feePlan.id,
          feePlanName: row.feePlan.name,
          feeCategoryName: row.feeCategory.name,
        })),
      );
    } catch {
      if (version === requestVersion.current && !controller.signal.aborted) setFeesError("Unable to load fee details. Please retry.");
    } finally {
      if (version === requestVersion.current && !controller.signal.aborted) setFeesLoading(false);
    }
  }

  /* ---------------------------------------------------------------------- */
  /* Reset Student                                                          */
  /* ---------------------------------------------------------------------- */

  function resetStudent() {
    ++requestVersion.current;
    activeRequest.current?.abort();
    setFeesLoading(false);
    setSelectedStudent(null);
    setFeeYear("");setFeeYears([]);

    setInstallments([]);

    setStudentEnrollmentId(null);

    setSelectedInstallment(null);

    setPaymentDialogOpen(false);
    setCashfreeInstallment(null);
    setFeesError(null);
  }

  /* ---------------------------------------------------------------------- */
  /* Collect                                                                */
  /* ---------------------------------------------------------------------- */

  function handleCollect(installment: Installment) {
    if (feesLoading || feesError || !studentEnrollmentId || installment.outstanding <= 0) return;
    setSelectedInstallment(installment);

    setPaymentDialogOpen(true);
  }

  /* ---------------------------------------------------------------------- */
  /* Render                                                                 */
  /* ---------------------------------------------------------------------- */

  return (
    <>
      {!selectedStudent ? (
        <div className="w-full space-y-3">
          <div className="rounded-2xl border border-indigo-200/70 bg-indigo-50/50 p-3.5 sm:p-4 dark:border-indigo-400/20 dark:bg-indigo-400/8">
            <ol className="grid gap-2 text-xs font-semibold text-indigo-900 sm:grid-cols-3 dark:text-indigo-200">
              {["Find student", "Review dues", "Record payment"].map((step, index) => (
                <li key={step} className="flex items-center gap-2">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-indigo-600 text-[11px] font-bold text-white dark:bg-indigo-400 dark:text-indigo-950">{index + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
            <p className="mt-2.5 text-xs leading-5 text-muted-foreground">Select a student to begin. Every receipt uses the existing payment confirmation workflow.</p>
          </div>
          <StudentFeeSearch onSelectStudent={student=>void selectStudent(student)} />
        </div>
      ) : (
        <div className="w-full space-y-3">
          {feeYears.length>0&&<div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3"><label className="text-sm font-semibold">Fee academic year <select aria-label="Fee academic year" value={feeYear} disabled={feesLoading||paymentDialogOpen||Boolean(cashfreeInstallment)} onChange={e=>void selectStudent(selectedStudent,e.target.value)} className="ml-2 min-h-10 rounded-lg border bg-card px-3">{feeYears.map(year=><option key={year.id} value={year.id}>{year.name}{year.active?" (current)":""}</option>)}</select></label><span className="text-xs text-muted-foreground">Balances and receipts are limited to the selected enrollment year.</span></div>}
          <SelectedStudentCard
            student={selectedStudent}
            installments={installments}
            onChangeStudent={resetStudent}
          />

          {feesLoading ? (
            <FeeTermsCard installments={[]} loading onCollect={handleCollect} />
          ) : feesError ? (
            <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-destructive/30 bg-destructive/5 p-5 text-center">
              <h3 className="font-semibold text-foreground">
                Unable to load fee details
              </h3>

              <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                {feesError}
              </p>
              <Button type="button" variant="outline" className="mt-3" onClick={() => void selectStudent(selectedStudent,feeYear||undefined)}>Retry fee details</Button>
            </div>
          ) : installments.length === 0 ? (
            <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/30 p-5 text-center">
              <h3 className="font-semibold text-foreground">No fees assigned</h3>

              <p className="mt-2 max-w-lg text-sm text-muted-foreground">
                No fee installments have been assigned to this student yet.
              </p>
            </div>
          ) : (
            <FeeTermsCard
              installments={installments}
              loading={false}
              onCollect={handleCollect}
              onCashfreePayment={allowCashfreePayments ? setCashfreeInstallment : undefined}
              onEasebuzzPayment={allowEasebuzzPayments ? setEasebuzzInstallment : undefined}
            />
          )}
        </div>
      )}

      {selectedStudent && studentEnrollmentId && selectedInstallment && (
        <RecordFeePaymentDialog
          open={paymentDialogOpen}
          onOpenChange={(open) => {
            setPaymentDialogOpen(open);

            if (!open) {
              setSelectedInstallment(null);
            }
          }}
          schoolSlug={schoolSlug}
          studentEnrollmentId={studentEnrollmentId}
          initialInstallmentId={selectedInstallment.id}
          allowPartialTermPayments={allowPartialTermPayments}
          installments={installments
            .filter((installment) => installment.outstanding > 0)
            .map((installment) => ({
              id: installment.id,
              name: installment.name,
              payableAmount: installment.payableAmount,
              paidAmount: installment.paidAmount,
              outstanding: installment.outstanding,
              sequence: installment.sequence,
              dueDate: installment.dueDate,
              feePlanId: installment.feePlanId,
              feePlanName: installment.feePlanName,
              feeCategoryName: installment.feeCategoryName,
              status: installment.status,
            }))}
          onSuccess={() => {
            setSelectedInstallment(null);

            void selectStudent(selectedStudent,feeYear||undefined);
          }}
        />
      )}

      {selectedStudent && cashfreeInstallment ? (
        <StaffCashfreePaymentDialog
          open
          onOpenChange={(open) => {
            if (!open) setCashfreeInstallment(null);
          }}
          schoolSlug={schoolSlug}
          student={selectedStudent}
          allowPartialTermPayments={allowPartialTermPayments}
          installments={installments
            .filter((installment) => installment.outstanding > 0)
            .map((installment) => ({
              id: installment.id,
              name: installment.name,
              outstanding: installment.outstanding,
              studentFeeId: installment.studentFeeId ?? "",
              sequence: installment.sequence ?? 0,
            }))}
          initialInstallmentId={cashfreeInstallment.id}
          onSuccess={() => {
            void selectStudent(selectedStudent,feeYear||undefined);
          }}
        />
      ) : null}

      {selectedStudent && easebuzzInstallment ? (
        <StaffEasebuzzPaymentDialog
          open
          onOpenChange={(open) => {
            if (!open) setEasebuzzInstallment(null);
          }}
          schoolSlug={schoolSlug}
          student={selectedStudent}
          installment={{
            id: easebuzzInstallment.id,
            name: easebuzzInstallment.name,
            outstanding: easebuzzInstallment.outstanding,
            studentFeeId: easebuzzInstallment.studentFeeId ?? "",
            sequence: easebuzzInstallment.sequence ?? 0,
          }}
          onSuccess={() => {
            void selectStudent(selectedStudent, feeYear || undefined);
          }}
        />
      ) : null}
    </>
  );
}
