import { SCHOOL_MODULES, normalizeAllowedRoutes } from "./route-access.ts";

export const leadStages = ["NEW","CONTACTED","DEMO_SCHEDULED","QUOTATION_SENT","TRIAL","SUBSCRIBED","LOST"] as const;
export const subscriptionStates = ["TRIAL","ACTIVE","EXPIRED","CANCELLED"] as const;
export const onboardingChecklist = ["School profile","Academic year","Classes and sections","Staff accounts","Data import","Training","Go-live"] as const;
export const moduleKeys = SCHOOL_MODULES.map(m => m.key);
export function isPlatformOwner(clerkId: string | null, configured: string | undefined, activeSuperAdmin: boolean) {
  return Boolean(clerkId && activeSuperAdmin && configured?.split(",").map(v=>v.trim()).filter(Boolean).includes(clerkId));
}
export function selectedModules(values: unknown[]): string[] {
  if (values.some(v=>typeof v!=="string" || !moduleKeys.some(k=>k===v))) throw new Error("Choose valid school modules.");
  return [...new Set(values as string[])];
}
export function provisionRoutes(modules: string[]) {
  return normalizeAllowedRoutes(["settings","notification-inbox", ...SCHOOL_MODULES.filter(m=>modules.includes(m.key)).flatMap(m=>[...m.routes])]);
}
export function parsePaise(value: string) {
  if (!/^\d{1,8}(?:\.\d{1,2})?$/.test(value)) throw new Error("Enter an INR amount with up to two decimal places.");
  const [whole, fraction=""] = value.split(".");
  const result = Number(whole)*100 + Number(fraction.padEnd(2,"0"));
  if (result > 1_000_000_000) throw new Error("Amount exceeds supported limit.");
  return result;
}
export function calendarDate(value: string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Choose a valid date.");
  const date = new Date(value+"T00:00:00.000Z");
  if(!Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==value) throw new Error("Choose a valid date.");
  return date;
}
export function renewalDays(end: Date, now: Date) {
  const day = new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const parts = Object.fromEntries(day.map(p=>[p.type,p.value]));
  return Math.round((end.getTime()-Date.parse(parts.year+"-"+parts.month+"-"+parts.day+"T00:00:00Z"))/86400000);
}
export function canTransitionDocument(kind: string, from: string, to: string) {
  const allowed: Record<string,string[]> = kind==="QUOTE"?{DRAFT:["ISSUED","VOID"],ISSUED:["ACCEPTED","VOID"]}:kind==="INVOICE"?{DRAFT:["ISSUED","VOID"],ISSUED:["PAID","VOID"]}:{};
  return allowed[from]?.includes(to) ?? false;
}

/** One alert per term and threshold; only the closest applicable threshold is emitted. */
export function renewalThreshold(days:number): number|null {
 if(days<0)return -1;
 if(days===0)return 0;
 if(days<=7)return 7;
 if(days<=14)return 14;
 if(days<=30)return 30;
 return null;
}
