import { getGradingPolicy } from "./grading-policy";
import { findActiveGradingPolicyExams } from "./grading-policy.repository";

export async function getGradingPolicyPageData(schoolId: string) {
  const [policy, exams] = await Promise.all([
    getGradingPolicy(schoolId),
    findActiveGradingPolicyExams(schoolId),
  ]);
  return {
    policy,
    initialExams: exams.map((exam) => ({
      ...exam,
      annualWeight: Number(exam.annualWeight),
    })),
  };
}
