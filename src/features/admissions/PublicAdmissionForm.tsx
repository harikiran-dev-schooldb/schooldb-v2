"use client";

import { useMemo, useRef, useState } from "react";
import { useFormNavigationGuard } from "@/components/common/forms/useFormNavigationGuard";
import {
  CheckCircle2,
  ChevronRight,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AdmissionDocumentUpload } from "./AdmissionDocumentUpload";
import { assessAge, calculateExactAge, eligibleClassIds, type AdmissionAgePolicy } from "./age-policy";

type SchoolOption = {
  id: string;
  name: string;
  academicYears: { id: string; name: string; admissionAgePolicy?: AdmissionAgePolicy | null }[];
  classes: {
    id: string;
    name: string;
    sections: { id: string; name: string }[];
  }[];
};

export function PublicAdmissionForm({
  schoolSlug,
  school,
}: {
  schoolSlug: string;
  school: SchoolOption;
}) {
  const [classId, setClassId] = useState("");
  const [dob, setDob] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [gender, setGender] = useState("MALE");
  const [transportRequired, setTransportRequired] = useState(false);
  const [applicationConsent, setApplicationConsent] = useState(false);
  const [whatsappOptIn, setWhatsappOptIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [dirty, setDirty] = useState(false);
  const submissionLock = useRef(false);
  const [error, setError] = useState("");
  const [applicationNo, setApplicationNo] = useState("");
  const [submissionMobile, setSubmissionMobile] = useState("");
  const sections = useMemo(
    () => school.classes.find((item) => item.id === classId)?.sections ?? [],
    [classId, school.classes],
  );
  const academicYear = school.academicYears[0];
  const agePolicy = academicYear?.admissionAgePolicy;
  const eligibility = assessAge(dob, agePolicy, classId);
  const exactAge = agePolicy && dob ? calculateExactAge(dob, agePolicy.ageAsOfDate) : null;
  const eligibleClasses = school.classes.filter(c => eligibleClassIds(dob, agePolicy).includes(c.id));

  useFormNavigationGuard(!applicationNo && (dirty || Boolean(classId) || Boolean(dob) || gender !== "MALE" || applicationConsent || whatsappOptIn || transportRequired), submitting);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submissionLock.current) return;
    setError("");
    if (eligibility.status === "INELIGIBLE" || eligibility.status === "INVALID_DATE") {
      setError("Check the date of birth and selected class against the school age limits.");
      return;
    }
    submissionLock.current = true;
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    const body = Object.fromEntries(form);
    try {
      const response = await fetch(`/api/v1/public/admissions/${schoolSlug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...body,
          academicYearId: academicYear?.id,
          applyingClassId: classId,
          preferredSectionId: sectionId,
          gender,
          transportRequired,
          applicationConsent,
          whatsappOptIn,
        }),
      });
      const result = await response.json();
      if (!result.success)
        throw new Error(result.message || "Unable to submit the application.");
      setSubmissionMobile(
        String(
          body.fatherPhone || body.motherPhone || body.guardianPhone,
        ).replace(/\D/g, ""),
      );
      setApplicationNo(result.data.applicationNo);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Unable to submit the application.",
      );
    } finally {
      submissionLock.current = false;
      setSubmitting(false);
    }
  }

  if (applicationNo) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-8 text-center shadow-sm dark:border-emerald-800/60 dark:bg-emerald-950/35">
        <CheckCircle2 className="mx-auto size-14 text-emerald-600 dark:text-emerald-400" />
        <h2 className="mt-5 text-2xl font-black text-foreground">
          Application submitted
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Save this application number for future communication.
        </p>
        <div className="mx-auto mt-5 max-w-sm rounded-2xl border border-emerald-200 bg-card px-5 py-4 text-xl font-black tracking-wider text-emerald-700 dark:border-emerald-800/60 dark:text-emerald-300">
          {applicationNo}
        </div>
        <p className="mt-5 text-xs text-muted-foreground">
          The school will contact you on the registered parent or guardian
          mobile number.
        </p>
        <AdmissionDocumentUpload
          schoolSlug={schoolSlug}
          applicationNo={applicationNo}
          mobile={submissionMobile}
        />
      </div>
    );
  }

  return (
    <form onSubmit={submit} onChange={() => setDirty(true)} className="space-y-6">
      <FormSection
        title="Applying for"
        description={`Admissions for ${academicYear?.name ?? "the active academic year"}`}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Class" required>
            <Select
              value={classId}
              onValueChange={(value) => {
                setClassId(value);
                setSectionId("");
              }}
              required
            >
              <SelectTrigger className="h-12 bg-card">
                <SelectValue placeholder="Select class" />
              </SelectTrigger>
              <SelectContent>
                {school.classes.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Preferred section (optional)">
            <Select
              value={sectionId}
              onValueChange={setSectionId}
              disabled={!classId}
            >
              <SelectTrigger className="h-12 bg-card">
                <SelectValue placeholder="School may assign later" />
              </SelectTrigger>
              <SelectContent>
                {sections.map((item) => (
                  <SelectItem key={item.id} value={item.id}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
        </div>
      </FormSection>
      <FormSection
        title="Student details"
        description="Enter details exactly as shown on official records."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Student full name" required>
            <Input name="studentName" required className="h-12 bg-card" />
          </Field>
          <Field label="Date of birth" required>
            <Input name="dob" type="date" value={dob} onChange={(event) => setDob(event.target.value)} required className="h-12 bg-card" />
            {exactAge && <p className="text-xs text-slate-600">Age: {exactAge.years}y {exactAge.months}m {exactAge.days}d · Eligible classes: {eligibleClasses.map(c=>c.name).join(", ") || "No matching configured rule"}</p>}
            {dob && classId && agePolicy && eligibility.status !== "UNCONFIGURED" && (
              <p role="status" className={eligibility.status === "ELIGIBLE" ? "text-xs font-semibold text-emerald-700" : "text-xs font-semibold text-rose-700"}>
                {eligibility.months !== null && `Age: ${Math.floor(eligibility.months / 12)}y ${eligibility.months % 12}m as of ${agePolicy.ageAsOfDate}. `}
                {eligibility.status === "ELIGIBLE" ? "Meets class age limits." : "Does not meet class age limits. Contact the school."}
              </p>
            )}
          </Field>
          <Field label="Gender" required>
            <Select value={gender} onValueChange={setGender}>
              <SelectTrigger className="h-12 bg-card">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="MALE">Male</SelectItem>
                <SelectItem value="FEMALE">Female</SelectItem>
                <SelectItem value="OTHER">Other</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Previous school (optional)">
            <Input name="previousSchool" className="h-12 bg-card" />
          </Field>
          <Field label="Aadhaar number (optional)">
            <Input
              name="studentAadhar"
              inputMode="numeric"
              maxLength={12}
              className="h-12 bg-card"
            />
          </Field>
          <Field label="APAAR ID (optional)">
            <Input name="apaarId" className="h-12 bg-card" />
          </Field>
        </div>
      </FormSection>
      <FormSection
        title="Parent & guardian"
        description="At least one parent or guardian name and 10-digit mobile number is required."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Father name">
            <Input name="fatherName" className="h-12 bg-card" />
          </Field>
          <Field label="Father mobile">
            <Input
              name="fatherPhone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              className="h-12 bg-card"
            />
          </Field>
          <Field label="Mother name">
            <Input name="motherName" className="h-12 bg-card" />
          </Field>
          <Field label="Mother mobile">
            <Input
              name="motherPhone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              className="h-12 bg-card"
            />
          </Field>
          <Field label="Guardian name">
            <Input name="guardianName" className="h-12 bg-card" />
          </Field>
          <Field label="Guardian mobile">
            <Input
              name="guardianPhone"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              className="h-12 bg-card"
            />
          </Field>
          <Field label="Guardian relationship">
            <Input name="guardianRelation" className="h-12 bg-card" />
          </Field>
          <Field label="Email (optional)">
            <Input name="email" type="email" className="h-12 bg-card" />
          </Field>
        </div>
      </FormSection>
      <FormSection
        title="Address & services"
        description="These details help the school prepare the admission record."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Address">
            <Textarea name="address" className="min-h-24 bg-card" />
          </Field>
          <Field label="Medical conditions (optional)">
            <Textarea name="medicalConditions" className="min-h-24 bg-card" />
          </Field>
          <Field label="City">
            <Input name="city" className="h-12 bg-card" />
          </Field>
          <Field label="District">
            <Input name="district" className="h-12 bg-card" />
          </Field>
          <Field label="State">
            <Input name="state" className="h-12 bg-card" />
          </Field>
          <Field label="PIN code">
            <Input
              name="pincode"
              inputMode="numeric"
              maxLength={6}
              className="h-12 bg-card"
            />
          </Field>
        </div>
        <label className="mt-5 flex items-center gap-3 rounded-xl border border-border bg-card p-4 text-sm font-medium">
          <Checkbox
            checked={transportRequired}
            onCheckedChange={(value) => setTransportRequired(value === true)}
          />
          Transport service required
        </label>
      </FormSection>
      <input
        name="website"
        className="hidden"
        tabIndex={-1}
        autoComplete="off"
      />
      <label className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/60 p-4 text-sm leading-6 text-foreground dark:border-indigo-800/50 dark:bg-indigo-950/35">
        <Checkbox
          checked={applicationConsent}
          onCheckedChange={(value) => setApplicationConsent(value === true)}
        />
        <span>
          I confirm these details are accurate and consent to the school storing
          and reviewing them for this admission application. <strong>Required</strong>
        </span>
      </label>
      <label className="flex items-start gap-3 rounded-2xl border border-border bg-muted/40 p-4 text-sm leading-6 text-muted-foreground">
        <Checkbox
          checked={whatsappOptIn}
          onCheckedChange={(value) => setWhatsappOptIn(value === true)}
        />
        <span>
          Send me optional application updates on WhatsApp. I can submit this
          application without choosing WhatsApp updates.
        </span>
      </label>
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
        >
          {error}
        </p>
      )}
      <Button
        type="submit"
        disabled={submitting || !academicYear || !classId || !applicationConsent}
        className="h-12 w-full rounded-xl bg-indigo-600 text-base font-bold hover:bg-indigo-700"
      >
        {submitting ? (
          <>
            <LoaderCircle className="animate-spin" />
            Submitting application…
          </>
        ) : (
          <>
            Submit application <ChevronRight />
          </>
        )}
      </Button>
      <p className="flex items-center justify-center gap-2 text-xs text-slate-500">
        <ShieldCheck className="size-4 text-emerald-600" />
        Your information is securely shared only with {school.name}.
      </p>
    </form>
  );
}

function FormSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-3xl border border-border bg-muted/35 p-5 sm:p-6">
      <h2 className="text-lg font-black text-foreground">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-sm font-bold text-slate-700">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </Label>
      {children}
    </div>
  );
}
