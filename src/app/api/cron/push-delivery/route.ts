import { sendOverdueSupportEscalations } from "@/lib/support-escalations";
import { sendDueSupportFollowUps } from "@/lib/support-follow-ups";
import { queueStaffAdmissionReminders } from "@/features/admissions/staff-reminders.service";
import { queueGovernanceEscalations } from "@/features/governance/reminders";
import { queueAdmissionReminders } from "@/features/admissions/reminders.service";
import { processPendingPushDeliveries } from "@/features/notifications/push-queue";
import { evaluateDueAutomationRules, processAutomationActions } from "@/features/automation/service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let admissions: {schoolsWithReminders:number}|{error:string};
  try { admissions=await queueAdmissionReminders(); } catch(error) { console.error("Admission reminder generation failed",error); admissions={error:"Reminder generation failed."}; }
  let staffAdmissions: unknown;
  try { staffAdmissions=await queueStaffAdmissionReminders(); } catch { staffAdmissions={error:"Staff reminder generation failed."}; }
  let support: {remindersDispatched:number}|{error:string};
  try { support = await sendDueSupportFollowUps(); } catch (error) { console.error("Support reminders failed", error); support = { error: "Reminder dispatch failed." }; }
  let escalations: {escalationsDispatched?:number; error?:string};
  try { escalations = await sendOverdueSupportEscalations(); } catch(error) { console.error("Support escalations failed", error); escalations = {error:"Escalation dispatch failed."}; }
  let governance:unknown;
  try {governance=await queueGovernanceEscalations();} catch {governance={error:"Governance reminder generation failed."};}
  const result = await processPendingPushDeliveries();
  let automation: unknown;
  try {
    const [evaluated, delivered] = await Promise.all([evaluateDueAutomationRules(), processAutomationActions()]);
    automation = { evaluated, delivered };
  } catch (error) {
    console.error("Automation processing failed", error);
    automation = { error: "Automation processing failed." };
  }
  return Response.json({ ok: true, ...result, admissions, staffAdmissions, support, escalations, governance, automation });
}
