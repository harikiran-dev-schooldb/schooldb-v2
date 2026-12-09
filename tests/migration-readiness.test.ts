import assert from "node:assert/strict";
import test from "node:test";
import { migrationCoverage, migrationGate } from "../src/features/privacy/migration-readiness-core.ts";

test("counts are combined across modules, with no misleading zero-row percentage",()=>{
  assert.equal(migrationCoverage([]).percent,null);
  const counts=migrationCoverage([
    {table:"Student",label:"Students",total:6,matched:2,missing:1,stale:1,unverified:1,failed:1},
    {table:"Teacher",label:"Staff",total:4,matched:3,missing:0,stale:1,unverified:0,failed:0},
  ]);
  assert.deepEqual(counts,{total:10,matched:5,missing:1,stale:2,unverified:1,failed:1,percent:50});
});
test("even complete matching reviews cannot authorize cutover",()=>{
  const coverage={total:4,matched:4,missing:0,stale:0,unverified:0,failed:0};
  const gate=migrationGate({coverage,vaultActive:true,verifiedRecoveries:2,approvedDevices:1,rotationPending:false,emailFallbackReady:true});
  assert.equal(gate.cutoverReady,false);
  assert.equal(gate.blockers.length,1);
  const blocked=migrationGate({coverage:{...coverage,matched:3,stale:1},vaultActive:false,verifiedRecoveries:0,approvedDevices:0,rotationPending:true,emailFallbackReady:false});
  assert.equal(blocked.cutoverReady,false);
  assert.equal(blocked.blockers.length,7);
});
