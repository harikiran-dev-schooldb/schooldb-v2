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
    rows?: FeeRow[];
  };
};

type Props = {
  schoolSlug: string;
  allowCashfreePayments?: boolean;
};

export function FeeCollectionContainer({ schoolSlug, allowCashfreePayments = false }: Props) {
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);

  const [installments, setInstallments] = useState<Installment[]>([]);

  const [studentEnrollmentId, setStudentEnrollmentId] = useState<string | null>(
    null,
  );

  const [feesLoading, setFeesLoading] = useState(false);

  const [selectedInstallment, setSelectedInstallment] =
    useState<Installment | null>(null);

  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [cashfreeInstallment, setCashfreeInstallment] = useState<Installment | null>(null);

  const [feesError, setFeesError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);
  useEffect(()=>()=>{activeRequest.current?.abort();},[]);

  /* ---------------------------------------------------------------------- */
  /* Select Student                                                         */
  /* ---------------------------------------------------------------------- */

  async function selectStudent(student: Student) {
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const version = ++requestVersion.current;
    try {
      setInstallments([]);
      setStudentEnrollmentId(null);
      setFeesError(null);
      setSelectedStudent(student);
      setFeesLoading(true);

      const response = await fetch(
        `/api/v1/fees/student-details?studentId=${encodeURIComponent(
          student.id,
        )}`,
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
        <div className="w-full space-y-3"><div className="rounded-xl border bg-card p-3 text-sm"><p className="font-semibold">1. Find student · 2. Review dues · 3. Record payment</p><p className="mt-1 text-muted-foreground">Select the student before collecting. All receipts use the existing payment confirmation workflow.</p></div>
          <StudentFeeSearch onSelectStudent={selectStudent} />
        </div>
      ) : (
        <div className="w-full space-y-3">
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
              <Button type="button" variant="outline" className="mt-3" onClick={() => void selectStudent(selectedStudent)}>Retry fee details</Button>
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

            void selectStudent(selectedStudent);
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
            void selectStudent(selectedStudent);
          }}
        />
      ) : null}
    </>
  );
}
