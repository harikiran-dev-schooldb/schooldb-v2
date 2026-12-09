import test from "node:test";
import assert from "node:assert/strict";
import { stageSchema } from "../src/features/admissions/intake.schema.ts";

const base = {stage:"ENTRANCE",status:"PASSED",scheduledAt:null,assignedMemberId:null};
test("legacy clients can save stage without marks",()=>assert.equal(stageSchema.safeParse(base).success,true));
test("evaluation validates paired whole-number scores",()=>{
  for(const score of [0,50,100])assert.equal(stageSchema.safeParse({...base,score,maxScore:100,evaluation:"Recorded"}).success,true);
  for(const input of [{score:101,maxScore:100},{score:-1,maxScore:100},{score:1.5,maxScore:100},{score:5,maxScore:null},{score:null,maxScore:100},{score:5,maxScore:0},{score:5}])assert.equal(stageSchema.safeParse({...base,...input}).success,false);
  assert.equal(stageSchema.safeParse({...base,score:null,maxScore:null}).success,true);
});
