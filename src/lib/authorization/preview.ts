import { evaluateAuthorization, resolveEffectivePermissions } from "./engine.ts";
import type { AuthorizationActor } from "./types.ts";
import { VALID_RESOURCE_ACTIONS, type ActionResource } from "./actions.ts";
import type { TeacherAccessFeature } from "../teacher-access.ts";
const switches: Partial<Record<ActionResource, TeacherAccessFeature>> = { STUDENTS: "STUDENTS", FEES: "FEES", ATTENDANCE: "ATTENDANCE", EXAMS: "EXAMS", TIMETABLE: "TIMETABLE" };
export function previewAuthorization(actor: AuthorizationActor) {
  const effective = resolveEffectivePermissions(actor);
  return {
    effective,
    checks: (Object.keys(VALID_RESOURCE_ACTIONS) as ActionResource[]).flatMap(resource => VALID_RESOURCE_ACTIONS[resource].map(action => {
      const decision = evaluateAuthorization({ actor, action: { resource, action }, teacherFeature: actor.role === "TEACHER" ? switches[resource] : undefined });
      return { permission: `${resource}:${action}`, allowed: decision.allowed, reason: decision.allowed ? `Allowed by ${decision.source}` : decision.message };
    })),
    privacy: evaluateAuthorization({ actor, requirePrivacyManager: true }),
    explanation: "Saved policy eligibility. Resource assignments, linked children, recent authentication and Vault ownership are revalidated by the operation; this preview grants no access.",
  };
}
