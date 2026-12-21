"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  IndianRupee,
  LoaderCircle,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { PaginationBar } from "@/components/common/PaginationBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { formatCurrency, formatDate } from "@/lib/self-service-format";

type VerificationRow = {
  id: string;
  utr: string;
  amount: number;
  status: "PENDING" | "APPROVED" | "REJECTED";
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  student: {
    id: string;
    admissionNo: string;
    fullName: string | null;
    class: string;
    section: string;
  };
  installments: Array<{
    id: string;
    name: string;
    category: string;
    amount: number;
  }>;
  reviewedBy: string | null;
  receiptNo: string | null;
  feePaymentId: string | null;
};

export function DirectUpiVerificationTable({
  schoolSlug,
  rows,
}: {
  schoolSlug: string;
  rows: VerificationRow[];
}) {
  const router = useRouter();
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<VerificationRow | null>(null);
  const [reason, setReason] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const orderedRows = useMemo(
    () =>
      [...rows].sort((a, b) => {
        if (a.status === b.status) {
          return (
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
        }
        if (a.status === "PENDING") return -1;
        if (b.status === "PENDING") return 1;
        return (
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }),
    [rows],
  );

  const totalPages = Math.max(1, Math.ceil(orderedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const visibleRows = useMemo(
    () =>
      orderedRows.slice((safePage - 1) * pageSize, safePage * pageSize),
    [orderedRows, safePage, pageSize],
  );

  const pendingCount = rows.filter((row) => row.status === "PENDING").length;
  const pendingAmount = rows
    .filter((row) => row.status === "PENDING")
    .reduce((sum, row) => sum + row.amount, 0);

  async function review(
    row: VerificationRow,
    action: "APPROVE" | "REJECT",
    rejectionReason?: string,
  ) {
    setWorkingId(row.id);
    try {
      const response = await fetch(
        `/api/v1/direct-upi/submissions/${encodeURIComponent(row.id)}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            schoolSlug,
            action,
            ...(rejectionReason ? { reason: rejectionReason } : {}),
          }),
        },
      );
      const result = (await response.json()) as {
        success: boolean;
        message?: string;
      };
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to review this payment.");
      }

      toast.success(
        action === "APPROVE"
          ? "UPI payment verified and receipt created."
          : "UPI verification request rejected.",
      );
      setRejecting(null);
      setReason("");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Unable to review this payment.",
      );
    } finally {
      setWorkingId(null);
    }
  }

  function openReject(row: VerificationRow) {
    setRejecting(row);
    setReason("");
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-xs ring-1 ring-amber-500/20 dark:ring-amber-400/20 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Awaiting Verification
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-amber-600 tabular-nums dark:text-amber-400">
                {pendingCount}
              </p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-amber-500/12 text-amber-600 dark:bg-amber-500/20 dark:text-amber-300">
              <Clock3 className="size-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-muted-foreground">
            Direct UPI submissions waiting for bank statement match
          </p>
        </div>

        <div className="rounded-2xl border border-border/70 bg-card p-4 shadow-xs ring-1 ring-emerald-500/15 dark:ring-emerald-400/20 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pending UPI Amount
              </p>
              <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-600 tabular-nums dark:text-emerald-400">
                {formatCurrency(pendingAmount)}
              </p>
            </div>
            <span className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-300">
              <IndianRupee className="size-5" />
            </span>
          </div>
          <p className="mt-2.5 text-xs text-muted-foreground">
            Total value across pending verification requests
          </p>
        </div>
      </div>

      {orderedRows.length ? (
        <div className="space-y-4">
          {visibleRows.map((row) => (
            <Card
              key={row.id}
              className={
                row.status === "PENDING"
                  ? "rounded-2xl border-amber-500/35 bg-card shadow-xs ring-1 ring-amber-500/15 dark:border-amber-400/30 dark:ring-amber-400/15"
                  : "rounded-2xl border-border/70 bg-card shadow-xs"
              }
            >
              <CardHeader className="gap-3 pb-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base font-bold tracking-tight">
                      {row.student.fullName || row.student.admissionNo}
                    </CardTitle>
                    <Badge
                      variant={
                        row.status === "APPROVED"
                          ? "success"
                          : row.status === "REJECTED"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {row.status === "PENDING"
                        ? "PENDING VERIFICATION"
                        : row.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Adm. {row.student.admissionNo} · {row.student.class}{" "}
                    {row.student.section}
                  </p>
                </div>
                <p className="text-xl font-bold tracking-tight tabular-nums">
                  {formatCurrency(row.amount)}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 rounded-xl border border-border/60 bg-muted/25 p-3.5 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      UTR / reference
                    </p>
                    <p className="mt-1 font-mono text-sm font-semibold">
                      {row.utr}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Submitted
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      {formatDate(row.createdAt)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Installments
                    </p>
                    <p className="mt-1 text-sm font-semibold tabular-nums">
                      {row.installments.length}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {row.installments.map((installment) => (
                    <div
                      key={installment.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border/70 px-3.5 py-2 text-sm"
                    >
                      <span>
                        <span className="font-semibold">{installment.name}</span>
                        <span className="text-muted-foreground">
                          {" "}
                          · {installment.category}
                        </span>
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(installment.amount)}
                      </span>
                    </div>
                  ))}
                </div>

                {row.rejectionReason ? (
                  <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-3.5 text-sm text-rose-700 dark:border-rose-400/25 dark:bg-rose-500/15 dark:text-rose-200">
                    <span className="font-semibold">Rejection reason:</span>{" "}
                    {row.rejectionReason}
                  </div>
                ) : null}

                {row.status === "APPROVED" &&
                row.receiptNo &&
                row.feePaymentId ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-3.5 dark:border-emerald-400/25 dark:bg-emerald-500/15">
                    <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-200">
                      <ShieldCheck className="size-4 shrink-0" />
                      <span>
                        Verified
                        {row.reviewedBy ? ` by ${row.reviewedBy}` : ""} ·
                        Receipt {row.receiptNo}
                      </span>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link
                        href={`/${schoolSlug}/fees/receipts/${row.feePaymentId}`}
                      >
                        View receipt
                      </Link>
                    </Button>
                  </div>
                ) : null}

                {row.status === "PENDING" ? (
                  <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
                    <Button
                      variant="outline"
                      onClick={() => openReject(row)}
                      disabled={workingId === row.id}
                      className="border-rose-500/30 text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:border-rose-400/30 dark:text-rose-400 dark:hover:bg-rose-500/20 dark:hover:text-rose-300"
                    >
                      <XCircle className="size-4" />
                      Reject
                    </Button>
                    <ConfirmDialog
                      eyebrow="Payment verification"
                      title="Verify this UPI payment?"
                      description="Confirm that this credit appears in the school's bank statement."
                      details={[
                        {
                          label: "Student",
                          value:
                            row.student.fullName || row.student.admissionNo,
                        },
                        { label: "Amount", value: formatCurrency(row.amount) },
                        { label: "UTR", value: row.utr },
                        {
                          label: "Installments",
                          value: row.installments.length,
                        },
                      ]}
                      consequence="Approval records the fee payment and creates an official receipt. Void the payment later if this approval was incorrect."
                      confirmLabel="Verify & create receipt"
                      tone="warning"
                      pending={workingId === row.id}
                      onConfirm={() => void review(row, "APPROVE")}
                      trigger={
                        <Button
                          type="button"
                          disabled={workingId === row.id}
                          className="bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                        >
                          {workingId === row.id ? (
                            <LoaderCircle className="size-4 animate-spin" />
                          ) : (
                            <CheckCircle2 className="size-4" />
                          )}
                          Verify & create receipt
                        </Button>
                      }
                    />
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}

          <PaginationBar
            page={safePage}
            totalItems={orderedRows.length}
            pageSize={pageSize}
            itemLabel="submissions"
            pageSizeOptions={[10, 25, 50]}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>
      ) : (
        <Card className="rounded-2xl border-border/70 bg-card shadow-xs">
          <CardContent className="p-8 text-center text-sm text-muted-foreground">
            No Direct UPI verification requests yet.
          </CardContent>
        </Card>
      )}

      <Dialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => {
          if (!open) {
            setRejecting(null);
            setReason("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Reject UPI verification</DialogTitle>
            <DialogDescription>
              Enter why the bank credit could not be verified. The parent will
              see this reason on the Fees page.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Example: UTR not found in school bank statement"
            maxLength={500}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRejecting(null);
                setReason("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={
                !reason.trim() || !rejecting || workingId === rejecting?.id
              }
              onClick={() =>
                rejecting
                  ? void review(rejecting, "REJECT", reason.trim())
                  : undefined
              }
            >
              {workingId === rejecting?.id ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <XCircle className="size-4" />
              )}
              Reject payment
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
