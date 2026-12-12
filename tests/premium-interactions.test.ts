import test from "node:test";
import assert from "node:assert/strict";
import {nextResultIndex,parseDisplayView,marksFingerprint,invalidMark} from "../src/lib/premium-interactions.ts";
test("keyboard search navigation wraps and handles empty results",()=>{
 assert.equal(nextResultIndex(-1,0,1),-1);
 assert.equal(nextResultIndex(-1,3,-1),2);
 assert.equal(nextResultIndex(2,3,1),0);
 assert.equal(nextResultIndex(0,3,-1),2);
});
test("saved table views reject unknown columns and preserve at least one visible column",()=>{
 assert.deepEqual(parseDisplayView('{"compact":true,"hidden":["name","unknown","name"]}',["name"],["name","status"]),{compact:true,hidden:["name"],pinFirst:false});
 assert.deepEqual(parseDisplayView('{"compact":false,"hidden":["name"],"pinFirst":true}',["name"],["name"]),{compact:false,hidden:[],pinFirst:true});
 assert.equal(parseDisplayView("broken",[],[]),null);
});
test("marks fingerprint detects changes without confusing null and zero",()=>{
 const row={studentEnrollmentId:"a",mark:{marksObtained:0,grade:null,status:"PRESENT",remarks:null}};
 assert.equal(marksFingerprint([row]),marksFingerprint([{...row,mark:{...row.mark,marksObtained:"0"}}]));
 assert.notEqual(marksFingerprint([row]),marksFingerprint([{...row,mark:{...row.mark,marksObtained:null}}]));
 assert.equal(invalidMark(0,100),false);
 assert.equal(invalidMark(101,100),true);
 assert.equal(invalidMark(null,100),false);
});
