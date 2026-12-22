import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PageContainer, PageHeader } from "@/components/common/layout";
import { PwaControlCenter } from "@/components/pwa/PwaControlCenter";
import { Button } from "@/components/ui/button";
import { isSelfServiceRole } from "@/lib/access-control";
import { requireMembership } from "@/lib/auth";

export default async function PwaSettingsPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const membership = await requireMembership(schoolSlug);
  const backHref = isSelfServiceRole(membership.role) ? `/${schoolSlug}/my` : `/${schoolSlug}`;

  return (
    <main className="schooldb-workspace min-h-screen bg-background px-3 py-4 sm:px-6 sm:py-6 lg:px-8">
      <div className="mx-auto max-w-[1440px]">
        <PageContainer>
          <PageHeader
            eyebrow="Device settings"
            title="App & notification settings"
            description="Notifications, app updates, sharing, and device diagnostics."
            actions={<Button asChild variant="outline" size="sm"><Link href={backHref}><ArrowLeft className="size-4" /> Back to workspace</Link></Button>}
          />
          <PwaControlCenter
            schoolSlug={schoolSlug}
            canViewDeliveryReports={["SUPER_ADMIN", "SCHOOL_ADMIN"].includes(membership.role)}
          />
        </PageContainer>
      </div>
    </main>
  );
}
