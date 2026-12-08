export function finalApprovalError(requiresAdmin:boolean,requiresReview:boolean,actorRole:string|undefined,currentStatus:string):string|null {
  if (requiresAdmin && !["SUPER_ADMIN","SCHOOL_ADMIN"].includes(actorRole??"")) return "Final approval requires a school administrator.";
  if (requiresReview && currentStatus!=="UNDER_REVIEW") return "Move the application to Under review before final approval.";
  return null;
}
