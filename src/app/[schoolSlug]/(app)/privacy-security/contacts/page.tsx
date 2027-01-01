import Link from "next/link";
import { requireMembership } from "@/lib/auth";
import { canOwnSchoolVault } from "@/features/privacy/privacy-policy-core";
import { ModuleContactVault } from "@/features/privacy/ModuleContactVault";
import { PageContainer, PageHeader } from "@/components/common/layout";

export default async function EncryptedContactsPage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireMembership(schoolSlug);
  return <PageContainer><PageHeader title="Encrypted school contacts" description="Use an approved Principal browser. Vault keys and contact edits stay in this browser." />
    {canOwnSchoolVault(actor) ? <ModuleContactVault key={`${actor.schoolId}:${actor.id}`} schoolId={actor.schoolId} schoolSlug={schoolSlug} />
      : <p className="rounded-xl border p-4 text-sm">Only the designated Principal can unlock module contacts. Eligible staff can request student contact access from Privacy &amp; Security.</p>}
    <Link className="text-sm underline" href={`/${schoolSlug}/privacy-security`}>Back to Privacy &amp; Security</Link>
    <p className="text-sm text-muted-foreground">For student contacts, open the student profile&apos;s Contact Vault. Native Android uses this approved-browser workspace for module contact custody.</p>
  </PageContainer>;
}
