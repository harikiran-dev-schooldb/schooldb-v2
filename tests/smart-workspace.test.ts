import test from "node:test";
import assert from "node:assert/strict";
import {normalizeLayout,parseLayout,moveWidget} from "../src/lib/dashboard-layout.ts";
import {planMarksPaste,editHistory,type EditHistory,type MarkTarget} from "../src/lib/spreadsheet-marks.ts";
const defaults=[{id:"overview",hidden:false,wide:true},{id:"attendance",hidden:false,wide:false}];
test("dashboard preferences cannot restore forbidden or duplicate widget IDs",()=>{
 const layout=normalizeLayout([{id:"fees",wide:true},{id:"attendance",hidden:true,wide:true},{id:"attendance",hidden:false}],defaults);
 assert.deepEqual(layout,[{id:"attendance",hidden:true,wide:true},defaults[0]]);
 assert.deepEqual(parseLayout("invalid",defaults),defaults);
 assert.deepEqual(moveWidget(layout,"attendance","overview").map(x=>x.id),["overview","attendance"]);
 assert.deepEqual(moveWidget(layout,"fees","overview"),layout);
});
const targets:MarkTarget[]=[{id:"a",admissionNo:"001",name:"Sample A",status:"PRESENT",value:10},{id:"b",admissionNo:"002",name:"Sample B",status:"PRESENT",value:null},{id:"c",admissionNo:"003",name:"Sample C",status:"ABSENT",value:null}];
test("admission-number paste is independent of display order and preserves zero",()=>{
 const p=planMarksPaste("002\t0\r\n001\t20.25\r\n",targets,"admission",0,100);
 assert.deepEqual(p.errors,[]);
 assert.deepEqual(p.changes.map(c=>[c.id,c.before,c.after]),[["b",null,"0"],["a",10,"20.25"]]);
 assert.equal(targets[0].value,10);
});
test("paste is all-or-nothing for unknown, duplicate, absent or ambiguous students",()=>{
 for(const text of ["001\t25\n999\t30","001\t25\n001\t30","001\t25\n003\t30","1\t25","001\t25\n002\t","001\t25\n002\t101","001\t25\n002\t-1","001\t25\n002\t1e2","001\t25\n002\t2.001","001\t25\n002\t=1+2"]){
  const p=planMarksPaste(text,targets,"admission",0,100);assert.ok(p.errors.length,text);assert.equal(p.changes.length,0,text);
 }
 assert.ok(planMarksPaste("001\t25",[...targets,{...targets[0],id:"different"}],"admission",0,100).errors.length);
});
test("positional paste cannot shift around absent rows or overflow section",()=>{
 assert.equal(planMarksPaste("25\n30",targets,"position",0,100).changes.length,2);
 assert.ok(planMarksPaste("25\n30",targets,"position",1,100).errors.length);
 assert.ok(planMarksPaste("25\n30",targets,"position",2,100).errors.length);
 assert.ok(planMarksPaste("25\n\n30",targets,"position",0,100).errors.length);
 assert.equal(planMarksPaste("001\t10",targets,"admission",0,100).unchanged,1);
 assert.ok(planMarksPaste("1\n".repeat(1001),targets,"position",0,100).errors.length);
});
test("undo redo retains bounded in-memory history and reset clears it",()=>{
 let s:EditHistory<number>={past:[],present:0,future:[]};
 for(let i=0;i<40;i++)s=editHistory(s,{type:"edit",update:x=>x+1});
 assert.equal(s.past.length,30);assert.equal(s.present,40);
 s=editHistory(s,{type:"undo"});assert.equal(s.present,39);
 s=editHistory(s,{type:"redo"});assert.equal(s.present,40);
 s=editHistory(s,{type:"undo"});s=editHistory(s,{type:"edit",update:x=>x+5});
 assert.equal(s.present,44);assert.equal(s.future.length,0);
 assert.deepEqual(editHistory(s,{type:"reset",value:7}),{past:[],present:7,future:[]});
});
