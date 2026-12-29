"use client";

import { useState } from "react";
import { BadgeCheck, BriefcaseBusiness, GraduationCap, HandHeart, LoaderCircle, MapPin, Save, ShieldCheck, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { engagementLabel, type ALUMNI_ENGAGEMENT_STATUSES } from "./alumni";

export type OwnAlumniProfile = {
  id: string;
  graduationYear: number;
  graduationClass: string | null;
  currentCity: string | null;
  higherEducation: string | null;
  occupation: string | null;
  organization: string | null;
  linkedinUrl: string | null;
  contactConsent: boolean;
  engagementStatus: typeof ALUMNI_ENGAGEMENT_STATUSES[number];
  updatedAt: string;
  student: { id: string; fullName: string | null; admissionNo: string; imageUrl: string | null };
};

const inputClass = "mt-1.5 h-11 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";
const labels = {
  currentCity: "Current city",
  higherEducation: "Higher education",
  occupation: "Occupation",
  organization: "Organization",
  linkedinUrl: "LinkedIn profile",
} as const;

export function AlumniSelfService({ initialProfile }: { initialProfile: OwnAlumniProfile }) {
  const [profile, setProfile] = useState(initialProfile);
  const [draft, setDraft] = useState({
    currentCity: profile.currentCity || "",
    higherEducation: profile.higherEducation || "",
    occupation: profile.occupation || "",
    organization: profile.organization || "",
    linkedinUrl: profile.linkedinUrl || "",
    contactConsent: profile.contactConsent,
  });
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      const response = await fetch(`/api/v1/my/alumni/${profile.student.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const json = await response.json();
      if (!response.ok || !json.success) throw new Error(json.message || "Unable to update your profile.");
      setProfile({ ...json.data, updatedAt: new Date(json.data.updatedAt).toISOString() });
      toast.success(json.message);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="space-y-4">
    <section className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-card via-card to-primary/10 p-4 text-foreground shadow-[0_28px_80px_color-mix(in_srgb,var(--primary)_10%,transparent)] sm:p-6">
      <div className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full bg-primary/[0.075] blur-3xl" />
      <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
        <div><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-primary"><Sparkles className="size-3.5" /> Alumni network</p><h1 className="mt-3 text-3xl font-black tracking-[-0.045em] sm:text-4xl">Welcome back, {(profile.student.fullName || "Alumnus").split(" ")[0]}.</h1><p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">Keep your journey current and choose whether the school may contact you about events, mentoring, and alumni opportunities.</p></div>
        <div className="rounded-2xl border border-border bg-card/80 p-4 shadow-sm backdrop-blur-xl"><p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">Class of</p><p className="mt-1 text-3xl font-black text-primary">{profile.graduationYear}</p><p className="mt-1 text-xs text-muted-foreground">{profile.graduationClass || "Graduating class not recorded"}</p></div>
      </div>
    </section>

    <div className="grid gap-4 sm:grid-cols-3">
      <Card className="rounded-2xl"><CardContent className="flex items-center gap-3 p-5"><GraduationCap className="size-5 text-primary" /><div><p className="text-xs text-muted-foreground">Admission number</p><p className="font-bold">{profile.student.admissionNo}</p></div></CardContent></Card>
      <Card className="rounded-2xl"><CardContent className="flex items-center gap-3 p-5"><HandHeart className="size-5 text-brand-accent" /><div><p className="text-xs text-muted-foreground">Engagement</p><p className="font-bold">{engagementLabel(profile.engagementStatus)}</p></div></CardContent></Card>
      <Card className="rounded-2xl"><CardContent className="flex items-center gap-3 p-5"><ShieldCheck className={`size-5 ${profile.contactConsent ? "text-emerald-600" : "text-amber-600"}`} /><div><p className="text-xs text-muted-foreground">Contact preference</p><p className="font-bold">{profile.contactConsent ? "Consent provided" : "Private"}</p></div></CardContent></Card>
    </div>

    <Card className="rounded-2xl border-border/60 shadow-[0_18px_55px_rgba(15,23,42,0.06)]"><CardContent className="p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-black tracking-[-0.025em]">Your alumni profile</h2><p className="mt-1 text-sm text-muted-foreground">These details help the school build relevant alumni connections.</p></div><Badge variant="outline"><BadgeCheck className="mr-1 size-3.5" /> Self-managed</Badge></div>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">
        {(Object.keys(labels) as Array<keyof typeof labels>).map((key) => <label key={key} className={`text-sm font-semibold ${key === "linkedinUrl" ? "sm:col-span-2" : ""}`}>{labels[key]}<span className="relative block">{key === "currentCity" ? <MapPin className="pointer-events-none absolute left-3 top-5 size-4 text-muted-foreground" /> : key === "occupation" || key === "organization" ? <BriefcaseBusiness className="pointer-events-none absolute left-3 top-5 size-4 text-muted-foreground" /> : null}<input type={key === "linkedinUrl" ? "url" : "text"} className={`${inputClass} ${["currentCity","occupation","organization"].includes(key) ? "pl-9" : ""}`} value={draft[key]} onChange={(event) => setDraft((current) => ({ ...current, [key]: event.target.value }))} placeholder={key === "linkedinUrl" ? "https://www.linkedin.com/in/..." : undefined} /></span></label>)}
      </div>
      <label className="mt-6 flex items-start gap-3 rounded-2xl border border-border bg-muted/25 p-4"><input type="checkbox" className="mt-1 size-4 accent-primary" checked={draft.contactConsent} onChange={(event) => setDraft((current) => ({ ...current, contactConsent: event.target.checked }))} /><span className="text-sm"><strong className="block">Allow alumni outreach</strong><span className="mt-1 block leading-5 text-muted-foreground">The school may use the contact details already held on your student record for alumni events, mentoring, and community opportunities. You can withdraw this consent here at any time.</span></span></label>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5"><p className="text-xs text-muted-foreground">Last updated {new Date(profile.updatedAt).toLocaleDateString("en-IN")}. Graduation details and engagement status are maintained by the school.</p><Button onClick={() => void save()} disabled={saving || (Object.keys(labels) as Array<keyof typeof labels>).every(key => draft[key] === (profile[key] || "")) && draft.contactConsent === profile.contactConsent}>{saving ? <LoaderCircle className="size-4 animate-spin" /> : <Save className="size-4" />} Save profile</Button></div>
    </CardContent></Card>
  </div>;
}
