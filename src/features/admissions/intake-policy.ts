export const reviewStages = ["NOT_REQUIRED", "PENDING", "SCHEDULED", "PASSED", "FAILED"] as const;
export type ReviewStage = typeof reviewStages[number];
export const approvalStages = ["NOT_REQUIRED", "PASSED"] as const;
export function stagesReady(entrance: ReviewStage, interview: ReviewStage) {
  return (entrance === "NOT_REQUIRED" || entrance === "PASSED") && (interview === "NOT_REQUIRED" || interview === "PASSED");
}
export const followUpOutcomes = ["INTERESTED", "CALL_BACK", "NO_RESPONSE", "NOT_INTERESTED", "OTHER"] as const;

export const enquiryCloseReasons = [
  "NOT_INTERESTED", "JOINED_ANOTHER_SCHOOL", "NO_RESPONSE", "NOT_ELIGIBLE",
  "FEES_OR_AFFORDABILITY", "DISTANCE_OR_TRANSPORT", "SEATS_UNAVAILABLE", "DUPLICATE", "OTHER",
] as const;
export const enquiryCloseReasonLabels: Record<typeof enquiryCloseReasons[number], string> = {
  NOT_INTERESTED: "Parent not interested",
  JOINED_ANOTHER_SCHOOL: "Joined another school",
  NO_RESPONSE: "No response after follow-ups",
  NOT_ELIGIBLE: "Not eligible",
  FEES_OR_AFFORDABILITY: "Fees or affordability",
  DISTANCE_OR_TRANSPORT: "Distance or transport",
  SEATS_UNAVAILABLE: "Seats unavailable",
  DUPLICATE: "Duplicate enquiry",
  OTHER: "Other",
};
export function enquiryCloseReasonLabel(reason: string | null | undefined) {
  return enquiryCloseReasons.find(value => value === reason)
    ? enquiryCloseReasonLabels[reason as typeof enquiryCloseReasons[number]]
    : "Not recorded";
}
export const enquiryClosedTaskOutcome = "CANCELLED_ENQUIRY_CLOSED";
