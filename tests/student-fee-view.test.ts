import test from "node:test";
import assert from "node:assert/strict";
import {defaultFeeYear,feeIdsForYear,visibleFeeInstallments,paymentInstallmentsForEnrollment} from "../src/lib/student-fee-view.ts";
const years=[{id:"old",label:"2025-26",startDate:"2025-04-01",active:false},{id:"current",label:"2026-27",startDate:"2026-04-01",active:true},{id:"future",label:"2027-28",startDate:"2027-04-01",active:false}];
const assignment=(id:string,year:string,plan=year)=>({id,active:true,studentEnrollment:{academicYearId:year},feePlan:{academicYearId:plan}});
test("student fee view selects active year even when the first assigned plan is historical or active year has no plan",()=>{
 const fees=[assignment("old-plan","old"),assignment("current-plan","current"),assignment("mismatch","old","current")];
 assert.equal(defaultFeeYear(years,fees),"current");assert.deepEqual(feeIdsForYear(fees,"current"),["current-plan"]);assert.equal(defaultFeeYear(years,[fees[0]]),"current");assert.deepEqual(feeIdsForYear([fees[0]],"current"),[]);
 assert.equal(defaultFeeYear(years.map(y=>({...y,active:false})),fees),"current");
});
test("settled and waived rows are hidden by default; partial and future balances remain; payments are enrollment scoped",()=>{
 const rows=[{id:"paid",status:"PAID",outstanding:0,studentEnrollmentId:"old"},{id:"waived",status:"WAIVED",outstanding:0,studentEnrollmentId:"new"},{id:"partial",status:"PARTIAL",outstanding:200,studentEnrollmentId:"new"},{id:"due",status:"PENDING",outstanding:500,studentEnrollmentId:"old"}];
 assert.deepEqual(visibleFeeInstallments(rows,false).map(r=>r.id),["partial","due"]);
 assert.deepEqual(visibleFeeInstallments(rows,true).map(r=>r.id),["partial","due","paid","waived"]);
 assert.deepEqual(paymentInstallmentsForEnrollment(rows,"new").map(r=>r.id),["partial"]);
 assert.deepEqual(visibleFeeInstallments(rows.map(r=>({...r,outstanding:0})),false),[]);
});
