"use client";

import { useState } from "react";
import { ArrowRight, Menu, MessageSquareText, Mail, X } from "lucide-react";

const navigation = [
  ["Solutions", "#solutions"], ["Platform", "#platform"], ["For your team", "#roles"],
  ["Mobile apps", "#mobile"], ["Onboarding", "#onboarding"], ["Pricing", "#pricing"], ["Security", "/security"],
] as const;

export function MarketingMobileMenu({ whatsappDemo }: { whatsappDemo: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative xl:hidden" onKeyDown={event => { if (event.key === "Escape") setOpen(false); }}>
      <button type="button" aria-expanded={open} aria-controls="marketing-mobile-nav" aria-label={open ? "Close navigation" : "Open navigation"} onClick={() => setOpen(!open)} className="flex size-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700">
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      {open && <nav id="marketing-mobile-nav" aria-label="Mobile navigation" className="absolute right-0 top-full mt-3 grid w-52 gap-1 rounded-xl border border-slate-200 bg-white p-2 text-sm font-semibold shadow-xl">
        {navigation.map(([label, href]) => <a key={href} href={href} onClick={() => setOpen(false)} className="rounded-lg p-3 hover:bg-indigo-50 focus-visible:bg-indigo-50">{label}</a>)}
        <a href={whatsappDemo} onClick={() => setOpen(false)} className="rounded-lg bg-indigo-600 p-3 text-white">Book a demo</a>
      </nav>}
    </div>
  );
}

const moduleOptions = ["Admissions", "School Support", "Complete School ERP"] as const;
const inputClass = "min-w-0 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-indigo-600";

export function DemoEnquiry({ email, phone }: { email: string; phone: string }) {
  const [school, setSchool] = useState("");
  const [size, setSize] = useState("");
  const [modules, setModules] = useState<string[]>([]);
  function message() {
    return ["Hello SchoolDB, I would like a personalised demo.", "School: " + (school.trim() || "To be discussed"), "Student count: " + (size || "To be discussed"), "Interested in: " + (modules.join(", ") || "Help me choose"), "Please share available modules, onboarding details and a quotation."].join("\n");
  }
  return (
    <section aria-labelledby="demo-form-title" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <h3 id="demo-form-title" className="text-xl font-bold text-slate-950">Plan your school demo</h3>
      <p className="mt-1 text-sm text-slate-600">Tell us a little about your school. Choose how to send your enquiry.</p>
      <div className="mt-5 grid gap-4">
        <label className="grid gap-1.5 text-sm font-semibold text-slate-700">School name (optional)
          <input value={school} onChange={event => setSchool(event.target.value)} maxLength={120} placeholder="Your school name" className={inputClass} />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold text-slate-700">Number of students
          <select value={size} onChange={event => setSize(event.target.value)} className={inputClass}>
            <option value="">Select range (optional)</option><option>Under 300</option><option>300–800</option><option>801–1,500</option><option>More than 1,500</option>
          </select>
        </label>
        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-semibold text-slate-700">Interested in</legend>
          {moduleOptions.map(module => <label key={module} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700">
            <input type="checkbox" checked={modules.includes(module)} onChange={event => setModules(previous => event.target.checked ? [...previous, module] : previous.filter(item => item !== module))} className="size-4 accent-indigo-600" />{module}
          </label>)}
        </fieldset>
        <div className="grid gap-2 sm:grid-cols-2">
          <a href={`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message())}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-3 py-3 text-center text-sm font-bold text-white hover:bg-indigo-700"><MessageSquareText className="size-4 shrink-0" /> WhatsApp <ArrowRight className="size-4 shrink-0" /></a>
          <a href={`mailto:${email}?subject=${encodeURIComponent("SchoolDB demo request")}&body=${encodeURIComponent(message())}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"><Mail className="size-4" /> Email enquiry</a>
        </div>
        <p className="text-xs leading-5 text-slate-500">This prepares a message in WhatsApp or your email app. Nothing is saved or sent by SchoolDB until you send it yourself. Please do not include student records or passwords.</p>
      </div>
    </section>
  );
}
