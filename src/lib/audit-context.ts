import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import type { AuditActor } from "./audit.ts";
type Context = { correlationId: string; actor?: AuditActor; denialRecorded?: boolean };
const context = new AsyncLocalStorage<Context>();
export function auditCorrelationId() { return context.getStore()?.correlationId ?? randomUUID(); }
export function withAuditContext<T>(fn: () => T): T { return context.run({ correlationId: randomUUID() }, fn); }
export function setAuditActor(actor: AuditActor) { const current = context.getStore(); if (current) current.actor = actor; }
export function auditDeniedActor() { const current = context.getStore(); return current?.denialRecorded ? undefined : current?.actor; }
export function markAuditDenialRecorded() { const current = context.getStore(); if (current) current.denialRecorded = true; }
