"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requirePlatformOwner } from "@/lib/business-owner";
import { leadStages, subscriptionStates, onboardingChecklist, selectedModules, provisionRoutes, parsePaise, calendarDate, canTransitionDocument } from "@/lib/business-policy";
import { isSchoolSlug } from "@/lib/tenant-context";

const base="/marketing/business";
function field(form:FormData,key:string,max=200) {
 const value=String(form.get(key)??"").trim();
 if(value.length>max)throw new Error("Value too long.");
 return value;
}
function required(form:FormData,key:string,max=200) {
 const value=field(form,key,max);
 if(!value)throw new Error("Missing required field.");
 return value;
}
async function mutate(form:FormData, operation:(actorId:string)=>Promise<void>) {
 const actorId=await requirePlatformOwner();
 let success=false;
 try { await operation(actorId); success=true; }
 catch { /* Do not expose database or private record details in URLs. */ }
 revalidatePath(base);
 redirect(base+"?result="+(success?"saved":"error")+"#"+(field(form,"section",30).match(/^(leads|subscriptions|documents|onboarding)$/)?.[0]??"overview"));
}
function docNumber(kind:string) {return (kind==="QUOTE"?"Q":"INV")+"-"+new Date().getUTCFullYear()+"-"+randomUUID().toUpperCase();}
function term(form:FormData) {
 const startsAt=calendarDate(required(form,"startsAt"));
 const endsAt=calendarDate(required(form,"endsAt"));
 if(endsAt<=startsAt)throw new Error("End must follow start.");
 return {startsAt,endsAt};
}

export async function updateLead(form:FormData) {
 await mutate(form,async actorId=>{
  const id=required(form,"id"),status=required(form,"status");
  if(!leadStages.some(s=>s===status))throw new Error("Invalid stage.");
  const follow=field(form,"followUpAt");
  await prisma.$transaction(async tx=>{
   await tx.businessLead.update({where:{id},data:{status,notes:field(form,"notes",4000),followUpAt:follow?calendarDate(follow):null}});
   await tx.businessEvent.create({data:{actorId,action:"LEAD_UPDATED",entityId:id}});
  });
 });
}
export async function saveSubscription(form:FormData) {
 await mutate(form,async actorId=>{
  const schoolId=required(form,"schoolId"), status=required(form,"status");
  if(!subscriptionStates.some(s=>s===status))throw new Error("Invalid subscription state.");
  const modules=selectedModules(form.getAll("modules"));
  if(!modules.length)throw new Error("Select modules.");
  const dates=term(form);
  const annualPaise=parsePaise(required(form,"annual"));
  await prisma.$transaction(async tx=>{
   const school=await tx.school.findUniqueOrThrow({where:{id:schoolId},select:{id:true,name:true}});
   const data={schoolName:school.name,modules,status,annualPaise,...dates};
   const sub=await tx.businessSubscription.upsert({where:{schoolId},create:{schoolId,...data},update:data});
   await tx.businessEvent.create({data:{actorId,action:"SUBSCRIPTION_SAVED",entityId:sub.id}});
  });
 });
}
export async function saveOnboarding(form:FormData) {
 await mutate(form,async actorId=>{
  const id=required(form,"id");
  const onboardingSteps=[...new Set(form.getAll("steps").map(String))];
  if(onboardingSteps.some(s=>!onboardingChecklist.some(v=>v===s)))throw new Error("Unknown checklist item.");
  await prisma.$transaction(async tx=>{
   await tx.businessSubscription.update({where:{id},data:{onboardingSteps}});
   await tx.businessEvent.create({data:{actorId,action:"ONBOARDING_UPDATED",entityId:id}});
  });
 });
}
export async function createTrial(form:FormData) {
 await mutate(form,async actorId=>{
  const name=required(form,"name",120), slug=required(form,"slug",70);
  if(!/^demo-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||!isSchoolSlug(slug))throw new Error("Trial slug must start with demo-.");
  const modules=selectedModules(form.getAll("modules"));
  if(!modules.length)throw new Error("Choose modules.");
  const dates=term(form);
  const allowedRoutes=provisionRoutes(modules);
  await prisma.$transaction(async tx=>{
   const school=await tx.school.create({data:{name:"DEMO · "+name,slug,routeAccessRestricted:true,moduleAccessRestricted:true,allowedRoutes,defaultLandingRoute:allowedRoutes.includes("admissions")?"admissions":allowedRoutes.includes("queries")?"queries":allowedRoutes.find(r=>!["settings","notification-inbox"].includes(r))}});
   await tx.membership.create({data:{schoolId:school.id,userId:actorId,role:"SUPER_ADMIN",isActive:true}});
   const sub=await tx.businessSubscription.create({data:{schoolId:school.id,schoolName:school.name,modules,status:"TRIAL",...dates}});
   await tx.businessEvent.create({data:{actorId,action:"ISOLATED_TRIAL_CREATED",entityId:sub.id}});
  });
 });
}
export async function createQuote(form:FormData) {
 await mutate(form,async actorId=>{
  const customer=required(form,"customer",160), contactEmail=required(form,"email",160);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))throw new Error("Invalid email.");
  const subtotalPaise=parsePaise(required(form,"subtotal")),taxPaise=parsePaise(required(form,"tax"));
  const dueAt=calendarDate(required(form,"dueAt"));
  const description=required(form,"description",2000),modules=selectedModules(form.getAll("modules"));
  await prisma.$transaction(async tx=>{
   const quote=await tx.businessDocument.create({data:{number:docNumber("QUOTE"),kind:"QUOTE",customer,contactEmail,description,modules,subtotalPaise,taxPaise,totalPaise:subtotalPaise+taxPaise,dueAt}});
   await tx.businessEvent.create({data:{actorId,action:"QUOTE_CREATED",entityId:quote.id}});
  });
 });
}
export async function updateDocument(form:FormData) {
 await mutate(form,async actorId=>{
  const id=required(form,"id"),status=required(form,"status");
  await prisma.$transaction(async tx=>{
   const doc=await tx.businessDocument.findUniqueOrThrow({where:{id}});
   if(!canTransitionDocument(doc.kind,doc.status,status))throw new Error("Invalid transition.");
   const updated=await tx.businessDocument.updateMany({where:{id,status:doc.status},data:{status}});
   if(updated.count!==1)throw new Error("Document changed.");
   await tx.businessEvent.create({data:{actorId,action:"DOCUMENT_"+status,entityId:id}});
  });
 });
}
export async function invoiceQuote(form:FormData) {
 await mutate(form,async actorId=>{
  const id=required(form,"id"),dueAt=calendarDate(required(form,"dueAt"));
  await prisma.$transaction(async tx=>{
   const quote=await tx.businessDocument.findUniqueOrThrow({where:{id}});
   if(quote.kind!=="QUOTE"||quote.status!=="ACCEPTED")throw new Error("Accept quotation first.");
   const invoice=await tx.businessDocument.create({data:{number:docNumber("INVOICE"),kind:"INVOICE",sourceQuoteId:quote.id,customer:quote.customer,contactEmail:quote.contactEmail,description:quote.description,modules:quote.modules,subtotalPaise:quote.subtotalPaise,taxPaise:quote.taxPaise,totalPaise:quote.totalPaise,dueAt}});
   await tx.businessEvent.create({data:{actorId,action:"INVOICE_CREATED",entityId:invoice.id}});
  });
 });
}

export async function acknowledgeRenewal(form:FormData) {
 await mutate(form,async actorId=>{
  const id=required(form,"id");
  await prisma.$transaction(async tx=>{
   const result=await tx.businessRenewalAlert.updateMany({where:{id,acknowledgedAt:null},data:{acknowledgedAt:new Date()}});
   if(result.count)await tx.businessEvent.create({data:{actorId,action:"RENEWAL_ALERT_ACKNOWLEDGED",entityId:id}});
  });
 });
}
