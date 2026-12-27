export const PARTIAL_PAYMENT_REMARKS_MIN_LENGTH = 5;
export const PARTIAL_PAYMENT_REMARKS_MAX_LENGTH = 500;

const MONEY_EPSILON = 0.005;

export type PartialInstallmentCheck = {
  id: string;
  name: string;
  payableAmount: number;
  paidAmount: number;
};

export type PartialAllocationCheck = {
  studentFeeInstallmentId: string;
  amount: number;
};

export type PartialTermAllocation = {
  installmentId: string;
  name: string;
  remainingBalance: number;
};

function roundMoney(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Returns every installment where the requested allocation would leave a
 * remaining balance greater than half a paisa (0.005). Settling the remaining
 * balance of an already partially paid installment returns an empty list.
 */
export function findPartialTermAllocations(
  installments: PartialInstallmentCheck[],
  allocations: PartialAllocationCheck[],
): PartialTermAllocation[] {
  const allocatedByInstallment = new Map<string, number>();

  for (const allocation of allocations) {
    allocatedByInstallment.set(
      allocation.studentFeeInstallmentId,
      (allocatedByInstallment.get(allocation.studentFeeInstallmentId) ?? 0) +
        allocation.amount,
    );
  }

  const byId = new Map(installments.map((item) => [item.id, item]));
  const partials: PartialTermAllocation[] = [];

  for (const [installmentId, allocated] of allocatedByInstallment.entries()) {
    const installment = byId.get(installmentId);
    if (!installment || allocated <= 0) continue;

    const paidAfter = installment.paidAmount + allocated;
    const remaining = installment.payableAmount - paidAfter;

    if (remaining > MONEY_EPSILON) {
      partials.push({
        installmentId,
        name: installment.name,
        remainingBalance: roundMoney(remaining),
      });
    }
  }

  return partials;
}

export function validatePartialTermPaymentPolicy(input: {
  allowPartialTermPayments: boolean;
  remarks?: string | null;
  installments: PartialInstallmentCheck[];
  allocations: PartialAllocationCheck[];
}):
  | { ok: true; isPartial: boolean; remarks: string | null }
  | { ok: false; status: 400 | 403; message: string } {
  const trimmedRemarks = input.remarks?.trim() || null;
  const partials = findPartialTermAllocations(
    input.installments,
    input.allocations,
  );

  if (partials.length === 0) {
    return { ok: true, isPartial: false, remarks: trimmedRemarks };
  }

  const names = partials.map((item) => item.name).join(", ");

  if (!input.allowPartialTermPayments) {
    return {
      ok: false,
      status: 403,
      message: `Partial payment is not enabled for this school. Pay the full remaining balance for ${names}, or ask a school admin to enable partial term payments in Settings.`,
    };
  }

  if (!trimmedRemarks || trimmedRemarks.length < PARTIAL_PAYMENT_REMARKS_MIN_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: `Enter remarks (at least ${PARTIAL_PAYMENT_REMARKS_MIN_LENGTH} characters) explaining why a partial payment is being made for ${names}.`,
    };
  }

  if (trimmedRemarks.length > PARTIAL_PAYMENT_REMARKS_MAX_LENGTH) {
    return {
      ok: false,
      status: 400,
      message: `Partial payment remarks cannot exceed ${PARTIAL_PAYMENT_REMARKS_MAX_LENGTH} characters.`,
    };
  }

  return { ok: true, isPartial: true, remarks: trimmedRemarks };
}

export function formatGatewayPaymentRemarks(
  gatewayLabel: "Cashfree" | "Easebuzz",
  orderId: string,
  orderRemarks?: string | null,
) {
  const trimmed = orderRemarks?.trim();
  const reference = `${gatewayLabel} order ${orderId}`;
  return trimmed ? `${trimmed} (${reference})` : reference;
}
