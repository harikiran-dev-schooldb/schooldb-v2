"use client";
import { useState } from "react";
const views=[
 {name:"Admissions",columns:["Enquiry","Application","Interview"],records:[["DEMO-001","Sample applicant A","Enquiry"],["DEMO-002","Sample applicant B","Application"]]},
 {name:"Support",columns:["Open","In progress","Resolved"],records:[["DEMO-003","Sample transport query","Open"],["DEMO-004","Sample document request","In progress"]]},
 {name:"Teacher",columns:["Scheduled","In progress","Completed"],records:[["DEMO-005","Sample class attendance","Scheduled"],["DEMO-006","Sample homework review","In progress"]]},
 {name:"Student & family",columns:["Upcoming","In progress","Completed"],records:[["DEMO-007","Sample maths homework","Upcoming"],["DEMO-008","Sample reading assignment","In progress"]]},
] as const;
export function DemoWorkspace(){
 const [view,setView]=useState(0);
 const [changes,setChanges]=useState<Record<string,string>>({});
 const current=views[view];
 return <div className="space-y-5"><div className="flex flex-wrap gap-2">{views.map((v,i)=><button key={v.name} aria-pressed={view===i} onClick={()=>setView(i)} className={"rounded-xl border px-4 py-2 text-sm font-semibold "+(view===i?"bg-indigo-700 text-white":"bg-white text-slate-700")}>{v.name}</button>)}</div><div className="rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-xl font-bold">{current.name} · Sample school</h2><button onClick={()=>setChanges({})} className="rounded-lg border px-3 py-2 text-sm">Reset sample</button></div><div className="mt-5 grid gap-3 sm:grid-cols-3">{current.columns.map(stage=><div key={stage} className="rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold text-slate-600">{stage}</p><p className="mt-2 text-2xl font-bold text-indigo-700">{current.records.filter(r=>(changes[r[0]]??r[2])===stage).length}</p></div>)}</div><div className="mt-5 space-y-3">{current.records.map(r=><div key={r[0]} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><div><p className="font-semibold">{r[1]}</p><p className="text-xs text-slate-500">{r[0]}</p></div><select aria-label={"Sample stage "+r[0]} value={changes[r[0]]??r[2]} onChange={e=>setChanges(old=>({...old,[r[0]]:e.target.value}))} className="rounded-lg border bg-white p-2 text-sm">{current.columns.map(s=><option key={s}>{s}</option>)}</select></div>)}</div></div></div>;
}
