"use server";
import { withAuditContext } from "@/lib/audit-context";
import { recordKnownAuthorizationDenial } from "@/lib/audit";
import { ZodError } from "zod";
import { ApiError } from "@/lib/errors";
import { revalidatePath } from "next/cache";
import { requireRoleStrict } from "@/lib/auth";
import { financeGovernance } from "@/features/finance-governance/service";
import { voidExpenseSchema } from "./schema";

export type ExpenseActionState = { error: string; success: boolean; message?: string };
function actionFailure(error: unknown): ExpenseActionState {
  if (error instanceof ZodError) return { error: error.issues[0]?.message ?? "Check the expense details.", success: false };
  if (error instanceof ApiError && [400, 409].includes(error.status)) return { error: error.message, success: false };
  throw error;
}
export async function createExpense(schoolSlug: string, _previous: ExpenseActionState, formData: FormData): Promise<ExpenseActionState> {
  return withAuditContext(async () => {
  const actor = await requireRoleStrict(["SCHOOL_ADMIN", "ACCOUNTANT"], schoolSlug);
  try {
  const result = await financeGovernance.submitExpense(actor, Object.fromEntries(formData), String(formData.get("requestId") ?? ""));
  revalidatePath(`/${schoolSlug}/expenses`);
  return { error: "", success: true, message: result.approvalRequired ? "Expense submitted for independent approval." : "Expense recorded or already approved." };
  } catch (error) { await recordKnownAuthorizationDenial(error); return actionFailure(error); }
  });
}
export async function voidExpense(schoolSlug: string, expenseId: string, _previous: ExpenseActionState, formData: FormData): Promise<ExpenseActionState> {
  return withAuditContext(async () => {
  const actor = await requireRoleStrict(["SCHOOL_ADMIN", "ACCOUNTANT"], schoolSlug);
  try {
  const { reason } = voidExpenseSchema.parse(Object.fromEntries(formData));
  await financeGovernance.submitExpenseVoid(actor, expenseId, reason);
  revalidatePath(`/${schoolSlug}/expenses`);
  return { error: "", success: true, message: "Expense reversal submitted for independent approval." };
  } catch (error) { await recordKnownAuthorizationDenial(error); return actionFailure(error); }
  });
}
