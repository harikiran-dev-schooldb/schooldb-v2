"use client";
import { useState } from "react";
import { Input } from "@/components/ui/input";
type Message={id:string;body:string;createdAt:string;author:string;internal:boolean;fromAdmin:boolean};
export function ConversationSearch({messages,showVisibility}:{messages:Message[];showVisibility:boolean}){
 const [query,setQuery]=useState("");
 const matching=messages.filter(m=>!query.trim()||[m.body,m.author].some(v=>v.toLowerCase().includes(query.trim().toLowerCase())));
 return <div className="mt-4 space-y-3"><Input aria-label="Search conversation" placeholder="Search messages" value={query} onChange={e=>setQuery(e.target.value.slice(0,100))}/>{!matching.length&&<p className="text-sm text-muted-foreground">{messages.length?"No matching messages.":"No replies yet."}</p>}{matching.map(m=><article key={m.id} className={"rounded-xl border p-3 "+(m.fromAdmin?"bg-primary/5":"bg-muted/40")}><div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"><strong>{m.author}</strong>{showVisibility&&<span>{m.internal?"INTERNAL ONLY":"SHOWN TO PARENT"}</span>}<span>{m.createdAt}</span></div><p className="mt-2 whitespace-pre-wrap break-words text-sm">{m.body}</p></article>)}</div>;
}
