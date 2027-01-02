import type { createPaymentGovernanceService } from "./payment-core.ts";
import type { FinanceActor } from "./access.ts";

type Governance = Pick<ReturnType<typeof createPaymentGovernanceService>, "claimRefund" | "releaseRefund">;
type RefundCommand = Awaited<ReturnType<Governance["claimRefund"]>>["refund"];

// Inject transport so isolated integration tests never load gateway credentials or send money.
export async function dispatchApprovedRefund<T>(
  governance: Governance, actor: FinanceActor, approvalRequestId: string,
  send: (refund: RefundCommand) => Promise<T>,
) {
  const command = await governance.claimRefund(actor, approvalRequestId);
  if (command.completed) return command.refund;
  let returned = false;
  try {
    const result = await send(command.refund);
    returned = true;
    return result;
  } finally {
    await governance.releaseRefund(actor.schoolId, command.refund.id, command.token, returned ? "RETURNED" : "UNCERTAIN");
  }
}
