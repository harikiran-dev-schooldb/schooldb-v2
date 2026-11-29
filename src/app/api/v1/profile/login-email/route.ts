import { z } from "zod";
import { requireMembership } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { apiHandler } from "@/lib/api";
import { ApiResponse } from "@/lib/response";
import { consumeRateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { generateOtp, otpHash, otpMatches, OTP_EXPIRY_MS, OTP_MAX_ATTEMPTS } from "@/features/auth/otp";
import { emailVerificationHash, STAFF_EMAIL_ROLES } from "@/features/auth/staff-email.service";
import { writeAuditLog } from "@/lib/audit";
import { staffEmailDisplay } from "@/features/auth/staff-email-policy";

export async function GET() {
  return apiHandler(async () => {
    const actor = await requireMembership();
    if (!STAFF_EMAIL_ROLES.some(role => role === actor.role)) {
      return ApiResponse.success({ supported: false });
    }
    return ApiResponse.success({ supported: true, ...staffEmailDisplay(actor) });
  });
}

export async function POST(request:Request) {
  return apiHandler(async()=>{
    const actor=await requireMembership();
    if(!STAFF_EMAIL_ROLES.some(role=>role===actor.role)) throw new ApiError(403,"Staff access required.");
    const input=z.discriminatedUnion("action",[z.object({action:z.literal("SEND"),expectedEmail:z.string().max(254).optional()}),z.object({action:z.literal("VERIFY"),code:z.string().regex(/^\d{6}$/),expectedEmail:z.string().max(254).optional()})]).parse(await request.json());
    const current=await prisma.membership.findFirst({where:{id:actor.id,schoolId:actor.schoolId,userId:actor.userId,isActive:true,loginEmailManaged:true,loginEmailVerifiedAt:null},select:{loginEmail:true}});
    if(!current?.loginEmail) throw new ApiError(409,"No pending registered email. Ask your school administrator.");
    const email=current.loginEmail;
    if (input.expectedEmail !== undefined && input.expectedEmail !== email) {
      throw new ApiError(409, "Email changed. Refresh your settings.");
    }
    const key=emailVerificationHash(actor.schoolId,actor.userId,email);
    const hashIdentifier="staff-verify:"+actor.userId+":"+email;
    const limit=await consumeRateLimit("staff-email-"+input.action+":"+actor.schoolId,actor.userId,input.action==="SEND"?3:10,10*60_000);
    if(!limit.allowed) throw new ApiError(429,"Too many attempts. Please try again later.");
    if(input.action==="SEND"){
      const apiKey=process.env.RESEND_API_KEY,from=process.env.AUTH_EMAIL_FROM;
      if(!apiKey||!from) throw new ApiError(503,"Email delivery is not configured.");
      const code=generateOtp(),codeHash=otpHash(actor.schoolId,hashIdentifier,code);
      await runSerializableTransaction(async tx=>{
        const active=await tx.membership.findFirst({where:{id:actor.id,schoolId:actor.schoolId,userId:actor.userId,isActive:true,loginEmail:email,loginEmailManaged:true,loginEmailVerifiedAt:null}});
        if(!active) throw new ApiError(409,"Email changed. Refresh your settings.");
        const existing=await tx.otpChallenge.findUnique({where:{schoolId_phoneHash:{schoolId:actor.schoolId,phoneHash:key}},select:{lastSentAt:true}});
        if(existing&&Date.now()-existing.lastSentAt.getTime()<30000) throw new ApiError(429,"Wait 30 seconds before resending.");
        await tx.otpChallenge.upsert({where:{schoolId_phoneHash:{schoolId:actor.schoolId,phoneHash:key}},create:{schoolId:actor.schoolId,userId:actor.userId,phoneHash:key,codeHash,expiresAt:new Date(Date.now()+OTP_EXPIRY_MS)},update:{codeHash,expiresAt:new Date(Date.now()+OTP_EXPIRY_MS),lastSentAt:new Date(),attempts:0,verifiedAt:null,consumedAt:null}});
      });
      try{
        const response=await fetch("https://api.resend.com/emails",{method:"POST",signal:AbortSignal.timeout(20000),headers:{Authorization:"Bearer "+apiKey,"Content-Type":"application/json"},body:JSON.stringify({from,to:[email],subject:"Verify your SchoolDB registered email",text:"Your email verification code is "+code+". It expires in 5 minutes. Do not share this code."})});
        if(!response.ok) throw new Error("Email delivery rejected");
      }catch{
        await prisma.otpChallenge.deleteMany({where:{schoolId:actor.schoolId,phoneHash:key,codeHash}});
        throw new ApiError(502,"Email could not be sent. Try again.");
      }
      return ApiResponse.success({email,emailStatus:"PENDING"},"Verification code sent to your registered email.");
    }
    const verified=await runSerializableTransaction(async tx=>{
      const challenge=await tx.otpChallenge.findUnique({where:{schoolId_phoneHash:{schoolId:actor.schoolId,phoneHash:key}}});
      if(!challenge||challenge.userId!==actor.userId||challenge.expiresAt<=new Date()||challenge.attempts>=OTP_MAX_ATTEMPTS||challenge.consumedAt||challenge.verifiedAt) return false;
      if(!otpMatches(challenge.codeHash,otpHash(actor.schoolId,hashIdentifier,input.code))){
        await tx.otpChallenge.update({where:{id:challenge.id},data:{attempts:{increment:1}}});return false;
      }
      const changed=await tx.membership.updateMany({where:{id:actor.id,schoolId:actor.schoolId,userId:actor.userId,isActive:true,loginEmail:email,loginEmailManaged:true,loginEmailVerifiedAt:null},data:{loginEmailVerifiedAt:new Date()}});
      if(changed.count!==1)return false;
      await tx.otpChallenge.delete({where:{id:challenge.id}});
      await writeAuditLog(tx,{actor,module:"STAFF",action:"ENABLE",entityType:"STAFF_LOGIN_EMAIL",entityId:actor.id,summary:"Staff member verified registered email login.",metadata:{before:"PENDING",after:"VERIFIED"}});
      return true;
    });
    if(!verified)throw new ApiError(400,"Invalid or expired verification code.");
    return ApiResponse.success({email,emailStatus:"VERIFIED"},"Email OTP login is now enabled.");
  });
}
