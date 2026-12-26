import { CheckCircle2, Clock3, XCircle } from "lucide-react";
import { notFound } from "next/navigation";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  easebuzzPaymentService,
  hashEasebuzzPublicToken,
} from "@/features/online-payments/services/easebuzz-payment.service";
import { prisma } from "@/lib/prisma";
import { formatCurrency } from "@/lib/self-service-format";

export const dynamic = "force-dynamic";

export default async function PublicEasebuzzCompletePage({
  params,
}: {
  params: Promise<{ orderId: string; token: string }>;
}) {
  const { orderId, token } = await params;
  const initialOrder = await prisma.cashfreePaymentOrder.findUnique({
    where: { providerOrderId: orderId },
    select: {
      gateway: true,
      status: true,
      amount: true,
      publicTokenHash: true,
      failureReason: true,
      feePayment: { select: { receiptNo: true } },
    },
  });

  if (
    !initialOrder ||
    initialOrder.gateway !== "EASEBUZZ" ||
    !initialOrder.publicTokenHash ||
    initialOrder.publicTokenHash !== hashEasebuzzPublicToken(token)
  ) {
    notFound();
  }

  let status = initialOrder.status;
  let failureReason = initialOrder.failureReason;
  let receiptNo = initialOrder.feePayment?.receiptNo ?? null;

  if (status === "ACTIVE" || status === "CREATED") {
    try {
      const settled = await easebuzzPaymentService.verifyAndSettle(orderId);
      status = settled.status;
      failureReason = settled.failureReason;
      if (settled.feePaymentId) {
        const payment = await prisma.feePayment.findUnique({
          where: { id: settled.feePaymentId },
          select: { receiptNo: true },
        });
        receiptNo = payment?.receiptNo ?? receiptNo;
      }
    } catch {
      // Leave current status visible for retry/review.
    }
  }

  const paid = status === "PAID";
  const failed = status === "FAILED" || status === "EXPIRED";

  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center p-4">
      <Card className="w-full rounded-[26px]">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-muted">
            {paid ? (
              <CheckCircle2 className="size-7 text-emerald-600" />
            ) : failed ? (
              <XCircle className="size-7 text-rose-600" />
            ) : (
              <Clock3 className="size-7 text-amber-600" />
            )}
          </div>
          <CardTitle className="text-xl">
            {paid
              ? "Payment received"
              : failed
                ? "Payment not completed"
                : "Payment processing"}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-center text-sm">
          <p className="text-2xl font-bold tabular-nums">
            {formatCurrency(Number(initialOrder.amount))}
          </p>
          <p className="text-muted-foreground">Order ID: {orderId}</p>
          {receiptNo ? (
            <p className="font-medium text-emerald-700">Receipt: {receiptNo}</p>
          ) : null}
          {failureReason && !paid ? (
            <p className="text-xs text-muted-foreground">{failureReason}</p>
          ) : null}
          <p className="pt-2 text-xs text-muted-foreground">
            You can close this tab and return to your school fee page.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
