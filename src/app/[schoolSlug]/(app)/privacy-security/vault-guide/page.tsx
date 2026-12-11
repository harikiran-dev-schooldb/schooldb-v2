import Link from "next/link";
import { ArrowLeft, BookOpen, KeyRound, ShieldCheck, TriangleAlert } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/common/layout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { canManageSchoolPrivacy, canOwnSchoolVault } from "@/features/privacy/privacy-policy";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { isMemberSchoolPathAllowed } from "@/lib/navigation-access";

const sections = [
  {
    id: "setup", title: "Set up your school Vault", description: "One-time setup by the designated Principal.",
    steps: [
      "Open Privacy & Security → Vault operations → Private Data Vault. Sign out and sign in again if recent authentication is required.",
      "Choose Initialize Contact Vault on a school-controlled browser. Save both recovery codes in separate secure offline locations.",
      "Choose I saved both codes — hide and re-enter, then Test both recovery codes. Confirm Active, two verified recovery copies and at least one approved device.",
      "If the Vault is already active, do not initialize it again. Continue to student contacts."
    ]
  },
  {
    id: "contacts", title: "Save and view a student's encrypted contacts", description: "Use the existing student record, not a separate contact database.",
    steps: [
      "Open People → Students, select the correct student, then open Details → Contact Vault.",
      "Choose Unlock Contact Vault in the approved Principal browser. Confirm the school and student before entering any information.",
      "Enter or review only the intended contact fields. An empty Vault does not mean the standard contact fields are empty. Compare with the authorized source; do not assume the fields are automatically imported.",
      "Choose Save encrypted contacts, confirm success, then Lock. Reopen to check the saved copy when necessary. The student Vault also locks after five minutes or when the tab is hidden."
    ]
  },
  {
    id: "requests", title: "Review staff requests", description: "Only where the school's enabled workflows and permissions support them.",
    steps: [
      "For an encrypted contact delivery, open Privacy & Security → Encrypted contact delivery → Unlock delivery inbox. Check the pending request and use Encrypt and deliver only for a legitimate authorized request.",
      "For a proposed contact correction, open Contact modification requests → Unlock change inbox → Decrypt for review.",
      "Compare the current and proposed field. Enter the mandatory decision reason and choose Approve and apply or Reject. If the record has changed, ask staff to submit a fresh request.",
      "Lock the inbox when finished. Staff access is scoped and revocable; it is not permission to share the school's Vault key."
    ]
  },
  {
    id: "devices", title: "Authorize another browser", description: "Keep an independent approved browser available.",
    steps: [
      "Sign in as the designated Principal on the new school-controlled browser and open Vault operations.",
      "Choose Request this browser. Compare its fingerprint with the pending request on an existing authorized Principal browser.",
      "Approve device from the existing browser only after checking the fingerprint. Test the new browser before revoking an old device.",
      "Never clear browser storage or revoke the last usable device. Revocation cannot erase information or keys previously copied."
    ]
  },
  {
    id: "recovery", title: "Recovery and key rotation", description: "Use these operations only when needed; they are not routine login steps.",
    steps: [
      "If every approved browser is lost, use Recover lost-device access and one verified offline recovery code. Save and verify both replacement copies before completing recovery; previous devices are revoked on successful recovery.",
      "If codes may have been exposed but an approved browser is available, choose Create replacement recovery copies. Verify both new copies before relying on them.",
      "For planned key rotation, choose Manage key rotation. Follow the displayed record coverage, device and recovery checks before activation. The old key remains live until the switch succeeds.",
      "Never send recovery codes, raw keys or screenshots of secrets to support, staff or messaging services."
    ]
  },
  {
    id: "migration", title: "Review migration and rollout", description: "Vault activation is not a production privacy cutover.",
    steps: [
      "Choose Scan contact storage and Run readiness report to check school-scoped counts and matching encrypted-copy coverage.",
      "Record Principal review only after reading the acknowledgement. It records a preflight receipt, not permission to delete or switch privacy modes.",
      "Keep Mobile OTP available until email delivery and compatible verified account fallbacks are ready. A manually saved encrypted copy is not necessarily a verified migration receipt.",
      "Use synthetic copy and review features only in an explicitly configured staging environment with allowlisted fictional records. Do not use real student contacts as synthetic fixtures.",
      "Follow the school-specific rollout gates. Production activation remains intentionally locked in this release. Do not remove original data or use emergency protection hold as a test."
    ]
  }
] as const;

export default async function VaultGuidePage({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const { schoolSlug } = await params;
  const actor = await requireMembership(schoolSlug);
  if (!canManageSchoolPrivacy(actor)) throw new ApiError(403, "Only authorized privacy administrators can access this guide.");
  const principal = canOwnSchoolVault(actor);
  const privacyHref = `/${schoolSlug}/privacy-security`;
  const studentsHref = `/${schoolSlug}/students`;
  const canOpenStudents = isMemberSchoolPathAllowed(actor.school, actor, studentsHref, schoolSlug);

  return (
    <PageContainer>
      <PageHeader eyebrow="Privacy & Security" title="Contact Vault guide" description="A school-specific handbook for protecting contact copies, managing authorized browsers and recovering access."
        actions={<Button asChild variant="outline"><Link href={privacyHref}><ArrowLeft className="size-4" />Privacy & Security</Link></Button>} />
      <section className="mt-4 space-y-4 rounded-2xl border border-primary/20 bg-primary/5 p-5">
        <div className="flex flex-wrap items-center gap-2"><KeyRound className="size-5 text-primary" /><Badge variant="outline">School-controlled keys</Badge><Badge variant="outline">{principal ? "Principal access" : "Administrator guidance"}</Badge></div>
        <h2 className="text-xl font-semibold">Start here: what does the Vault protect?</h2>
        <p className="text-sm leading-6 text-muted-foreground">The Contact Vault stores encrypted copies of supported student contact fields, including phone, email, address and family contact details. An authorized Principal browser decrypts these copies locally. It does not automatically encrypt existing standard records, login identities, academic records, medical records or documents. Standard fields remain separate.</p>
        <div className="flex flex-wrap gap-2"><Button asChild><Link href={privacyHref + "#vault-operations-heading"}><KeyRound className="size-4" />Open Vault operations</Link></Button>{principal && canOpenStudents ? <Button asChild variant="outline"><Link href={studentsHref}>Open Students</Link></Button> : null}</div>
      </section>
      {!principal && <p className="mt-4 rounded-xl border p-4 text-sm text-muted-foreground">You can read this guide as an authorized administrator. Only the designated school Principal can initialize, unlock and manage school Vault keys. This guide grants no additional permissions.</p>}
      <nav aria-label="Vault guide sections" className="my-4 flex flex-wrap gap-2">{sections.map(section => <a key={section.id} href={"#" + section.id} className="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{section.title}</a>)}</nav>
      <div className="grid gap-4 xl:grid-cols-2">{sections.map((section, index) => <Card key={section.id} id={section.id} className="scroll-mt-6"><CardHeader><div className="flex items-center gap-2"><span className="flex size-8 items-center justify-center rounded-lg bg-primary/10 font-semibold text-primary">{index + 1}</span><CardTitle className="text-base">{section.title}</CardTitle></div><CardDescription>{section.description}</CardDescription></CardHeader><CardContent><ol className="list-decimal space-y-3 pl-5 text-sm leading-6 marker:font-semibold marker:text-primary">{section.steps.map(step => <li key={step}>{step}</li>)}</ol></CardContent></Card>)}</div>
      <Card className="mt-4"><CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="size-5 text-primary" />Troubleshooting</CardTitle></CardHeader><CardContent className="grid gap-4 text-sm sm:grid-cols-2">
        <div><h3 className="font-semibold">Sign in again before performing this sensitive operation</h3><p className="mt-1 text-muted-foreground">Sign out and sign in again. Return to the same approved browser and retry promptly.</p></div>
        <div><h3 className="font-semibold">This device is not authorized</h3><p className="mt-1 text-muted-foreground">Use the approved Principal browser or request and approve a new browser. Do not delete browser data to fix this.</p></div>
        <div><h3 className="font-semibold">Coverage is 0% or cutover is locked</h3><p className="mt-1 text-muted-foreground">Review missing copies and login fallback gaps. Production migration is not unlocked by saving a contact or recording a review.</p></div>
        <div><h3 className="font-semibold">No Contact Vault card or no student access</h3><p className="mt-1 text-muted-foreground">Confirm the school, Principal designation, student access and school package. Ask an authorized administrator to resolve access rather than bypassing it.</p></div>
      </CardContent></Card>
      <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm"><TriangleAlert className="mt-0.5 size-5 shrink-0 text-amber-600" /><div><p className="font-semibold">Protect recovery materials</p><p className="mt-1 text-muted-foreground">Keep both offline copies safe. Never disclose them to SchoolDB support. If you suspect a compromise, contact your authorized school security administrator before making changes.</p></div></div>
      <p className="my-4 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 shrink-0" />This guide is read-only. It does not change school records, keys, permissions or rollout states.</p>
    </PageContainer>
  );
}
