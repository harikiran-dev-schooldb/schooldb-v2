import { clerkClient } from "@clerk/nextjs/server";
import { createGoogleSwitchProof } from "./google-switch-proof";
import { encryptAndroidGoogleHandoff } from "./google-android-handoff";
import { recordAuthenticationEvent } from "@/features/privacy/privacy-policy";
import { prisma } from "@/lib/prisma";
import type { resolveUniversalGoogleAccounts } from "./universal-google-accounts";

type Workspace = Awaited<ReturnType<typeof resolveUniversalGoogleAccounts>>[number];

export async function issueUniversalGoogleTicket(account: Workspace, email: string, androidChallenge: string | undefined, secret: string) {
  const client = await clerkClient();
  await client.users.updateUserMetadata(account.clerkUserId, {
    publicMetadata: { schoolSlug: account.schoolSlug, role: account.role },
  });
  const ticket = await client.signInTokens.createSignInToken({ userId: account.clerkUserId, expiresInSeconds: 60 });
  const expires = Date.now() + 60_000;
  const switchProof = account.role === "STUDENT" ? createGoogleSwitchProof({ schoolSlug: account.schoolSlug, userId: account.id, email }, secret) : undefined;
  const code = androidChallenge ? encryptAndroidGoogleHandoff({
    schoolSlug: account.schoolSlug, userId: account.id, ticket: ticket.token, challenge: androidChallenge, expires, switchProof, universal: true,
  }, secret) : undefined;
  await recordAuthenticationEvent({ schoolId: account.schoolId, userId: account.id, method: "GOOGLE" });
  await prisma.auditLog.create({ data: {
    schoolId: account.schoolId, actorUserId: account.id, actorName: account.name,
    actorRole: account.role as import("@/generated/prisma/client").Role, module: "SYSTEM", action: "UPDATE",
    entityType: "GOOGLE_SIGN_IN", entityId: account.id, summary: "Verified universal Google login; school workspace selected.",
  } }).catch(() => console.error("Universal Google audit write failed"));
  return { schoolSlug: account.schoolSlug, role: account.role, ticket: ticket.token, expires, switchProof, code };
}
