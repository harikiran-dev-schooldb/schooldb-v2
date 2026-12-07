import { Download } from "lucide-react";
import Link from "next/link";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { Button } from "@/components/ui/button";
import { ComplianceHub } from "@/features/compliance/ComplianceHub";
import { requireRole } from "@/lib/auth";

export default async function CompliancePage({
  params,
  searchParams,
}: {
  params: Promise<{ schoolSlug: string }>;
  searchParams: Promise<{ studentId?: string }>;
}) {
  const { schoolSlug } = await params;
  await requireRole(["SUPER_ADMIN", "SCHOOL_ADMIN"], schoolSlug);
  const { studentId } = await searchParams;
  const initialStudentId = typeof studentId === "string" && studentId.length <= 100 ? studentId : "";

  return (
    <PageContainer>
      <PageHeader
        eyebrow="Compliance & Student Identity"
        title="UDISE+, APAAR & Attendance Compliance"
        description="Prepare complete student identity records, track statutory readiness and preserve evidence of low-attendance parent communication."
        actions={
          <Button asChild variant="outline">
            <Link href="/api/v1/compliance/udise-export" prefetch={false}>
              <Download className="size-4" /> Export CSV
            </Link>
          </Button>
        }
      />
      <ComplianceHub key={initialStudentId} schoolSlug={schoolSlug} initialStudentId={initialStudentId} />
    </PageContainer>
  );
}
