export const SCHOOLDB_PRODUCTION_DOMAIN = "schooldb.co.in";

export function isSchoolDbProductionHost(hostname: string) {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  return normalized === SCHOOLDB_PRODUCTION_DOMAIN
    || normalized.endsWith(`.${SCHOOLDB_PRODUCTION_DOMAIN}`);
}

/** Only the separate, explicitly opted-in Vercel staging project can bypass the production redirect. */
export function isSchoolDbStagingHost(
  hostname: string,
  stagingEnabled: string | undefined,
  deploymentHosts: Array<string | undefined>,
) {
  if (stagingEnabled !== "true") return false;
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!/^schooldb-6-staging(?:-[a-z0-9-]+)?\.vercel\.app$/.test(normalized)) return false;
  return deploymentHosts.some((host) => host?.trim().toLowerCase().replace(/\.$/, "") === normalized);
}
