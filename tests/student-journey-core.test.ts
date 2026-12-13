import test from "node:test";
import assert from "node:assert/strict";
import {matchSubjectEvidence} from "../src/features/reports/student-journey-core.ts";
const row=(subjectId:string,examName:string,obtained:number,maximum=100)=>({subjectId,subjectName:subjectId,examName,obtained,maximum});
test("matches only same subject and completed exam name and normalizes different maximum marks",()=>{
 assert.deepEqual(matchSubjectEvidence([row("Math"," FA1 ",10,20),row("Math","SA1",60),row("English","FA1",80)],[row("Math","fa1",15,20),row("Math","SA1",70),row("Math","FA2",100)]),[{subjectId:"Math",subjectName:"Math",examCount:2,previous:55,current:72.5,change:17.5}]);
});
test("ambiguous duplicate assessments, invalid marks and unmatched subjects do not count",()=>{
 assert.deepEqual(matchSubjectEvidence([row("Math","FA1",10),row("Math","FA1",20),row("Math","SA1",110),row("English","FA1",80)],[row("Math","FA1",30),row("Math","SA1",30),row("History","FA1",80)]),[]);
});
