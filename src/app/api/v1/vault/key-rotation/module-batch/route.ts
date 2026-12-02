import { moduleRotationBatch, stageModuleRotation } from "@/features/privacy/module-contact-rotation.service";
import { requireMembership } from "@/lib/auth";
import { ApiResponse } from "@/lib/response";
import { ApiError } from "@/lib/errors";
import { ZodError } from "zod";

async function handle(fn:()=>Promise<unknown>) {
  let response:Response;
  try { response=ApiResponse.success(await fn()); }
  catch(error) { response=error instanceof ApiError ? ApiResponse.error(error.message,error.status) : error instanceof ZodError ? ApiResponse.error("Invalid module rotation batch.",400) : ApiResponse.error("Module rotation could not be completed. Reload and retry.",500); }
  response.headers.set("Cache-Control","private, no-store");
  return response;
}
export async function GET(request:Request) {
  return handle(async()=>moduleRotationBatch(await requireMembership(),request.headers.get("x-vault-device-id")));
}
export async function POST(request:Request) {
  return handle(async()=>stageModuleRotation(await requireMembership(),request.headers.get("x-vault-device-id"),await request.json()));
}
