import {
  findBusinessDocumentById,
  findMarketingBusinessDashboardData,
} from "./repository";

export async function getMarketingBusinessDashboardData(q: string) {
  const now = new Date();
  const [
    schools,
    leads,
    subs,
    docs,
    leadCounts,
    activeCount,
    activeValue,
    unpaidValue,
    events,
    alerts,
  ] = await findMarketingBusinessDashboardData({ q, now });

  return {
    now,
    schools,
    leads,
    subs,
    docs,
    leadCounts,
    activeCount,
    activeValue,
    unpaidValue,
    events,
    alerts,
  };
}

export async function getBusinessDocumentById(id: string) {
  return findBusinessDocumentById(id);
}
