import { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/errors";
import { writeAuditLog, type AuditActor } from "@/lib/audit";
import { runSerializableTransaction } from "@/lib/prisma-transaction";
import { emailHash, normalizeLoginEmail } from "@/features/auth/otp-identifiers";
import { staffEmailDisplay, registeredEmailInput } from "./staff-email-policy";

export const STAFF_EMAIL_ROLES = ["SUPER_ADMIN","SCHOOL_ADMIN","TEACHER","ACCOUNTANT","RECEPTIONIST"] as const;
export const staffEmailSelect = {loginEmail:true, loginEmailManaged:true, loginEmailVerifiedAt:true, user:{select:{email:true}}} as const;
export function emailVerificationHash(schoolId:string, userId:string, email:string) {
  return emailHash(schoolId, "staff-verify:" + userId + ":" + email);
}
export async function assertStaffEmailAvailable(schoolId:string, value:string | undefined, excludeMembershipId?:string, db:Pick<Prisma.TransactionClient,"membership">=prisma) {
  if(value===undefined || value==="") return;
  const email=normalizeLoginEmail(registeredEmailInput.parse(value)!);
  if(!email) throw new ApiError(400,"Enter a valid email address.");
  const duplicate=await db.membership.findFirst({where:{schoolId, ...(excludeMembershipId?{id:{not:excludeMembershipId}}:{}), role:{in:[...STAFF_EMAIL_ROLES]}, OR:[{loginEmail:email},{loginEmailManaged:false,user:{email:{equals:email,mode:"insensitive"}}}]},select:{id:true}});
  if(duplicate) throw new ApiError(409,"Another staff account already uses this email in this school.");
}
export async function setStaffLoginEmail(actor:AuditActor, membershipId:string, value:string|undefined) {
  if(value===undefined) return;
  const parsed=registeredEmailInput.parse(value)!;
  const email=parsed ? normalizeLoginEmail(parsed) : null;
  if(!["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actor.role)) throw new ApiError(403,"Administrator required.");
  try {
    await runSerializableTransaction(async tx=>{
      const target=await tx.membership.findFirst({where:{id:membershipId,schoolId:actor.schoolId,role:{in:[...STAFF_EMAIL_ROLES]}},include:{user:{select:{email:true,clerkUserId:true}}}});
      if(!target) throw new ApiError(404,"Staff account not found.");
      if(target.userId===actor.userId || (target.role==="SUPER_ADMIN" && actor.role!=="SUPER_ADMIN") || (target.role==="SCHOOL_ADMIN" && actor.role!=="SUPER_ADMIN")) throw new ApiError(403,"This login address is protected.");
      const previous=staffEmailDisplay(target);
      if(previous.email===(email??"")) return;
      await assertStaffEmailAvailable(actor.schoolId,parsed,target.id,tx);
      await tx.membership.update({where:{id:target.id},data:{loginEmail:email,loginEmailManaged:true,loginEmailVerifiedAt:null}});
      if (target.role === "TEACHER") {
        await tx.teacher.updateMany({
          where: { schoolId: actor.schoolId, clerkId: target.user.clerkUserId },
          data: { email },
        });
      }
      const hashes=[previous.email,email].filter((item):item is string=>Boolean(item)).flatMap(item=>[emailHash(actor.schoolId,item),emailVerificationHash(actor.schoolId,target.userId,item)]);
      if(hashes.length) await tx.otpChallenge.deleteMany({where:{schoolId:actor.schoolId,phoneHash:{in:hashes}}});
      await writeAuditLog(tx,{actor,module:"STAFF",action:"UPDATE",entityType:"STAFF_LOGIN_EMAIL",entityId:target.id,summary:email?"Registered staff login email; ready for email OTP sign-in.":"Removed registered staff login email.",metadata:{before:previous.emailStatus,after:email?"PENDING":"NOT_REGISTERED"}});
    });
  }catch(error){if(error instanceof Prisma.PrismaClientKnownRequestError && error.code==="P2002")throw new ApiError(409,"Another staff account already uses this email in this school.");throw error;}
}
