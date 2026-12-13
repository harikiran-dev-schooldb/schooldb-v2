import { feePaymentRepository } from "../repositories/fee-payment.repository";
import type { FeePaymentInput } from "../schemas/fee-payment.schema";

export const feePaymentService = {
  createManual: feePaymentRepository.createManual,
  create(
    schoolId: string,
    input: FeePaymentInput,
  ) {
    return feePaymentRepository.create(
      schoolId,
      input,
    );
  },

  void(
    schoolId: string,
    paymentId: string,
    reason: string,
    voidedBy: string,
  ) {
    return feePaymentRepository.void(
      schoolId,
      paymentId,
      reason,
      voidedBy,
    );
  },

  refund(
    schoolId: string,
    paymentId: string,
    reason: string,
    refundedBy: string,
  ) {
    return feePaymentRepository.refund(
      schoolId,
      paymentId,
      reason,
      refundedBy,
    );
  },
};
