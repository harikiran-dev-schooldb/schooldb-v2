import { schoolDay } from "./core.ts";

export type FamilyAgendaKind = "HOMEWORK" | "EXAM" | "EVENT" | "FEE";
type Entry={id:string;title:string;date:Date|null;kind:FamilyAgendaKind};
export type FamilyAgendaItem={id:string;title:string;date:string;kind:FamilyAgendaKind};
const priority:Record<FamilyAgendaKind,number>={EXAM:0,HOMEWORK:1,FEE:2,EVENT:3};

export function buildFamilyAgenda(entries:readonly Entry[],parent:boolean,now=new Date()) {
  const today=schoolDay(now);
  const last=new Date(today+"T00:00:00Z");
  last.setUTCDate(last.getUTCDate()+6);
  const through=last.toISOString().slice(0,10);
  const seen=new Set<string>();
  const rows:FamilyAgendaItem[]=[];
  const overdueFees=new Set<string>();
  for(const e of entries) {
    if(!e.date || !Number.isFinite(e.date.getTime()) || (!parent && e.kind==="FEE")) continue;
    const day=e.date.toISOString().slice(0,10);
    const key=e.kind+":"+e.id;
    if(day<today&&e.kind==="FEE"&&parent)overdueFees.add(key);
    if(day<today||day>through||seen.has(key))continue;
    seen.add(key);
    rows.push({id:key,title:e.title,date:day,kind:e.kind});
  }
  rows.sort((a,b)=>a.date.localeCompare(b.date)||priority[a.kind]-priority[b.kind]||a.id.localeCompare(b.id));
  return {asOf:today,through,total:rows.length,dueToday:rows.filter(row=>row.date===today).length,overdueFees:overdueFees.size,items:rows.slice(0,20)};
}
