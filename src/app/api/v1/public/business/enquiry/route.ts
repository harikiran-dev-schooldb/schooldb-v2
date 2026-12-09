import { z } from "zod";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ApiResponse } from "@/lib/response";
import { consumeRateLimit,requestIp } from "@/lib/rate-limit";

const schema=z.object({
 school:z.string().trim().min(2).max(120),contact:z.string().trim().min(2).max(100),
 email:z.string().trim().email().max(160).transform(v=>v.toLowerCase()),
 phone:z.string().trim().regex(/^\+?[0-9 ()-]{10,18}$/),
 size:z.enum(["","Under 300","300–800","801–1,500","More than 1,500"]),
 modules:z.array(z.enum(["Admissions","School Support","Complete School ERP"])).max(3),
 consent:z.literal(true),website:z.string().max(0)
}).strict();

export async function POST(request:Request) {
 try {
  if(!request.headers.get("content-type")?.includes("application/json"))return ApiResponse.error("JSON required.",415);
  const origin=request.headers.get("origin");
  if(origin && origin!==new URL(request.url).origin)return ApiResponse.error("Invalid origin.",403);
  const limit=await consumeRateLimit("business-enquiry",requestIp(request)||"unknown",5,3600000);
  if(!limit.allowed)return ApiResponse.error("Too many requests. Try again later.",429);
  const raw=await request.text();
  if(raw.length>8192)return ApiResponse.error("Request too large.",413);
  const parsed=schema.safeParse(JSON.parse(raw));
  if(!parsed.success)return ApiResponse.error("Please check school, contact, email, phone and consent.",400);
  const v=parsed.data;
  const fingerprint=createHash("sha256").update(v.school.toLowerCase()+"|"+v.email).digest("hex");
  await prisma.businessLead.upsert({where:{fingerprint},update:{},create:{fingerprint,schoolName:v.school,contactName:v.contact,email:v.email,phone:v.phone,studentRange:v.size,modules:[...new Set(v.modules)],consentAt:new Date()}});
  return ApiResponse.success(null,"Thank you. Your school enquiry has been received.",201);
 } catch { return ApiResponse.error("Unable to submit your enquiry. Please try again or contact SchoolDB.",503); }
}
