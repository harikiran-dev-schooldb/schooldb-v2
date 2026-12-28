"use client";
import {useState} from "react";
import {FormSelect} from "@/components/common/forms/FormSelect";
import {Button} from "@/components/ui/button";
import {Textarea} from "@/components/ui/textarea";
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from "@/components/ui/dialog";
import {planMarksPaste,type MarkTarget,type PasteMode,type MarkChange} from "@/lib/spreadsheet-marks";
export function MarksPasteDialog({targets,max,initialText="",initialStart=0,initialMode="admission",onClose,onApply}:{targets:MarkTarget[];max:number;initialText?:string;initialStart?:number;initialMode?:PasteMode;onClose:()=>void;onApply:(changes:MarkChange[])=>void}){
 const [text,setText]=useState(initialText);
 const [mode,setMode]=useState<PasteMode>(initialMode);
 const [start,setStart]=useState(initialStart);
 const [review,setReview]=useState(false);
 const plan=review?planMarksPaste(text,targets,mode,start,max):null;
 function change(){setReview(false);}
 return <Dialog open onOpenChange={open=>{if(!open)onClose();}}><DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
 <DialogHeader><DialogTitle>Paste marks from Excel</DialogTitle><DialogDescription>Only the loaded class, section and subject. Review every change before applying it to the unsaved marks form.</DialogDescription></DialogHeader>
 <div className="flex flex-wrap gap-2" role="group" aria-label="Paste format"><Button type="button" size="sm" variant={mode==="admission"?"secondary":"outline"} aria-pressed={mode==="admission"} onClick={()=>{setMode("admission");change();}}>Admission number + marks</Button><Button type="button" size="sm" variant={mode==="position"?"secondary":"outline"} aria-pressed={mode==="position"} onClick={()=>{setMode("position");change();}}>Marks in displayed order</Button></div>
 {mode==="position"?<label className="grid gap-1 text-sm font-medium">Start at student<FormSelect ariaLabel="Start at student" value={String(start)} onValueChange={(value)=>{setStart(Number(value));change();}} triggerClassName="h-11 text-sm sm:h-10" options={targets.map((t,i)=>({value:String(i),label:`${i+1}. ${t.admissionNo} — ${t.name}`}))}/><span className="text-xs font-normal text-muted-foreground">Every pasted line maps to the next displayed student, including absent students. No automatic skipping.</span></label>:<p className="text-sm text-muted-foreground">Copy two Excel columns: admission number and marks, without headers. Keep leading zeros in admission numbers.</p>}
 <label className="grid gap-1 text-sm font-medium">Paste spreadsheet cells<Textarea className="min-h-32 font-mono text-sm" rows={5} placeholder={mode==="admission"?"ADM001\t85\nADM002\t70":"85\n70\n92"} value={text} onChange={e=>{setText(e.target.value);change();}}/></label>
 <p className="text-xs text-muted-foreground">Maximum {max}. Blank cells, invalid values, duplicate admissions and absent/exempted students block the whole paste. Existing marks may be replaced only after review.</p>
 <Button type="button" variant="outline" disabled={!text.trim()} onClick={()=>setReview(true)}>Preview changes</Button>
 {plan&&<div aria-live="polite" className="space-y-2">{plan.errors.length?<div role="alert" className="rounded-lg border border-destructive/40 p-3 text-sm"><p className="font-semibold text-destructive">{plan.errors.length} errors — no changes applied</p><ul className="mt-2 max-h-40 list-disc overflow-y-auto pl-5">{plan.errors.map((error,i)=><li key={i}>{error}</li>)}</ul></div>:<><p className="text-sm font-semibold">{plan.changes.length} changes · {plan.unchanged} unchanged</p><div className="max-h-64 overflow-auto rounded-lg border"><table className="w-full text-left text-sm"><thead className="sticky top-0 bg-card"><tr><th className="p-2">Student</th><th className="p-2">Before</th><th className="p-2">After</th></tr></thead><tbody>{plan.changes.map(c=><tr key={c.id} className="border-t"><td className="p-2">{c.name}<span className="block text-xs text-muted-foreground">{c.admissionNo}</span></td><td className="p-2">{c.before??"—"}</td><td className="p-2 font-semibold">{c.after}</td></tr>)}</tbody></table></div></>}</div>}
 <DialogFooter><Button type="button" variant="outline" onClick={onClose}>Cancel</Button><Button type="button" disabled={!plan||plan.errors.length>0||!plan.changes.length} onClick={()=>{if(plan&&!plan.errors.length&&plan.changes.length)onApply(plan.changes);}}>Apply to form</Button></DialogFooter>
 </DialogContent></Dialog>;
}
