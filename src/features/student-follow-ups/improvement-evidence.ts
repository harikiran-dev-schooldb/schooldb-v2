import { prisma } from "@/lib/prisma";
import { summarizeImprovement } from "./improvement-metrics";
import { readImprovementEvidence, type Scope } from "./improvement-query";
import type { SqlQuery } from "../unified-operations/queries";

const query:SqlQuery=<T>(strings:TemplateStringsArray,...values:unknown[])=>prisma.$queryRaw<T>(strings,...values);
export async function getImprovementEvidence(scope:Scope) { return readImprovementEvidence(query,scope); }
export async function getImprovementSummary(scope:Scope) { return summarizeImprovement(await getImprovementEvidence(scope)); }
