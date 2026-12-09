import { prisma } from "@/lib/prisma";
import { renewalDays, renewalThreshold } from "@/lib/business-policy";

export const dynamic="force-dynamic";
export const runtime="nodejs";
export const maxDuration=60;
export async function GET(request:Request) {
 const secret=process.env.CRON_SECRET;
 if(!secret || request.headers.get("authorization")!==`Bearer ${secret}`)return Response.json({error:"Unauthorized"},{status:401});
 const now=new Date();
 try {
  const subs=await prisma.businessSubscription.findMany({where:{schoolId:{not:null},status:{in:["ACTIVE","TRIAL"]},endsAt:{lte:new Date(now.getTime()+31*86400000)}},select:{id:true,endsAt:true}});
  const reminders=subs.flatMap(s=>{const threshold=renewalThreshold(renewalDays(s.endsAt,now));return threshold===null?[]:[{subscriptionId:s.id,termEnd:s.endsAt,threshold}];});
  const result=await prisma.businessRenewalAlert.createMany({data:reminders,skipDuplicates:true});
  return Response.json({ok:true,created:result.count});
 } catch {return Response.json({error:"Renewal check failed."},{status:500});}
}
