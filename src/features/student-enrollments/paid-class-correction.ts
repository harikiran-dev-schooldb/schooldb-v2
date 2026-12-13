import { createHash } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";

type Client = Pick<Prisma.TransactionClient, "studentFee" | "feePlan" | "feePayment">;
type Scope = { schoolId: string; enrollmentId: string; academicYearId: string; targetClassId: string; isRte: boolean };
type Source = { id: string; planId: string; active: boolean; categoryId: string; term: string; payablePaise: number; paidPaise: number };
type Target = { key: string; id?: string; templateId?: string; planId: string; categoryId: string; term: string; payablePaise: number; paidPaise: number };
type Allocation = { id: string; paymentId: string; installmentId: string; amountPaise: number; providerLinked: boolean };
type Move = { allocationId: string; paymentId: string; sourceId: string; targetKey: string; amountPaise: number };
const paise = (amount: { toString(): string }) => Math.round(Number(amount.toString()) * 100);
const matchKey = (row: { categoryId: string; term: string }) => JSON.stringify([row.categoryId, row.term]);
const stable = <T extends { id: string }>(rows: T[]) => [...rows].sort((a,b) => a.id.localeCompare(b.id));

export function buildPaidCorrectionPlan(sources: Source[], targets: Target[], allocations: Allocation[]) {
  const errors: string[] = [];
  const moves: Move[] = [];
  const sourceById = new Map(sources.map(row => [row.id,row]));
  const targetsByKey = new Map<string, Target[]>();
  const retained = new Set(targets.flatMap(row => row.id ? [row.id] : []));
  const allocated = new Map<string, number>();
  const incoming = new Map<string, number>();
  const used = new Set(allocations.map(row => JSON.stringify([row.paymentId,row.installmentId])));
  for (const target of targets) {
    const key = matchKey(target);
    targetsByKey.set(key,[...(targetsByKey.get(key) ?? []),target]);
  }
  for (const allocation of allocations) {
    if (!sourceById.has(allocation.installmentId) || allocation.amountPaise <= 0 || !Number.isSafeInteger(allocation.amountPaise)) errors.push("Receipt allocation does not match this enrollment.");
    allocated.set(allocation.installmentId,(allocated.get(allocation.installmentId) ?? 0)+allocation.amountPaise);
  }
  for (const source of sources) {
    if (source.paidPaise < 0 || source.paidPaise > source.payablePaise || source.paidPaise !== (allocated.get(source.id) ?? 0)) errors.push("Existing receipt and installment balances do not reconcile.");
    if (!source.paidPaise) continue;
    if (!source.active) { errors.push("An inactive fee assignment already contains paid amounts. Review the old ledger."); continue; }
    if (retained.has(source.id)) continue;
    const candidates = targetsByKey.get(matchKey(source)) ?? [];
    if (candidates.length !== 1) { errors.push("No unique target installment with the same fee category and term: " + source.term); continue; }
    const target = candidates[0];
    for (const allocation of allocations.filter(row => row.installmentId === source.id)) {
      if (allocation.providerLinked) { errors.push("Provider-linked or online receipts require a separate settlement workflow."); continue; }
      const key = JSON.stringify([allocation.paymentId,target.id ?? target.key]);
      if (used.has(key)) { errors.push("This transfer would combine two allocations on the same receipt. Manual reconciliation is required."); continue; }
      used.add(key);
      incoming.set(target.key,(incoming.get(target.key) ?? 0)+allocation.amountPaise);
      moves.push({ allocationId: allocation.id, paymentId: allocation.paymentId, sourceId: source.id, targetKey: target.key, amountPaise: allocation.amountPaise });
    }
  }
  for (const target of targets) {
    if (target.paidPaise + (incoming.get(target.key) ?? 0) > target.payablePaise) errors.push("The new fee is lower than the paid amount for " + target.term + ". Excess credit or refund requires separate approval.");
  }
  return { moves, errors: [...new Set(errors)], transferPaise: moves.reduce((sum,row)=>sum+row.amountPaise,0), targets };
}

export async function inspectPaidClassCorrection(client: Client, scope: Scope) {
  const plans = await client.feePlan.findMany({ where: { schoolId: scope.schoolId, academicYearId: scope.academicYearId, active: true, OR: [{ appliesToAllClasses: true },{ classes: { some: { classId: scope.targetClassId } } }] }, select: { id: true, items: { select: { feeCategoryId: true, installments: { select: { id: true, name: true, amount: true } } } } }, orderBy: { id: "asc" } });
  const fees = await client.studentFee.findMany({ where: { schoolId: scope.schoolId, studentEnrollmentId: scope.enrollmentId }, select: { id: true, feePlanId: true, active: true, items: { select: { feeCategoryId: true, installments: { select: { id: true, name: true, feeInstallmentId: true, payableAmount: true, paidAmount: true } } } } }, take: 1001, orderBy: { id: "asc" } });
  const payments = await client.feePayment.findMany({ where: { schoolId: scope.schoolId, studentEnrollmentId: scope.enrollmentId, status: "SUCCESS" }, select: { id: true, amount: true, paymentMode: true, cashfreeOrder: { select: { id: true } }, directUpiSubmission: { select: { id: true } }, allocations: { select: { id: true, amount: true, studentFeeInstallmentId: true } } }, take: 1001, orderBy: { id: "asc" } });
  const sources: Source[] = fees.flatMap(fee => fee.items.flatMap(item => item.installments.map(i => ({ id: i.id, planId: fee.feePlanId, active: fee.active, categoryId: item.feeCategoryId, term: i.name, payablePaise: paise(i.payableAmount), paidPaise: paise(i.paidAmount) }))));
  const allocations: Allocation[] = payments.flatMap(payment => payment.allocations.map(row => ({ id: row.id, paymentId: payment.id, installmentId: row.studentFeeInstallmentId, amountPaise: paise(row.amount), providerLinked: payment.paymentMode === "ONLINE" || !!payment.cashfreeOrder || !!payment.directUpiSubmission })));
  const existing = new Map(fees.map(fee => [fee.feePlanId,fee]));
  const targets: Target[] = plans.flatMap(plan => {
    const fee = existing.get(plan.id);
    return fee ? fee.items.flatMap(item => item.installments.map(i => ({ key: "existing:"+i.id, id: i.id, planId: plan.id, categoryId: item.feeCategoryId, term: i.name, payablePaise: paise(i.payableAmount), paidPaise: paise(i.paidAmount) }))) : plan.items.flatMap(item => item.installments.map(i => ({ key: "template:"+i.id, templateId: i.id, planId: plan.id, categoryId: item.feeCategoryId, term: i.name, payablePaise: scope.isRte ? 0 : paise(i.amount), paidPaise: 0 })));
  });
  const plan = buildPaidCorrectionPlan(sources,targets,allocations);
  if (fees.length > 1000 || payments.length > 1000 || sources.length > 5000 || allocations.length > 5000 || targets.length > 5000) plan.errors.push("This ledger exceeds the safe correction limit.");
  if (payments.some(payment => paise(payment.amount) !== payment.allocations.reduce((sum,row)=>sum+paise(row.amount),0))) plan.errors.push("Receipt totals do not match their allocations.");
  const fingerprint = createHash("sha256").update(JSON.stringify({ scope, sources: stable(sources), targets: [...targets].sort((a,b)=>a.key.localeCompare(b.key)), allocations: stable(allocations) })).digest("hex");
  return { ...plan, fingerprint, receiptCount: payments.length, totalPaidPaise: allocations.reduce((sum,row)=>sum+row.amountPaise,0) };
}

export async function applyPaidClassCorrection(tx: Prisma.TransactionClient, scope: Scope, plan: Awaited<ReturnType<typeof inspectPaidClassCorrection>>) {
  const targetRows = await tx.studentFeeInstallment.findMany({ where: { studentFeeItem: { studentFee: { schoolId: scope.schoolId, studentEnrollmentId: scope.enrollmentId, active: true } } }, select: { id: true, feeInstallmentId: true, paidAmount: true, payableAmount: true } });
  const byId = new Map(targetRows.map(row=>[row.id,row]));
  const resolved = new Map<string,string>();
  for (const target of plan.targets) {
    if (!plan.moves.some(move=>move.targetKey===target.key)) continue;
    const matches = target.id ? targetRows.filter(row=>row.id===target.id) : targetRows.filter(row=>row.feeInstallmentId===target.templateId);
    if (matches.length !== 1) throw new Error("Target fee assignment changed; retry the preview.");
    const row = matches[0];
    if (paise(row.paidAmount)!==target.paidPaise || paise(row.payableAmount)!==target.payablePaise) throw new Error("Target fee amount changed; retry the preview.");
    resolved.set(target.key,row.id);
  }
  const affected = new Set<string>();
  const outgoing = new Map<string,number>();
  const incoming = new Map<string,number>();
  const history: { allocationId: string; paymentId: string; fromInstallmentId: string; toInstallmentId: string; amountPaise: number }[] = [];
  for (const move of plan.moves) {
    const targetId = resolved.get(move.targetKey);
    if (!targetId || !byId.has(targetId)) throw new Error("Missing correction target.");
    const changed = await tx.feePaymentAllocation.updateMany({ where: { id: move.allocationId, paymentId: move.paymentId, studentFeeInstallmentId: move.sourceId, amount: move.amountPaise/100, payment: { schoolId: scope.schoolId, studentEnrollmentId: scope.enrollmentId, status: "SUCCESS" } }, data: { studentFeeInstallmentId: targetId } });
    if (changed.count !== 1) throw new Error("Receipt allocation changed; retry the preview.");
    affected.add(move.sourceId); affected.add(targetId);
    outgoing.set(move.sourceId,(outgoing.get(move.sourceId)??0)+move.amountPaise);
    incoming.set(targetId,(incoming.get(targetId)??0)+move.amountPaise);
    history.push({ allocationId: move.allocationId,paymentId: move.paymentId,fromInstallmentId: move.sourceId,toInstallmentId:targetId,amountPaise:move.amountPaise });
  }
  for (const id of affected) {
    const row = await tx.studentFeeInstallment.findFirst({ where: { id, studentFeeItem: { studentFee: { schoolId: scope.schoolId, studentEnrollmentId: scope.enrollmentId } } }, select: { paidAmount: true, payableAmount: true } });
    if (!row) throw new Error("Missing correction installment.");
    const paid = paise(row.paidAmount) - (outgoing.get(id)??0) + (incoming.get(id)??0);
    const payable = paise(row.payableAmount);
    if (paid < 0 || paid > payable) throw new Error("Corrected paid balance is invalid.");
    await tx.studentFeeInstallment.update({ where: { id }, data: { paidAmount: paid/100, status: payable===0?"WAIVED":paid===0?"PENDING":paid===payable?"PAID":"PARTIAL" } });
  }
  return history;
}
