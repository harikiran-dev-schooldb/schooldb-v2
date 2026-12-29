"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowUpRight,
  Building2,
  Search,
  Globe2,
  ImageUp,
  Loader2,
  ListChecks,
  Plus,
  Settings2,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";

import { PageHeader } from "@/components/common/PageHeader";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type SchoolItem = {
  id: string;
  name: string;
  slug: string;
  logo: string | null;
  createdAt: string;
};

export default function SchoolsPage() {
  const { schoolSlug } = useParams<{ schoolSlug: string }>();
  const router = useRouter();
  const [schools, setSchools] = useState<SchoolItem[]>([]);
  const [search, setSearch] = useState("");
  const filteredSchools = schools.filter(item => (item.name+" "+item.slug).toLowerCase().includes(search.trim().toLowerCase()));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoActionId, setLogoActionId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function loadSchools() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/v1/schools", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.message ?? "Unable to load schools.");
      }
      setSchools(payload.data.schools);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load schools.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSchools();
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function updateName(value: string) {
    setName(value);
    if (!slugTouched) {
      setSlug(
        value
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .replace(/-+/g, "-"),
      );
    }
  }

  async function createSchool() {
    setError(null);
    if (!name.trim() || !slug.trim()) {
      setError("School name and School URL are required.");
      return;
    }

    try {
      setSaving(true);
      const response = await fetch("/api/v1/schools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), slug: slug.trim() }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.message ?? "Unable to create school.");
      }

      setName("");
      setSlug("");
      setSlugTouched(false);
      setShowCreate(false);
      await loadSchools();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create school.");
    } finally {
      setSaving(false);
    }
  }

  async function uploadLogo(schoolId: string, file: File) {
    setError(null);
    setLogoActionId(schoolId);
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch(`/api/v1/schools/${schoolId}/logo`, {
        method: "POST",
        body,
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.message ?? "Unable to upload the school logo.");
      }
      const logo = payload.data.logo as string;
      setSchools((items) =>
        items.map((item) => (item.id === schoolId ? { ...item, logo } : item)),
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to upload the school logo.");
    } finally {
      setLogoActionId(null);
    }
  }

  async function removeLogo(schoolId: string) {
    setError(null);
    setLogoActionId(schoolId);
    try {
      const response = await fetch(`/api/v1/schools/${schoolId}/logo`, {
        method: "DELETE",
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) {
        throw new Error(payload.message ?? "Unable to remove the school logo.");
      }
      setSchools((items) =>
        items.map((item) =>
          item.id === schoolId ? { ...item, logo: null } : item,
        ),
      );
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove the school logo.");
    } finally {
      setLogoActionId(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-4 sm:space-y-5 pb-10">
      <PageHeader
        eyebrow="Super Admin"
        title="Schools"
        description="Manage school identities, access and individual workspace configuration."
        action={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm" className="rounded-xl">
              <Link href={"/" + schoolSlug + "/schools/route-access"}>
                <ListChecks className="size-4" />
                Route Access
              </Link>
            </Button>
            <Button size="sm" className="rounded-xl" onClick={() => setShowCreate(true)}>
              <Plus className="size-4" />
              Add School
            </Button>
          </div>
        }
      />

      <section aria-label="School portfolio summary" className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "School workspaces", value: schools.length, detail: "Managed in this portfolio", icon: Building2, tone: "bg-primary/5 text-primary ring-primary/[0.175] dark:bg-primary/15 dark:text-primary dark:ring-primary/25" },
          { label: "Branded schools", value: schools.filter(item => Boolean(item.logo)).length, detail: "Logo and visual identity ready", icon: ImageUp, tone: "bg-emerald-50 text-emerald-600 ring-emerald-200/70 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/25" },
          { label: "Central controls", value: "Protected", detail: "Routes and access managed", icon: ShieldCheck, tone: "bg-brand-accent/5 text-brand-accent ring-brand-accent/[0.175] dark:bg-brand-accent/15 dark:text-brand-accent dark:ring-brand-accent/25" },
        ].map(({ label, value, detail, icon: Icon, tone }) => (
          <div key={label} className="flex min-w-0 items-center gap-3.5 rounded-2xl border border-border/80 bg-card px-4 py-3.5">
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ring-1 ${tone}`}>
              <Icon className="size-4.5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{label}</span>
              <span className="mt-0.5 block truncate text-xl font-black tracking-tight tabular-nums text-foreground">{loading ? "—" : value}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{detail}</span>
            </span>
          </div>
        ))}
      </section>

      {error && (
        <div className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {showCreate && (
        <Card className="premium-card rounded-2xl border border-border/80">
          <CardContent className="p-5 sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold">Create New School</h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  You will automatically receive SUPER_ADMIN membership for the new school.
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setShowCreate(false)} disabled={saving}>
                <X className="size-4" />
              </Button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="new-school-name" className="text-xs font-semibold">School Name</label>
                <input
                  id="new-school-name"
                  value={name}
                  onChange={(event) => updateName(event.target.value)}
                  disabled={saving}
                  placeholder="e.g. ABC Public School"
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary disabled:opacity-50"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="new-school-slug" className="text-xs font-semibold">School URL</label>
                <div className="flex items-center rounded-xl border border-border bg-background focus-within:border-primary">
                  <span className="border-r border-border px-3 text-sm text-muted-foreground">/</span>
                  <input
                    id="new-school-slug"
                    value={slug}
                    onChange={(event) => {
                      setSlugTouched(true);
                      setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
                    }}
                    disabled={saving}
                    placeholder="abc-public-school"
                    className="h-10 min-w-0 flex-1 bg-transparent px-3 text-sm outline-none disabled:opacity-50"
                  />
                </div>
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setShowCreate(false)} disabled={saving}>Cancel</Button>
              <Button size="sm" className="rounded-xl" onClick={() => void createSchool()} disabled={saving || !name.trim() || !slug.trim()}>
                {saving && <Loader2 className="size-4 animate-spin" />}
                {saving ? "Creating..." : "Create School"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold tracking-tight text-foreground">School directory</h2>
          <p className="text-xs text-muted-foreground">{loading ? "Loading workspaces…" : `${filteredSchools.length} of ${schools.length} schools`}</p>
        </div>
        <div className="relative w-full sm:max-w-xs">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <input aria-label="Search schools" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search school name or URL" className="h-10 w-full rounded-xl border border-border/80 bg-card pl-9 pr-3 text-sm outline-none focus:border-primary" />
        </div>
      </div>
      {loading ? (
        <div aria-busy="true" aria-label="Loading schools" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map(i => <div key={i} className="h-60 animate-pulse rounded-2xl bg-muted" />)}</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {!filteredSchools.length && <div className="col-span-full rounded-2xl border border-dashed p-10 text-center"><Building2 className="mx-auto mb-3 size-8 text-muted-foreground" /><p className="font-semibold">{search ? "No matching schools" : "No schools available"}</p><p className="mt-1 text-sm text-muted-foreground">{search ? "Try another school name or URL." : "Use Add School to create a workspace."}</p></div>}
          {filteredSchools.map((item) => (
            <Card key={item.id} className="premium-card group overflow-hidden rounded-2xl border border-border/80 bg-card transition-all hover:border-primary/[0.28] hover:shadow-md dark:hover:border-primary/30">
              <CardContent className="p-0">
                <div className="flex items-start gap-3.5 border-b border-border/70 bg-muted/20 p-4">
                  <SchoolLogo
                    src={item.logo}
                    schoolName={item.name}
                    sizes="56px"
                    className="size-14 rounded-xl shadow-xs ring-1 ring-border/70"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="break-words text-sm font-bold tracking-tight text-foreground">{item.name}</h2>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${item.logo ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300" : "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300"}`}>
                        {item.logo ? "Branded" : "No logo"}
                      </span>
                    </div>
                    <p className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-full border border-border/80 bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                      <Globe2 className="size-3 shrink-0 text-primary" />
                      <span className="truncate">/{item.slug}</span>
                    </p>
                  </div>
                </div>

                <div className="p-4">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <p className="whitespace-nowrap text-[11px] font-semibold text-muted-foreground">School branding</p>
                    <span className="whitespace-nowrap text-[11px] text-muted-foreground">PNG, JPG, WebP · max 5 MB</span>
                  </div>
                  <div className="flex gap-2">
                    <label className="flex h-9 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-border/80 bg-card px-3 text-xs font-semibold shadow-xs transition hover:border-primary/40 hover:bg-muted/50 has-[:disabled]:pointer-events-none has-[:disabled]:opacity-50 dark:hover:border-primary/30">
                      {logoActionId === item.id ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <ImageUp className="size-3.5 text-primary dark:text-primary" />
                      )}
                      {item.logo ? "Replace logo" : "Upload logo"}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        disabled={logoActionId === item.id}
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = "";
                          if (file) void uploadLogo(item.id, file);
                        }}
                      />
                    </label>
                    {item.logo && (
                      <ConfirmDialog
                        eyebrow="School branding"
                        title={`Remove ${item.name}'s logo?`}
                        description="The current school logo will be removed from navigation, documents, and other branded screens."
                        consequence="You can upload a replacement later, but the current image will no longer be available."
                        confirmLabel="Remove logo"
                        destructive
                        pending={logoActionId === item.id}
                        onConfirm={() => void removeLogo(item.id)}
                        trigger={
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            className="size-9 shrink-0 rounded-xl text-destructive hover:bg-destructive/10 hover:text-destructive"
                            disabled={logoActionId === item.id}
                            aria-label={`Remove ${item.name} logo`}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        }
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 border-t border-border/70 bg-muted/15 p-3.5">
                  <Button asChild variant="outline" size="sm" className="h-9 w-full rounded-xl text-xs">
                    <Link href={`/${schoolSlug}/schools/route-access?schoolId=${encodeURIComponent(item.id)}`} aria-label={`Settings for ${item.name}`}>
                      <Settings2 className="size-3.5" />
                      Settings
                    </Link>
                  </Button>
                  <Button asChild size="sm" className="h-9 w-full rounded-xl text-xs">
                    <Link href={`/${item.slug}`}>
                      Open School <ArrowUpRight className="size-3.5" />
                    </Link>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="col-span-2 h-9 w-full rounded-xl text-xs">
                    <Link href={`/${item.slug}/bulk-operations/copy-school-setup`}>Copy academic setup into this school</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
