export type MigrationCounts = { total: number; missing: number; stale: number; unverified: number; failed: number; matched: number };
export type MigrationModule = MigrationCounts & { table:string; label:string };

export function migrationCoverage(rows:readonly MigrationModule[]) {
  const counts:MigrationCounts={total:0,missing:0,stale:0,unverified:0,failed:0,matched:0};
  for(const row of rows) for(const key of Object.keys(counts) as Array<keyof MigrationCounts>) counts[key]+=row[key];
  return {...counts,percent:counts.total ? Math.floor(counts.matched*100/counts.total):null};
}

export function migrationGate(input:{coverage:MigrationCounts;vaultActive:boolean;verifiedRecoveries:number;approvedDevices:number;rotationPending:boolean;emailFallbackReady:boolean}) {
  const blockers:string[]=[];
  if(!input.vaultActive)blockers.push("Activate the school vault.");
  if(input.verifiedRecoveries<2)blockers.push("Verify two recovery arrangements on the active key.");
  if(!input.approvedDevices)blockers.push("Authorize a Principal device with an active key envelope.");
  if(input.rotationPending)blockers.push("Finish or cancel pending key rotation.");
  if(input.coverage.missing||input.coverage.stale||input.coverage.unverified||input.coverage.failed)blockers.push("Complete current encrypted-copy reviews.");
  if(!input.emailFallbackReady)blockers.push("Verify compatible account login paths.");
  blockers.push("Live encrypted reads/writes, notification compatibility and backup recovery acceptance remain required.");
  return {blockers,cutoverReady:false as const};
}
