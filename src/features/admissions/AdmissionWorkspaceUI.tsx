"use client";
import type { ReactNode } from "react";
import { ClipboardList, ChevronRight, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export { WorkspaceFilterSelect as AdmissionSelect } from "@/components/common/WorkspaceFilterSelect";

export function AdmissionPanel({title,description,icon:Icon=ClipboardList,children,action}:{title:string;description?:string;icon?:LucideIcon;children:ReactNode;action?:ReactNode}) {
 return <section className="premium-card group min-w-0 overflow-hidden rounded-xl">
  <header className="relative flex flex-wrap items-center justify-between gap-3 border-b border-border/60 bg-gradient-to-r from-primary/[0.06] via-muted/20 to-transparent px-3 py-3 sm:px-4">
   <div className="flex min-w-0 items-center gap-3"><div className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary shadow-sm ring-1 ring-primary/10 transition group-hover:bg-primary/15"><Icon className="size-5"/></div><div className="min-w-0"><h2 className="font-bold tracking-tight sm:text-lg">{title}</h2>{description&&<p className="mt-0.5 text-xs leading-5 text-muted-foreground">{description}</p>}</div></div>{action}
  </header><div className="min-w-0 space-y-3 p-3 sm:p-4">{children}</div>
 </section>;
}

export function AdmissionDetails({title,description,children,label="View details"}:{title:string;description:string;children:ReactNode;label?:string}) {
 return <Dialog><DialogTrigger asChild><Button variant="outline" size="sm" className="rounded-xl">{label}<ChevronRight className="size-4"/></Button></DialogTrigger><DialogContent className="max-h-[90dvh] max-w-3xl gap-0 overflow-y-auto rounded-xl border-border/70 bg-card p-0"><DialogHeader className="border-b border-border/60 bg-muted/30 px-4 py-4 sm:px-5"><p className="section-label">Admissions</p><DialogTitle className="text-xl">{title}</DialogTitle><DialogDescription>{description}</DialogDescription></DialogHeader><div className="space-y-3 p-3 sm:p-4">{children}</div></DialogContent></Dialog>;
}
