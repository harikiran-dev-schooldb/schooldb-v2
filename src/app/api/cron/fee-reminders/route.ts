import {
  previewManualFeeReminders,
  sendManualFeeReminders,
} from "@/features/fees/services/fee-reminder.service";
import { prisma } from "@/lib/prisma";

export const maxDuration = 300;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const schools = await prisma.school.findMany({
    where: { automationPaused: false },
    select: { id: true, slug: true },
    take: 50,
  });

  let schoolsProcessed = 0;
  let remindersSent = 0;

  for (const school of schools) {
    const preview = await previewManualFeeReminders(school.id, {});
    if (preview.recipientCount === 0) continue;
    const result = await sendManualFeeReminders({
      schoolId: school.id,
      createdBy: "system-cron",
      filters: {},
    }).catch(() => null);
    if (result) {
      schoolsProcessed++;
      remindersSent += result.sentCount;
    }
  }

  return Response.json({ ok: true, schoolsProcessed, remindersSent });
}
