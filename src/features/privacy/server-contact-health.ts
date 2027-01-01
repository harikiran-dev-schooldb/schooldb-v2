import { prisma } from "@/lib/prisma";
import { contactKeyring } from "./server-contact-crypto";
import { serverContactEnabled, serverContactStrict } from "./server-contact-contract";
import { contactLookupCommitment } from "./server-contact-migration";

export type ServerContactHealth = { defaultMode: "SERVER_MANAGED"; configured: boolean; phase: string; active: boolean; writesPaused: boolean };
export async function serverContactHealth(): Promise<ServerContactHealth> {
  let configured = false;
  try { contactKeyring(); configured = true; } catch { /* Never return key material or configuration errors. */ }
  const state = await prisma.serverContactEncryptionState.findUnique({ where: { id: "contacts" }, select: { phase: true, verifiedAt: true, activeKeyId: true, lookupKeyCommitment: true } }).catch(() => null);
  if (configured && state) configured = state.activeKeyId === contactKeyring().active && state.lookupKeyCommitment === contactLookupCommitment();
  return { defaultMode: "SERVER_MANAGED", configured, phase: state?.phase ?? "NOT_PREPARED",
    active: configured && serverContactEnabled() && serverContactStrict() && state?.phase === "ENFORCED" && !!state.verifiedAt,
    writesPaused: state?.phase === "MIGRATING" };
}
