import { findGovernancePageRecords } from "./repository";

export async function getGovernancePageData(params: {
  schoolId: string;
  actorUserId: string;
  admin: boolean;
  status: string;
  page: number;
  pageSize: number;
  now: Date;
}) {
  const [
    policy,
    requests,
    total,
    pending,
    overdue,
    approved,
    rejected,
    checkers,
  ] = await findGovernancePageRecords({
    schoolId: params.schoolId,
    actorUserId: params.actorUserId,
    admin: params.admin,
    status: params.status,
    skip: (params.page - 1) * params.pageSize,
    take: params.pageSize,
    now: params.now,
  });

  return {
    policy,
    requests,
    total,
    pending,
    overdue,
    approved,
    rejected,
    checkers,
  };
}
