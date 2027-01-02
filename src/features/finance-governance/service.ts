import { createExportGovernanceService } from "./export-core";
import { createExpensePayrollService } from "./expense-payroll-core";
import { prisma } from "@/lib/prisma";
import { createFinanceGovernanceService } from "./core";
import { createPaymentGovernanceService } from "./payment-core";
export const financeGovernance = { ...createFinanceGovernanceService(prisma), ...createPaymentGovernanceService(prisma), ...createExpensePayrollService(prisma), ...createExportGovernanceService(prisma) };
