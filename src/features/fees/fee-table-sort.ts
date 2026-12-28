import type { Prisma } from "@/generated/prisma/client";
import type { ColumnSort, SortColumns } from "../../lib/column-sort.ts";

export const PAYMENT_SORT_COLUMNS = ["receiptNo", "paymentDate", "student", "class", "paymentMode", "allocationCount", "amount", "status"];
export const OUTSTANDING_SORT_COLUMNS = ["student", "class", "category", "installmentName", "dueDate", "payableAmount", "paidAmount", "outstanding", "status"];
export const OUTSTANDING_TERM_SORT_COLUMNS = ["student", "class", "termName", "dueDate", "payableAmount", "paidAmount", "outstanding", "status"];
export function parseFeeColumnSort(params: URLSearchParams, allowed: readonly string[]): ColumnSort {
  const column = params.get("sortBy");
  if (!column) return null;
  if (!allowed.includes(column)) throw new Error("Unsupported fee sort column.");
  const direction = params.get("sortOrder") ?? "asc";
  if (direction !== "asc" && direction !== "desc") throw new Error("Unsupported fee sort direction.");
  return { column, direction };
}

export function paymentOrderBy(sort: ColumnSort): Prisma.FeePaymentOrderByWithRelationInput[] {
  if (!sort) return [{ paymentDate: "desc" }, { id: "desc" }];
  const direction = sort.direction;
  const columns: Record<string, Prisma.FeePaymentOrderByWithRelationInput> = {
    receiptNo: { receiptNo: direction }, paymentDate: { paymentDate: direction }, amount: { amount: direction }, status: { status: direction },
    paymentMode: { paymentMode: direction }, allocationCount: { allocations: { _count: direction } },
    student: { studentEnrollment: { student: { fullName: { sort: direction, nulls: "last" } } } },
    class: { studentEnrollment: { class: { displayOrder: direction } } },
  };
  if (!Object.hasOwn(columns, sort.column)) throw new Error("Unsupported payment sort column.");
  return [columns[sort.column], ...(sort.column === "class" ? [{ studentEnrollment: { class: { name: direction } } }, { studentEnrollment: { section: { name: direction } } }] : []), { id: "asc" }];
}

type OutstandingSortable = {
  name: string; dueDate: Date; payableAmount: unknown; paidAmount: unknown; status: string;
  studentFeeItem: { feeCategory: { name: string }; studentFee: { studentEnrollment: { student: { fullName: string | null }; class: { name: string } } } };
};
export const outstandingSortColumns: SortColumns<OutstandingSortable> = {
  student: row => row.studentFeeItem.studentFee.studentEnrollment.student.fullName,
  class: row => row.studentFeeItem.studentFee.studentEnrollment.class.name,
  category: row => row.studentFeeItem.feeCategory.name, installmentName: row => row.name, dueDate: row => row.dueDate,
  payableAmount: row => Number(row.payableAmount), paidAmount: row => Number(row.paidAmount),
  outstanding: row => Math.max(0, Number(row.payableAmount) - Number(row.paidAmount)), status: row => row.status,
};
