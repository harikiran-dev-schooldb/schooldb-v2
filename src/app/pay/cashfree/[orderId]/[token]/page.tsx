import { notFound } from "next/navigation";
import { SchoolBrandTheme } from "@/components/theme/SchoolBrandTheme";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { readSchoolBrandColors } from "@/lib/school-brand-palette";

import { getCashfreeMode } from "@/features/online-payments/cashfree";
import { PublicCashfreeCheckout } from "@/features/online-payments/components/PublicCashfreeCheckout";
import { PublicPaymentStatus } from "@/features/online-payments/components/PublicPaymentStatus";
import { getPublicCashfreeOrder } from "@/features/online-payments/service";

export const dynamic = "force-dynamic";

export default async function PublicCashfreePage({
  params,
}: {
  params: Promise<{ orderId: string; token: string }>;
}) {
  const { orderId, token } = await params;
  const order = await getPublicCashfreeOrder({ orderId, token });
  if (!order || !order.paymentSessionId) notFound();

  if (order.status !== "ACTIVE") {
    return (
      <>
        <SchoolBrandTheme schoolSlug={order.school.slug} logoUrl={publicSchoolLogoUrl(order.school.slug, order.school.logo, order.school.updatedAt)} {...readSchoolBrandColors(order.school.administrationProfile?.profile)} />
      <PublicPaymentStatus
        orderId={orderId}
        token={token}
        amount={Number(order.amount)}
        initialStatus={order.status}
      />
      </>
    );
  }

  return (
      <>
        <SchoolBrandTheme schoolSlug={order.school.slug} logoUrl={publicSchoolLogoUrl(order.school.slug, order.school.logo, order.school.updatedAt)} {...readSchoolBrandColors(order.school.administrationProfile?.profile)} />
    <PublicCashfreeCheckout
      schoolName={order.school.name}
      amount={Number(order.amount)}
      paymentSessionId={order.paymentSessionId}
      mode={getCashfreeMode()}
      orderId={orderId}
    />
    </>
  );
}
