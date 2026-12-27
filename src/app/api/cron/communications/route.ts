import { processQueuedCommunications } from "@/features/communication/engine";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const result = await processQueuedCommunications(100);
  return Response.json({ ok: true, result });
}
