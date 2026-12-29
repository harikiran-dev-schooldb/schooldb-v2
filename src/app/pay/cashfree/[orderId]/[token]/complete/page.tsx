import { notFound } from "next/navigation";
import { SchoolBrandTheme } from "@/components/theme/SchoolBrandTheme";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { readSchoolBrandColors } from "@/lib/school-brand-palette";

import { PublicPaymentStatus } from "@/features/online-payments/components/PublicPaymentStatus";
import { getPublicCashfreeOrder } from "@/features/online-payments/service";

export const dynamic = "force-dynamic";

export default async function PublicCashfreeCompletePage({
  params,
}: {
  params: Promise<{ orderId: string; token: string }>;
}) {
  const { orderId, token } = await params;
  const order = await getPublicCashfreeOrder({ orderId, token });
  if (!order) notFound();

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
