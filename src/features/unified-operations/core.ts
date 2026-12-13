export type ActionSeverity = "urgent" | "attention" | "routine";
export type ActionSignal = {key:string; label:string; route:string; count:number|null; severity:ActionSeverity; description:string};
const priority:Record<ActionSeverity,number>={urgent:0,attention:1,routine:2};

export function prioritizeSignals(signals:readonly ActionSignal[]) {
  return signals.filter(s=>s.count===null || s.count>0).slice().sort((a,b)=>priority[a.severity]-priority[b.severity] || (b.count??0)-(a.count??0) || a.key.localeCompare(b.key));
}

export function schoolDay(now=new Date()) {
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const part=(type:string)=>parts.find(p=>p.type===type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function dateWindow(now=new Date()) {
  const day=schoolDay(now);
  return {day,date:new Date(day+"T00:00:00Z"),instant:new Date(day+"T00:00:00+05:30")};
}

/** Count checks, not people. Missing evidence must never be shown as healthy. */
export function summarizeReviewChecks(signals:readonly ActionSignal[]){
 return {checked:signals.length,clear:signals.filter(s=>s.count===0).length,attention:signals.filter(s=>s.count!==null&&s.count>0).length,urgent:signals.filter(s=>s.severity==="urgent"&&s.count!==null&&s.count>0).length,unavailable:signals.filter(s=>s.count===null).length};
}
