"use client";

import { useState, type FormEvent } from "react";

type StudentOption = {
  id: string;
  name: string;
  admissionHint: string;
  fatherName: string | null;
  motherName: string | null;
  guardianName: string | null;
};
type ApiResult<T> = { success: boolean; message: string; data?: T };
type TrackedTicket = { ticketNo: string; subject: string; status: string; updatedAt: string; parentConfirmedAt: string | null; messages: { body: string; createdAt: string }[] };

const categories = [
  { value: "STUDENT", label: "Student concern" },
  { value: "ACADEMIC", label: "Academics" },
  { value: "FEES", label: "Fees" },
  { value: "TRANSPORT", label: "Transport" },
  { value: "GENERAL", label: "General" },
];

const fieldClass = "mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const labelClass = "block text-sm font-semibold text-slate-800";

export function ParentQueryForm({ schoolSlug }: { schoolSlug: string }) {
  const [parentPhone, setParentPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [verificationToken, setVerificationToken] = useState("");
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [student, setStudent] = useState<StudentOption | null>(null);
  const [complaintBy, setComplaintBy] = useState("");
  const [complaintByOtherName, setComplaintByOtherName] = useState("");
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [ticketNo, setTicketNo] = useState("");
  const [mode, setMode] = useState<"create" | "track">("create");
  const [tracked, setTracked] = useState<TrackedTicket[]>([]);
  const [tracking, setTracking] = useState(false);

  async function sendOtp() {
    setError("");
    if (!/^[6-9]\d{9}$/.test(parentPhone)) {
      setError("Enter the 10-digit mobile number registered with the school.");
      return;
    }
    setSendingOtp(true);
    try {
      const response = await fetch("/api/v1/public/auth/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: parentPhone, schoolSlug }),
      });
      const result: { success?: boolean; message?: string; error?: string } = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || "Could not send the code.");
      setOtpSent(true);
      setOtp("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send the code. Try again.");
    } finally {
      setSendingOtp(false);
    }
  }

  async function verifyOtp() {
    setError("");
    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit code sent on WhatsApp.");
      return;
    }
    setVerifyingOtp(true);
    try {
      const response = await fetch(`/api/v1/public/support/${schoolSlug}/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: parentPhone, otp }),
      });
      const result: { success?: boolean; token?: string; error?: string } = await response.json();
      if (!response.ok || !result.success || !result.token) {
        throw new Error(result.error || "Could not verify the code.");
      }
      setVerificationToken(result.token);
      setOtp("");
      if (mode === "track") await loadTracking(result.token);
      else await loadStudents(result.token);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not verify the code. Try again.");
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function loadTracking(token: string) {
    setError("");
    setTracking(true);
    setTracked([]);
    try {
      const response = await fetch(`/api/v1/public/support/${schoolSlug}/tracking`, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      const result: ApiResult<TrackedTicket[]> = await response.json();
      if (response.status === 401) { setVerificationToken(""); setOtpSent(false); }
      if (!response.ok || !result.success) throw new Error(result.message || "Unable to load queries.");
      setTracked(result.data ?? []);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load queries."); }
    finally { setTracking(false); }
  }

  async function confirmResolution(reference: string) {
    setError("");
    setTracking(true);
    try {
      const response = await fetch(`/api/v1/public/support/${schoolSlug}/tracking`, {
        method: "POST", headers: { Authorization: `Bearer ${verificationToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ticketNo: reference }),
      });
      const result: ApiResult<{ confirmed: boolean }> = await response.json();
      if (response.status === 401) { setVerificationToken(""); setOtpSent(false); }
      if (!response.ok || !result.success) throw new Error(result.message || "Could not confirm resolution.");
      await loadTracking(verificationToken);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not confirm resolution."); }
    finally { setTracking(false); }
  }

  async function loadStudents(token: string) {
    setError("");
    setStudents([]);
    setSearching(true);
    try {
      const response = await fetch(`/api/v1/public/support/${schoolSlug}/students`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const result: ApiResult<StudentOption[]> = await response.json();
      if (response.status === 401) {
        setVerificationToken("");
        setOtpSent(false);
        throw new Error("Your verification expired. Request a new WhatsApp code.");
      }
      if (!response.ok || !result.success) throw new Error(result.message || "Student search failed.");
      const matches = result.data ?? [];
      setStudents(matches);
      setStudent(matches.length === 1 ? matches[0] : null);
      setComplaintBy("");
      setComplaintByOtherName("");
      if (!matches.length) setError("No active student is linked to this registered mobile number.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Student search failed. Try again.");
    } finally {
      setSearching(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!student) {
      setError("Choose the student before submitting.");
      return;
    }
    const form = new FormData(event.currentTarget);
    setSubmitting(true);
    try {
      const response = await fetch(`/api/v1/public/support/${schoolSlug}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${verificationToken}`,
        },
        body: JSON.stringify({
          studentId: student.id,
          category: form.get("category"),
          subject: form.get("subject"),
          description: form.get("description"),
          complaintBy,
          complaintByOtherName: complaintBy === "OTHER" ? complaintByOtherName.trim() : undefined,
          website: form.get("website"),
        }),
      });
      const result: ApiResult<{ ticketNo: string }> = await response.json();
      if (response.status === 401) {
        setVerificationToken("");
        setOtpSent(false);
        throw new Error("Your verification expired. Request a new WhatsApp code.");
      }
      if (!response.ok || !result.success || !result.data) throw new Error(result.message || "Could not submit the query.");
      setTicketNo(result.data.ticketNo);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit the query. Try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (ticketNo) return (
    <div className="py-9 text-center" role="status">
      <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-emerald-100 text-2xl text-emerald-700">✓</div>
      <h2 className="mt-5 text-2xl font-bold">Your query was sent</h2>
      <p className="mt-3 text-slate-600">The principal and school administration have received it.</p>
      <p className="mt-5 rounded-xl bg-slate-100 px-4 py-3 font-semibold">Reference: {ticketNo}</p>
      <p className="mt-3 text-sm text-slate-500">Keep this number if you need to follow up with the school.</p>
      <button type="button" className="mt-5 rounded-xl bg-primary px-5 py-3 font-bold text-primary-foreground" onClick={() => { setTicketNo(""); setVerificationToken(""); setOtpSent(false); setMode("track"); }}>Track my queries</button>
    </div>
  );

  if (!verificationToken) return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted/60 p-1">
        {(["create", "track"] as const).map((item) => <button key={item} type="button" disabled={sendingOtp || verifyingOtp} aria-pressed={mode === item} onClick={() => { setMode(item); setError(""); }} className={"min-h-11 rounded-lg px-3 py-2 text-sm font-bold transition-colors sm:min-h-9 " + (mode === item ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground")}>{item === "create" ? "New query" : "Track queries"}</button>)}
      </div>
      <div>
        <h2 className="text-lg font-bold">Verify your registered number</h2>
        <p className="mt-1 text-sm leading-6 text-slate-600">
          Only a registered student contact can raise a ticket. We’ll send a 6-digit verification code on WhatsApp.
        </p>
      </div>
      <label className={labelClass}>Registered mobile number
        <input
          required
          value={parentPhone}
          onChange={(event) => {
            setParentPhone(event.target.value.replace(/\D/g, "").slice(-10));
            setOtpSent(false);
            setOtp("");
            setError("");
          }}
          maxLength={10}
          inputMode="numeric"
          className={fieldClass}
          autoComplete="tel"
          placeholder="10-digit number registered with the school"
        />
      </label>
      {otpSent && <label className={labelClass}>WhatsApp verification code
        <input
          value={otp}
          onChange={(event) => setOtp(event.target.value.replace(/\D/g, "").slice(0, 6))}
          maxLength={6}
          inputMode="numeric"
          autoComplete="one-time-code"
          className={fieldClass}
          placeholder="6-digit code"
        />
      </label>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/15 dark:text-red-300">{error}</p>}
      {otpSent ? (
        <div className="space-y-3">
          <button type="button" onClick={verifyOtp} disabled={verifyingOtp || otp.length !== 6} className="w-full rounded-xl bg-primary px-5 py-3.5 font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
            {verifyingOtp ? "Verifying…" : "Verify and continue"}
          </button>
          <button type="button" onClick={sendOtp} disabled={sendingOtp} className="w-full text-sm font-semibold text-primary disabled:opacity-50">
            {sendingOtp ? "Sending…" : "Send a new code"}
          </button>
        </div>
      ) : (
        <button type="button" onClick={sendOtp} disabled={sendingOtp || parentPhone.length !== 10} className="w-full rounded-xl bg-primary px-5 py-3.5 font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
          {sendingOtp ? "Sending…" : "Send WhatsApp code"}
        </button>
      )}
      <p className="text-center text-xs text-slate-500">For privacy, we do not reveal whether an unverified number is registered.</p>
    </div>
  );

  if (mode === "track") return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">My school queries</h2>
        <button type="button" disabled={tracking} onClick={() => loadTracking(verificationToken)} className="text-sm font-bold text-primary">Refresh</button>
      </div>
      <p className="text-sm text-slate-600">Latest 50 queries submitted using this verified number for your currently linked students.</p>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-red-700 dark:bg-red-500/15 dark:text-red-300">{error}</p>}
      {tracking && <p role="status">Loading…</p>}
      {!tracking && !error && tracked.length === 0 && <p className="rounded-xl bg-slate-50 p-4">No queries found.</p>}
      {tracked.map((ticket) => <article key={ticket.ticketNo} className="space-y-3 rounded-2xl border border-slate-200 p-4">
        <p className="text-xs font-semibold text-primary">{ticket.ticketNo}</p>
        <h3 className="font-bold">{ticket.subject}</h3>
        <p className="text-sm font-medium text-slate-600">{ticket.status.replaceAll("_", " ")} · Updated {new Date(ticket.updatedAt).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
        {ticket.messages.length > 0 && <details className="text-sm"><summary className="cursor-pointer font-semibold">Recent school replies</summary><div className="mt-3 space-y-2">{ticket.messages.map((message, index) => <p key={index} className="whitespace-pre-wrap rounded-xl bg-slate-50 p-3">{message.body}</p>)}</div></details>}
        {ticket.parentConfirmedAt ? <p className="text-sm font-semibold text-emerald-700">Resolution confirmed</p> : ["RESOLVED", "CLOSED"].includes(ticket.status) && <button disabled={tracking} type="button" onClick={() => confirmResolution(ticket.ticketNo)} className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Confirm issue is resolved</button>}
      </article>)}
      <button type="button" disabled={tracking} className="text-sm font-bold text-primary" onClick={() => { setTracked([]); setVerificationToken(""); setOtpSent(false); setMode("create"); setError(""); }}>Exit tracking</button>
    </div>
  );

  const complaintOptions = student ? [
    { value: "FATHER", label: `Father — ${student.fatherName || "name not recorded"}` },
    { value: "MOTHER", label: `Mother — ${student.motherName || "name not recorded"}` },
    ...(student.guardianName
      ? [{ value: "GUARDIAN", label: `Guardian — ${student.guardianName}` }]
      : []),
    { value: "STUDENT", label: `Student — ${student.name}` },
    { value: "OTHER", label: "Other person" },
  ] : [];

  return (
    <form onSubmit={submit} className="space-y-6">
      <div>
        <h2 className="text-lg font-bold">Choose the student</h2>
        <p className="mt-1 text-sm text-slate-600">
          {students.length > 1
            ? "More than one student uses this number. Select the student this complaint is about."
            : "The student linked to the verified mobile number is shown below."}
        </p>
      </div>
      {searching && <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Loading linked students…</p>}
      {students.length > 0 && <div className="divide-y rounded-xl border border-slate-200" role="listbox" aria-label="Students linked to this mobile number">
          {students.map((item) => <button key={item.id} type="button" role="option" aria-selected={student?.id === item.id} onClick={() => {
            setStudent(item); setComplaintBy(""); setComplaintByOtherName(""); setError("");
          }} className={`block w-full px-4 py-4 text-left text-sm hover:bg-primary/5 dark:hover:bg-primary/15 ${student?.id === item.id ? "bg-primary/5 ring-2 ring-inset ring-primary dark:bg-primary/20 dark:ring-primary" : ""}`}>
            <span className="font-bold text-slate-900">{item.name}</span>
            <span className="ml-2 text-xs text-slate-500">Admission ending {item.admissionHint}</span>
            <span className="mt-2 grid gap-1 text-slate-600 sm:grid-cols-2">
              <span>Father: {item.fatherName || "Not recorded"}</span>
              <span>Mother: {item.motherName || "Not recorded"}</span>
            </span>
          </button>)}
        </div>}
      <label className={labelClass}>Verified mobile number
        <input
          value={parentPhone}
          readOnly
          maxLength={10}
          inputMode="numeric"
          className={fieldClass}
          autoComplete="tel"
          placeholder="10-digit number registered with the school"
        />
      </label>
      <button type="button" onClick={() => {
        setVerificationToken(""); setOtpSent(false); setStudent(null); setStudents([]); setComplaintBy(""); setComplaintByOtherName(""); setError("");
      }} className="-mt-3 text-sm font-semibold text-primary">Use a different number</button>
      <div className="border-t border-slate-200 pt-6">
        <h2 className="text-lg font-bold">Your query</h2>
      </div>
      <label className={labelClass}>Category
        <select name="category" required className={fieldClass} defaultValue="">
          <option value="" disabled>Select category</option>
          {categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      <label className={labelClass}>Complaint by
        <select required className={fieldClass} value={complaintBy} onChange={(event) => {
          setComplaintBy(event.target.value);
          if (event.target.value !== "OTHER") setComplaintByOtherName("");
        }} disabled={!student}>
          <option value="">Select who is raising the complaint</option>
          {complaintOptions.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      </label>
      {complaintBy === "OTHER" && <label className={labelClass}>Name of person raising the complaint
        <input
          required
          value={complaintByOtherName}
          onChange={(event) => setComplaintByOtherName(event.target.value)}
          minLength={2}
          maxLength={120}
          className={fieldClass}
          placeholder="Enter name"
          autoComplete="name"
        />
      </label>}
      <label className={labelClass}>Subject
        <input name="subject" required minLength={3} maxLength={160} className={fieldClass} placeholder="What is your query about?" />
      </label>
      <label className={labelClass}>Description
        <textarea name="description" required minLength={10} maxLength={5000} rows={5} className={fieldClass} placeholder="Tell the school what happened and what help you need." />
      </label>
      <div className="hidden" aria-hidden="true"><label>Website <input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700 dark:bg-red-500/15 dark:text-red-300">{error}</p>}
      <button type="submit" disabled={submitting || !student || !complaintBy || (complaintBy === "OTHER" && complaintByOtherName.trim().length < 2)} className="w-full rounded-xl bg-primary px-5 py-3.5 font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
        {submitting ? "Submitting…" : "Send query to school"}
      </button>
      <p className="text-center text-xs text-slate-500">Your verified number receives WhatsApp updates as the query moves through resolution.</p>
    </form>
  );
}
