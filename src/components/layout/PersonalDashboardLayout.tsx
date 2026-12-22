"use client";
import {useState,useSyncExternalStore,type ReactNode} from "react";
import {Button} from "@/components/ui/button";
import {ArrowUp,ArrowDown,GripVertical,Settings2} from "lucide-react";
import {parseLayout,moveWidget,type WidgetLayout} from "@/lib/dashboard-layout";
type Widget={id:string;title:string;wide:boolean;content:ReactNode};
const EVENT="schooldb:dashboard-layout";
function subscribe(fn:()=>void){window.addEventListener("storage",fn);window.addEventListener(EVENT,fn);return()=>{window.removeEventListener("storage",fn);window.removeEventListener(EVENT,fn);};}
const serverSnapshot=()=>null;
export function PersonalDashboardLayout({storageKey,widgets}:{storageKey:string;widgets:Widget[]}){
 const raw=useSyncExternalStore(subscribe,()=>{try{return localStorage.getItem(storageKey);}catch{return null;}},serverSnapshot);
 const defaults=widgets.map(({id,wide})=>({id,wide,hidden:false}));
 const [draft,setDraft]=useState<WidgetLayout[]|null>(null);
 const [notice,setNotice]=useState("");
 const [drag,setDrag]=useState<string|null>(null);
 const current=draft?parseLayout(JSON.stringify(draft),defaults):parseLayout(raw,defaults);
 const editing=draft!==null;
 function modify(id:string,patch:Partial<Pick<WidgetLayout,"hidden"|"wide">>){setDraft(current.map(item=>item.id===id?{...item,...patch}:item));}
 function save(){try{localStorage.setItem(storageKey,JSON.stringify(current));window.dispatchEvent(new Event(EVENT));setDraft(null);setNotice("Layout saved on this device.");}catch{setNotice("Browser storage unavailable. Your draft remains open.");}}
 return <section aria-label="Personal dashboard layout" className="space-y-3">
 <div className={editing ? "flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3 dark:border-indigo-500/25 dark:bg-indigo-500/10" : "flex flex-wrap items-center justify-between gap-2 px-0.5"}>
  <div className="flex items-center gap-2">
   {editing ? (
    <div><h2 className="text-sm font-semibold">Customizing dashboard layout</h2><p className="text-xs text-muted-foreground">Drag widgets or use buttons to reorder, resize, or hide. Saved on this device only.</p></div>
   ) : (
    <p className="text-xs font-medium text-muted-foreground">Workspace overview · Personal layout</p>
   )}
  </div>
  <div className="flex flex-wrap gap-2">{editing?<><Button type="button" size="sm" variant="outline" onClick={()=>setDraft(defaults)}>Restore default</Button><Button type="button" size="sm" variant="ghost" onClick={()=>setDraft(null)}>Cancel</Button><Button type="button" size="sm" onClick={save}>Save layout</Button></>:<Button type="button" size="sm" variant="ghost" className="h-8 gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground" onClick={()=>{setNotice("");setDraft(current);}}><Settings2 className="size-3.5"/>Customize layout</Button>}</div>
 </div>
 {notice&&<p role="status" className="text-xs text-muted-foreground">{notice}</p>}
 <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2">{current.map((item,index)=>{const widget=widgets.find(w=>w.id===item.id);if(!widget||(!editing&&item.hidden))return null;return <div key={item.id} data-widget-id={item.id} className={item.wide?"flex min-w-0 flex-col lg:col-span-2":"flex min-w-0 flex-col"} onDragOver={editing?e=>e.preventDefault():undefined} onDrop={editing?e=>{e.preventDefault();if(drag)setDraft(moveWidget(current,drag,item.id));setDrag(null);}:undefined}>
 {editing&&<div className="mb-1 flex flex-wrap items-center gap-1 rounded-lg border bg-muted p-2"><span draggable onDragStart={e=>{e.dataTransfer.setData("text/plain",item.id);e.dataTransfer.effectAllowed="move";setDrag(item.id);}} onDragEnd={()=>setDrag(null)} className="flex cursor-grab items-center gap-1 text-sm font-semibold"><GripVertical className="size-4"/>{widget.title}</span><div className="ml-auto flex flex-wrap gap-1"><Button type="button" size="sm" variant="ghost" disabled={index===0} aria-label={"Move "+widget.title+" up"} onClick={()=>setDraft(moveWidget(current,item.id,current[index-1].id))}><ArrowUp className="size-4"/></Button><Button type="button" size="sm" variant="ghost" disabled={index===current.length-1} aria-label={"Move "+widget.title+" down"} onClick={()=>setDraft(moveWidget(current,item.id,current[index+1].id))}><ArrowDown className="size-4"/></Button><Button type="button" size="sm" variant="outline" aria-label={"Resize "+widget.title} aria-pressed={item.wide} onClick={()=>modify(item.id,{wide:!item.wide})}>{item.wide?"Full width":"Half width"}</Button><Button type="button" size="sm" variant="outline" aria-label={(item.hidden?"Show ":"Hide ")+widget.title} aria-pressed={item.hidden} onClick={()=>modify(item.id,{hidden:!item.hidden})}>{item.hidden?"Show":"Hide"}</Button></div></div>}
 {!item.hidden&&widget.content}</div>;})}</div>
 {!editing&&current.every(item=>item.hidden)&&<p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">All optional widgets hidden. Customize dashboard to show them again.</p>}
 </section>;
}
