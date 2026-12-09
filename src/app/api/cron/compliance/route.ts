import { queueComplianceDigests } from "@/features/compliance/automation-service";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const result = await queueComplianceDigests();
    return Response.json({ ok: result.failed === 0, ...result }, { status: result.failed ? 500 : 200 });
  } catch {
    return Response.json({ error: "Compliance digest processing failed." }, { status: 500 });
  }
}
