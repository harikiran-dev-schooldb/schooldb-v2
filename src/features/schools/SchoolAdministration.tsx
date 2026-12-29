"use client";
import { useCallback,useEffect,useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { isSchoolBrandColor, schoolBrandPalette } from "@/lib/school-brand-palette";
import { schoolLogoBrandColor } from "@/lib/logo-brand-color";
import { ArrowLeft, ArrowUpRight, BellRing, Building2, CalendarDays, CheckCircle2, ChevronRight, ClipboardCheck, CreditCard, Download, Globe2, History, Layers3, Loader2, MapPin, MessageSquare, Palette, Save, Search, ShieldCheck, Upload, Database, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { SchoolLogo } from "@/components/branding/SchoolLogo";
import { SchoolRouteAccessManager } from "./SchoolRouteAccessManager";
import { PROFILE_SECTIONS,PROFILE_DEFAULTS,type ProfileField } from "./school-profile";
type Snapshot={admissionSettings:{admissionRemindersEnabled:boolean;admissionEventAlertsEnabled:boolean}|null;school:{id:string;name:string;slug:string;logo:string|null;updatedAt:string;administrationProfile:Record<string,string>|null};academicYears:{id:string;name:string;active:boolean;admissionsEnabled:boolean;admissionPublicEnquiriesEnabled:boolean}[];history:{id:string;actorName:string;actorRole:string;action:string;summary:string;createdAt:string;metadata:{changedFields?:string[]}|null}[]};
const tabs=[...PROFILE_SECTIONS.slice(0,3).map(x=>({key:x.key,title:x.title})),{key:"modules",title:"Modules & routes"},...PROFILE_SECTIONS.slice(3,5).map(x=>({key:x.key,title:x.title})),{key:"admissions",title:"Admissions"},...PROFILE_SECTIONS.slice(5).map(x=>({key:x.key,title:x.title})),{key:"audit",title:"Audit history"},{key:"data",title:"Data management"}];
const icons: Record<string, LucideIcon> = {general:Building2,contact:MapPin,branding:Palette,modules:Layers3,billing:CreditCard,academic:CalendarDays,admissions:ClipboardCheck,communication:MessageSquare,security:ShieldCheck,audit:History,data:Database};
const tabDescriptions: Record<string,string>={general:"Identity & registration",contact:"Address & contact details",branding:"Logo & document identity",modules:"Modules & permissions",billing:"Plan & renewal details",academic:"Academic preferences",admissions:"Alerts & admission setup",communication:"Communication channels",security:"Access & administrative status",audit:"Configuration changes",data:"Configuration export"};
const fieldClass="h-12 w-full rounded-xl border border-border/80 bg-background px-3.5 text-sm shadow-sm outline-none transition hover:border-primary/30 focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:opacity-50";
const panelClass="premium-card min-w-0 overflow-hidden rounded-3xl border border-border/70 shadow-sm";
function SectionHeader({title,description,icon:Icon}:{title:string;description:string;icon:LucideIcon}){
  return <div className="flex items-start gap-3 border-b border-border/60 bg-gradient-to-r from-primary/[0.05] to-transparent px-5 py-5 sm:px-7"><div className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-5"/></div><div className="min-w-0"><h2 className="text-lg font-bold tracking-tight">{title}</h2><p className="mt-1 text-sm leading-5 text-muted-foreground">{description}</p></div></div>;
}
function AlertRow({title,description,checked,onChange,disabled}:{title:string;description:string;checked:boolean;onChange:(value:boolean)=>void;disabled:boolean}){
  return <div className="flex items-start justify-between gap-4 rounded-2xl border border-border/70 bg-background p-4 sm:items-center"><div className="flex min-w-0 items-start gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><BellRing className="size-5"/></span><div><p className="text-sm font-bold">{title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p><span className={"mt-2 inline-flex items-center gap-1.5 text-xs font-semibold "+(checked?"text-emerald-700":"text-muted-foreground")}><span className={"size-1.5 rounded-full "+(checked?"bg-emerald-500":"bg-slate-400")}/>{checked?"Enabled":"Disabled"}</span></div></div><Switch checked={checked} onCheckedChange={onChange} disabled={disabled} aria-label={title}/></div>;
}
function Field({
  field,
  value,
  onChange,
  disabled,
}: {
  field: ProfileField;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const id = "school-profile-" + field.key;
  if (field.kind === "color")
    return (
      <div className="min-w-0 space-y-2">
        <label htmlFor={id} className="text-sm font-semibold">
          {field.label}
        </label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            aria-label={`Choose ${field.label.toLowerCase()}`}
            className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border bg-card p-1"
            value={isSchoolBrandColor(value) ? value : "#2345c8"}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
          />
          <input
            id={id}
            className={fieldClass + " min-w-0 flex-1 font-mono"}
            type="text"
            aria-invalid={!!value && !isSchoolBrandColor(value)}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            disabled={disabled}
            placeholder={field.placeholder}
            maxLength={7}
            spellCheck={false}
            aria-describedby={id + "-hint"}
          />
          <Button
            type="button"
            variant="outline"
            disabled={disabled || !value}
            aria-label={`Reset ${field.label.toLowerCase()}`}
            onClick={() => onChange("")}
          >
            Reset
          </Button>
        </div>
        <p
          id={id + "-hint"}
          className="text-xs leading-5 text-muted-foreground"
        >
          {field.key === "primaryColor"
            ? "Used for buttons, navigation and highlights. Leave empty to use the logo color."
            : "Used for decorative accents and secondary highlights. Leave empty to follow primary."}{" "}
          Colors are adjusted for readable text in light and dark mode.
        </p>
      </div>
    );
  return (
    <div
      className={
        "min-w-0 space-y-2 " +
        (field.kind === "textarea" ? "md:col-span-2" : "")
      }
    >
      <label htmlFor={id} className="text-sm font-semibold">
        {field.label}
      </label>
      {field.options ? (
        <Select
          value={value || "__empty__"}
          onValueChange={(next) => onChange(next === "__empty__" ? "" : next)}
          disabled={disabled}
        >
          <SelectTrigger id={id} className={fieldClass}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="__empty__">Not set</SelectItem>
            {field.options.map((v) => (
              <SelectItem key={v} value={v}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : field.kind === "textarea" ? (
        <textarea
          id={id}
          rows={3}
          className="w-full rounded-xl border bg-card p-3 text-sm"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          maxLength={2000}
        />
      ) : (
        <input
          id={id}
          className={fieldClass}
          type={field.kind ?? "text"}
          step={field.kind === "number" ? "any" : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          placeholder={field.placeholder}
          maxLength={500}
        />
      )}
    </div>
  );
}
function BrandPreview({ primary, accent, logoUrl }: { primary: string; accent: string; logoUrl: string | null }) {
  const [automaticColor, setAutomaticColor] = useState("#2345c8");
  useEffect(() => {
    let cancelled = false;
    void schoolLogoBrandColor(logoUrl).then(color => { if (!cancelled) setAutomaticColor(color); });
    return () => { cancelled = true; };
  }, [logoUrl]);
  const base = schoolBrandPalette(isSchoolBrandColor(primary) ? primary : automaticColor);
  const highlight = isSchoolBrandColor(accent)
    ? schoolBrandPalette(accent)
    : base;
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold">Brand preview</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {(["light", "dark"] as const).map((mode) => (
          <div
            key={mode}
            className="space-y-3 rounded-2xl border p-4"
            style={{
              background: mode === "light" ? "#ffffff" : "#0b1220",
              color: mode === "light" ? "#0b1220" : "#ffffff",
            }}
          >
            <p className="text-xs font-semibold capitalize">
              {mode} appearance
            </p>
            <div className="flex flex-wrap gap-2">
              <span
                className="rounded-lg px-3 py-2 text-xs font-bold"
                style={{
                  background: base[mode],
                  color: mode === "light" ? "#ffffff" : "#0b1220",
                }}
              >
                Primary action
              </span>
              <span
                className="rounded-lg px-3 py-2 text-xs font-bold"
                style={{
                  background: highlight[mode],
                  color: mode === "light" ? "#ffffff" : "#0b1220",
                }}
              >
                Accent
              </span>
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <span style={{ color: mode === "light" ? "#047857" : "#6EE7B7" }}>Success</span>
              <span style={{ color: mode === "light" ? "#B45309" : "#FCD34D" }}>Warning</span>
              <span style={{ color: mode === "light" ? "#B91C1C" : "#FCA5A5" }}>Error</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
export function SchoolAdministration({schoolId,schoolSlug}:{schoolId:string;schoolSlug:string}){
  const router=useRouter();
  const [data,setData]=useState<Snapshot|null>(null);
  const [tab,setTab]=useState("general");
  const [query,setQuery]=useState("");
  const [profile,setProfile]=useState<Record<string,string>>({});
  const [name,setName]=useState("");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [alerts,setAlerts]=useState({admissionRemindersEnabled:false,admissionEventAlertsEnabled:false});
  const endpoint="/api/v1/schools/"+encodeURIComponent(schoolId)+"/administration";
  const apply=useCallback((next:Snapshot)=>{setData(next);setProfile({...PROFILE_DEFAULTS,...next.school.administrationProfile});setName(next.school.name);setAlerts(next.admissionSettings??{admissionRemindersEnabled:false,admissionEventAlertsEnabled:false});},[]);
  const load=useCallback(async(signal?:AbortSignal)=>{try{const res=await fetch(endpoint,{cache:"no-store",signal});const json=await res.json();if(!res.ok||!json.success)throw new Error(json.message??"Unable to load school settings.");if(!signal?.aborted){setError("");apply(json.data);}}catch(e){if(!signal?.aborted)setError(e instanceof Error?e.message:"Unable to load settings.");}finally{if(!signal?.aborted)setLoading(false);}},[endpoint,apply]);
  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok || !json.success) throw new Error(json.message ?? "Unable to load school settings.");
        if (!controller.signal.aborted) {
          setError("");
          apply(json.data);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setError(error instanceof Error ? error.message : "Unable to load settings.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [endpoint, apply]);
  const dirty=!!data&&(name!==data.school.name||JSON.stringify(profile)!==JSON.stringify({...PROFILE_DEFAULTS,...data.school.administrationProfile}));
  async function save(){if(!data)return;setBusy(true);setError("");try{const res=await fetch(endpoint,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({name,profile,updatedAt:data.school.updatedAt})});const json=await res.json();if(!res.ok||!json.success)throw new Error(json.message??"Unable to save.");apply(json.data);router.refresh();toast.success("School settings saved.");}catch(e){setError(e instanceof Error?e.message:"Unable to save settings.");}finally{setBusy(false);}}
  async function saveAlerts(){setBusy(true);try{const res=await fetch(endpoint,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(alerts)});const json=await res.json();if(!res.ok||!json.success)throw new Error(json.message??"Unable to save.");apply(json.data);toast.success("Admissions alerts saved.");}catch(e){toast.error(e instanceof Error?e.message:"Unable to save alerts.");}finally{setBusy(false);}}
  async function exportConfig(){setBusy(true);try{const res=await fetch(endpoint,{method:"POST"});const json=await res.json();if(!res.ok||!json.success)throw new Error(json.message??"Export failed.");const url=URL.createObjectURL(new Blob([JSON.stringify(json.data,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download=(data?.school.slug??"school")+"-configuration.json";a.click();URL.revokeObjectURL(url);toast.success("Configuration exported.");}catch(e){toast.error(e instanceof Error?e.message:"Export failed.");}finally{setBusy(false);}}
  async function uploadLogo(file:File){setBusy(true);try{const form=new FormData();form.set("file",file);const res=await fetch("/api/v1/schools/"+encodeURIComponent(schoolId)+"/logo",{method:"POST",body:form});const json=await res.json();if(!res.ok||!json.success)throw new Error(json.message??"Upload failed.");await load();toast.success("Logo updated.");}catch(e){toast.error(e instanceof Error?e.message:"Upload failed.");}finally{setBusy(false);}}
  if(loading)return <div className="space-y-5 p-4 sm:p-6" aria-label="Loading school settings" aria-busy="true"><div className="h-40 animate-pulse rounded-3xl bg-muted"/><div className="grid gap-5 lg:grid-cols-[240px_minmax(0,1fr)]"><div className="h-96 animate-pulse rounded-3xl bg-muted"/><div className="h-96 animate-pulse rounded-3xl bg-muted"/></div></div>;
  const back=<Button asChild variant="outline" size="sm"><Link href={`/${schoolSlug}/schools`}><ArrowLeft className="size-4"/> Back to Schools</Link></Button>;
  if(!data)return <div className="space-y-4 p-6">{back}<PageHeader title="School settings unavailable" description={error||"School not found."}/></div>;
  const section=PROFILE_SECTIONS.find(s=>s.key===tab);
  const ActiveIcon=icons[tab]??Building2;
  const shownTabs=tabs.filter(item=> (item.title+" "+tabDescriptions[item.key]).toLowerCase().includes(query.trim().toLowerCase()));
  const alertsDirty=alerts.admissionEventAlertsEnabled!==(data.admissionSettings?.admissionEventAlertsEnabled??false)||alerts.admissionRemindersEnabled!==(data.admissionSettings?.admissionRemindersEnabled??false);
  const target="/"+data.school.slug;
  const link=(label:string,path:string)=><Link key={path} href={target+"/"+path} className="group flex min-w-0 items-center justify-between gap-3 rounded-xl border border-border/70 bg-background px-4 py-3 text-sm font-semibold transition hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><span>{label}</span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary"/></Link>;
  return <div className="mx-auto max-w-[1500px] space-y-4 p-4 pb-12 sm:p-5">
    <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground"><Link href={`/${schoolSlug}/schools`} className="hover:text-primary">Schools</Link><ChevronRight className="size-3"/><span className="text-foreground">School settings</span></div>
    <section className="rounded-2xl border border-slate-200/80 bg-white/95 p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-slate-900/95 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3.5"><SchoolLogo src={data.school.logo} schoolName={data.school.name} sizes="64px" className="size-14 rounded-2xl shadow-sm sm:size-16"/><div className="min-w-0"><p className="text-[11px] font-bold uppercase tracking-[0.14em] text-primary">Super Admin · School settings</p><h1 className="mt-0.5 break-words text-xl font-extrabold tracking-[-0.025em] sm:text-2xl">{data.school.name}</h1><div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground"><span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 px-2.5 py-0.5"><Globe2 className="size-3.5"/>/{data.school.slug}</span><span>Manage this school workspace</span></div></div></div>
        <Button asChild size="sm" className="w-full shrink-0 rounded-xl sm:w-auto"><Link href={target}>Open school<ArrowUpRight className="size-4"/></Link></Button>
      </div>
    </section>
    <div className="grid gap-3 sm:grid-cols-3">
      {([{label:"Academic year",value:data.academicYears.find(y=>y.active)?.name??"Not configured",icon:CalendarDays,detail:"Current teaching year"},{label:"Admissions alerts",value:data.admissionSettings?.admissionEventAlertsEnabled?"Enabled":"Disabled",icon:BellRing,detail:"Event notification preference"},{label:"School profile",value:"Configuration",icon:ShieldCheck,detail:"Super administrator access"}]).map(({label,value,icon:Icon,detail})=><div key={label} className="premium-card flex min-w-0 items-center gap-3 rounded-2xl border border-border/60 p-4"><div className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5"/></div><div className="min-w-0"><p className="text-xs font-medium text-muted-foreground">{label}</p><p className="truncate text-base font-bold">{value}</p><p className="text-[11px] text-muted-foreground">{detail}</p></div></div>)}
    </div>
    <div className="grid items-start gap-5 lg:grid-cols-[248px_minmax(0,1fr)] xl:grid-cols-[272px_minmax(0,1fr)]">
      <aside className="premium-card rounded-3xl border border-border/60 p-3 lg:sticky lg:top-5">
        <div className="px-2 pb-3 pt-2"><p className="text-sm font-bold">Configuration</p><p className="mt-0.5 text-xs text-muted-foreground">Choose a settings section</p></div>
        <div className="relative mb-3"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><input aria-label="Search settings sections" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find a setting..." className="h-10 w-full rounded-xl border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary"/></div>
        <nav aria-label="School settings sections" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-1">
          {shownTabs.map(item=>{const Icon=icons[item.key]??Building2;const active=tab===item.key;return <button key={item.key} type="button" aria-current={active?"page":undefined} disabled={busy||dirty&&item.key==="modules"||alertsDirty&&item.key!=="admissions"} onClick={()=>{setTab(item.key);if((item.key==="audit"||tab==="modules")&&!dirty)void load();}} className={"group flex min-w-0 items-center gap-2.5 rounded-xl px-2.5 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 "+(active?"bg-primary/10 text-primary ring-1 ring-inset ring-primary/15":"hover:bg-muted/60 text-foreground")}><Icon className="size-4 shrink-0"/><span className="min-w-0 flex-1"><span className="block text-xs font-bold sm:text-sm">{item.title}</span><span className="hidden truncate text-[11px] font-normal text-muted-foreground lg:block">{tabDescriptions[item.key]}</span></span>{active&&<ChevronRight className="hidden size-4 shrink-0 lg:block"/>}</button>})}
        </nav>
        {!shownTabs.length&&<p className="p-3 text-sm text-muted-foreground">No matching sections.</p>}
      </aside>
      <main className="min-w-0 space-y-4">
        {error&&<div role="alert" className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">{error}</div>}
        {dirty&&<div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4"><div><p className="text-sm font-bold text-amber-900">Unsaved profile changes</p><p className="text-xs text-amber-800">Save or discard before editing modules or uploading a logo.</p></div><div className="flex gap-2"><Button variant="outline" disabled={busy} onClick={()=>apply(data)}>Discard</Button><Button disabled={busy||!name.trim()} onClick={()=>void save()}><Save className="size-4"/>Save profile</Button></div></div>}
        {section&&<section className={panelClass}><SectionHeader title={section.title} description={section.description} icon={ActiveIcon}/><div className="space-y-6 p-5 sm:p-7">
          {tab==="general"&&<><div className="space-y-2"><label htmlFor="school-name" className="text-sm font-semibold">School name</label><input id="school-name" className={fieldClass} value={name} onChange={e=>setName(e.target.value)} disabled={busy} maxLength={200}/></div><div className="rounded-2xl border border-border/60 bg-muted/30 p-4"><p className="flex items-center gap-2 text-xs font-semibold text-muted-foreground"><Globe2 className="size-4"/>Current school URL</p><p className="mt-2 break-all text-sm font-bold">/{data.school.slug}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">Proposed URL is recorded only; existing login and public links are not renamed.</p></div></>}
          {tab==="branding"&&<><div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-muted/20 p-4"><SchoolLogo src={data.school.logo} schoolName={data.school.name} sizes="72px" className="size-[72px] rounded-2xl"/><div className="min-w-0 flex-1"><p className="text-sm font-bold">School logo</p><p className="mt-1 text-xs text-muted-foreground">PNG, JPG or WebP · Maximum 5 MB</p><label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-xl border bg-card px-3 py-2 text-xs font-semibold shadow-xs hover:border-primary/40 has-[:disabled]:opacity-50"><Upload className="size-4"/>{data.school.logo?"Replace logo":"Upload logo"}<input type="file" aria-label="School logo" accept="image/png,image/jpeg,image/webp" disabled={busy||dirty} className="sr-only" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void uploadLogo(file);}}/></label></div></div><p className="text-xs text-muted-foreground">Letterhead and signatory details are stored for future document integration; existing templates remain unchanged.</p><div className="grid gap-2 sm:grid-cols-2">{link("Certificate templates","setup/certificate-settings")}{link("ID cards","id-cards")}</div></>}
          {tab==="security"&&<p className="rounded-xl bg-muted/50 p-3 text-sm">Status is a recorded administrative request, not a live access switch. Existing users remain unaffected.</p>}
          {tab==="academic"&&<><div className="grid gap-2 sm:grid-cols-2">{link("Academic years","academic-year")}{link("School calendar","calendar")}{link("School periods","periods")}</div><div className="space-y-2">{data.academicYears.map(year=><div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 text-sm" key={year.id}><strong>{year.name}</strong><span className="text-xs text-muted-foreground">{year.active?"Active teaching year":"Teaching inactive"} · {year.admissionsEnabled?"Admissions enabled":"Admissions closed"}</span></div>)}</div><p className="text-xs text-muted-foreground">Time zone and date format are stored preferences; they do not change existing reports.</p></>}
          {tab==="communication"&&<div className="grid gap-2 sm:grid-cols-2">{link("Announcements","notifications")}{link("Notification inbox","notification-inbox")}{link("Parent–teacher inbox","messages")}{link("Automation & alerts","automations")}{link("Support queries","queries")}{link("WhatsApp","whatsapp")}</div>}
          {tab==="security"&&<div className="grid gap-2 sm:grid-cols-2">{link("User accounts","users")}{link("Account settings","settings")}</div>}
          {tab==="branding"&&<BrandPreview primary={profile.primaryColor??""} accent={profile.accentColor??""} logoUrl={data.school.logo}/>}
          <div className="grid gap-x-5 gap-y-5 md:grid-cols-2">{section.fields.map(field=><Field key={field.key} field={field} value={profile[field.key]??""} onChange={value=>setProfile(p=>({...p,[field.key]:value}))} disabled={busy}/>)}</div>
        </div><footer className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/20 px-5 py-4 sm:px-7"><p className="flex items-center gap-2 text-xs text-muted-foreground">{!dirty&&<CheckCircle2 className="size-4 text-emerald-600"/>}{dirty?"Changes not saved":"All profile changes saved"}</p><Button className="rounded-xl" disabled={busy||!dirty||!name.trim()} onClick={()=>void save()}>{busy?<Loader2 className="size-4 animate-spin"/>:<Save className="size-4"/>}Save settings</Button></footer></section>}
        {tab==="modules"&&<SchoolRouteAccessManager targetSchoolId={schoolId} schoolSlug={schoolSlug} embedded/>}
        {tab==="admissions"&&<><section className={panelClass}><SectionHeader title="Admissions alerts" description="Manage administrator notification preferences for this school." icon={BellRing}/><div className="space-y-3 p-5 sm:p-7"><AlertRow title="Admission event alerts" description="New enquiries, applications, decisions and stage updates. Push delivery depends on device permissions and provider configuration." checked={alerts.admissionEventAlertsEnabled} onChange={v=>setAlerts(p=>({...p,admissionEventAlertsEnabled:v}))} disabled={busy||dirty}/><AlertRow title="Daily action reminders" description="Due follow-ups, upcoming appointments, pending documents and overdue applications." checked={alerts.admissionRemindersEnabled} onChange={v=>setAlerts(p=>({...p,admissionRemindersEnabled:v}))} disabled={busy||dirty}/><p className="text-xs leading-5 text-muted-foreground">Admin-only alerts contain no student or parent personal details.</p></div><footer className="flex flex-wrap items-center justify-end gap-2 border-t bg-muted/20 p-4"><Button variant="outline" disabled={busy||!alertsDirty} onClick={()=>setAlerts(data.admissionSettings??{admissionRemindersEnabled:false,admissionEventAlertsEnabled:false})}>Discard</Button><Button disabled={busy||dirty||!alertsDirty} onClick={()=>void saveAlerts()}><Save className="size-4"/>Save alert preferences</Button></footer></section><section className={panelClass}><SectionHeader title="Admissions configuration" description="Open the existing school-specific tools." icon={ClipboardCheck}/><div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-7">{link("Admission settings","admissions/settings")}{link("Fee structure","admissions/fees")}{link("Seat planning","admissions/planning")}{link("Setup checklist","admissions/setup")}</div></section></>}
        {tab==="audit"&&<section className={panelClass}><SectionHeader title="Configuration history" description="Recent changes made to this school by administrators." icon={History}/><div className="space-y-1 p-5 sm:p-7">{data.history.length===0&&<div className="rounded-2xl border border-dashed p-8 text-center"><History className="mx-auto mb-3 size-8 text-muted-foreground"/><p className="text-sm font-semibold">No configuration changes yet</p><p className="mt-1 text-xs text-muted-foreground">Changes will appear here after saving.</p></div>}{data.history.map(event=><div key={event.id} className="flex gap-3 border-b border-border/50 py-4 last:border-0"><div className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><History className="size-4"/></div><div className="min-w-0 flex-1"><p className="text-sm font-bold">{event.summary}</p><p className="mt-1 text-xs text-muted-foreground">{event.actorName} · {event.actorRole} · {new Date(event.createdAt).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})}</p>{event.metadata?.changedFields?.length?<div className="mt-2 flex flex-wrap gap-1">{event.metadata.changedFields.map(key=><span key={key} className="rounded-md bg-muted px-2 py-1 text-[11px]">{key}</span>)}</div>:null}</div></div>)}</div></section>}
        {tab==="data"&&<section className={panelClass}><SectionHeader title="School configuration export" description="Secure school-specific configuration tools." icon={Database}/><div className="space-y-5 p-5 sm:p-7"><div className="rounded-2xl border border-border/70 bg-muted/20 p-5"><p className="font-bold">Configuration snapshot · JSON</p><p className="mt-2 text-sm leading-6 text-muted-foreground">Export saved profile, module access and academic-year configuration. No student or teacher records are included. This is not a full database backup.</p><Button className="mt-4 rounded-xl" disabled={busy||dirty} onClick={()=>void exportConfig()}><Download className="size-4"/>Export configuration</Button></div><div className="grid gap-3 sm:grid-cols-2">{link("Report exports","reports")}{link("School audit logs","audit-logs")}</div></div></section>}
      </main>
    </div>
  </div>;
}
