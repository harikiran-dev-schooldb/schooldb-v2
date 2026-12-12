import test from "node:test";
import assert from "node:assert/strict";
import { comparablePercentage, improvementOutcome, summarizeImprovement, type ImprovementEvidence } from "../src/features/student-follow-ups/improvement-metrics.ts";
import { updateFollowUpSchema } from "../src/features/student-follow-ups/student-follow-up.ts";

const plan: ImprovementEvidence = {id:"1",subject:"Math",baseline:30,reassessment:65,target:60,reassessmentExam:"Review",parentContacted:true,status:"COMPLETED"};
test("normalize numeric marks without treating missing, absent or invalid values as zero",()=>{
  assert.equal(comparablePercentage(15,50),30);
  assert.equal(comparablePercentage(0,50),0);
  for(const [score,max] of [[null,50],[5,0],[51,50],[-1,50],[5,null],[NaN,50]]) assert.equal(comparablePercentage(score,max),null);
});
test("reassessment outcomes use points and require both actual scores",()=>{
  assert.deepEqual(improvementOutcome(plan),{change:35,targetMet:true});
  assert.deepEqual(improvementOutcome({...plan,reassessment:20}),{change:-10,targetMet:false});
  assert.deepEqual(improvementOutcome({...plan,reassessment:null}),{change:null,targetMet:null});
  assert.deepEqual(improvementOutcome({...plan,baseline:null}),{change:null,targetMet:null});
});
test("summary excludes unavailable evidence and counts plans, not students",()=>{
  assert.deepEqual(summarizeImprovement([plan,{...plan,id:"2",reassessment:null,parentContacted:false,status:"OPEN"},{...plan,id:"3",reassessment:20,parentContacted:false}]),{plans:3,open:1,reassessed:2,improved:1,targetMet:1,parentContacted:1});
  assert.equal(summarizeImprovement([]).reassessed,0);
});
test("learning-plan payload validates target and rejects fabricated results or tenant fields",()=>{
  assert.equal(updateFollowUpSchema.safeParse({improvementPlan:{scheduleId:"schedule",target:75}}).success,true);
  for(const target of [0,101,50.5,"75"]) assert.equal(updateFollowUpSchema.safeParse({improvementPlan:{scheduleId:"schedule",target}}).success,false);
  assert.equal(updateFollowUpSchema.safeParse({improvementPlan:{scheduleId:"schedule",target:75,reassessment:100}}).success,false);
  assert.equal(updateFollowUpSchema.safeParse({schoolId:"other",improvementPlan:{scheduleId:"schedule",target:75}}).success,false);
});
