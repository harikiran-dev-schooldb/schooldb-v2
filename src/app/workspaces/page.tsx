import Link from "next/link";
import { redirect } from "next/navigation";
import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { publicSchoolLogoUrl } from "@/lib/school-branding";
import { syncUser } from "@/lib/sync-user";
import { isOperationalRole, isSelfServiceRole } from "@/lib/access-control";

export const dynamic = "force-dynamic";

export default async function WorkspacesPage() {
  const user = await syncUser();
  if (!user) redirect("/login");
  const memberships = user.memberships.filter(member =>
    member.isActive && (isOperationalRole(member.role) || isSelfServiceRole(member.role)),
  );
  return <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-12 sm:px-6">
    <div><p className="text-sm font-semibold text-primary">SchoolDB</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">Choose your workspace</h1>
      <p className="mt-2 text-muted-foreground">Open a school available to your signed-in account.</p>
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      {memberships.map(({ id, school, role }) => <Link key={id} href={`/${school.slug}`} prefetch={false}
        className="flex items-center gap-4 rounded-2xl border border-border bg-card p-5 transition hover:border-primary/50 hover:bg-secondary/30 focus-visible:outline-2 focus-visible:outline-ring">
        <SchoolLogo src={publicSchoolLogoUrl(school.slug, school.logo, school.updatedAt)} schoolName={school.name} className="size-14 shrink-0 rounded-xl" sizes="56px" />
        <span className="min-w-0"><span className="block font-bold">{school.name}</span>
          <span className="mt-1 block text-sm capitalize text-muted-foreground">{role.replaceAll("_", " ").toLowerCase()}</span>
          <span className="mt-1 block text-xs text-muted-foreground">/{school.slug}</span>
        </span>
      </Link>)}
    </div>
    {!memberships.length && <p className="rounded-xl border p-5 text-muted-foreground">No active school workspaces are available for this account.</p>}
    <Link href="/choose-school" className="inline-block text-sm font-semibold text-primary hover:underline">Find another school</Link>
  </main>;
}
