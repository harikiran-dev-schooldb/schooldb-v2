// Stable canonical payload for retry keys; no payment details are stored in the receipt.
export function paymentPayloadIdentity(input: {
  studentEnrollmentId: string;
  allocations: { studentFeeInstallmentId: string; amount: number }[];
  paymentDate: string;
  paymentMode: string;
  referenceNo?: string;
  remarks?: string;
}): string {
  return JSON.stringify({
    studentEnrollmentId: input.studentEnrollmentId,
    allocations: input.allocations.map(row => ({
      studentFeeInstallmentId: row.studentFeeInstallmentId,
      amount: row.amount,
    })).sort((a,b) => a.studentFeeInstallmentId < b.studentFeeInstallmentId ? -1 : a.studentFeeInstallmentId > b.studentFeeInstallmentId ? 1 : 0),
    paymentDate: input.paymentDate,
    paymentMode: input.paymentMode,
    referenceNo: input.referenceNo?.trim() || "",
    remarks: input.remarks?.trim() || "",
  });
}

export function isPaymentRequestKey(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
