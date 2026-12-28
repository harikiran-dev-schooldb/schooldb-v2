import test from "node:test";
import assert from "node:assert/strict";
import { calculateExactAge, eligibleClassIds } from "../src/features/admissions/age-policy.ts";
import { annualFee, firstYearTotal, otherFeesTotal, readPlanning, seatBalance } from "../src/features/admissions/planning-policy.ts";
test("exact age and school-configured class matches",()=>{
 assert.deepEqual(calculateExactAge("2023-05-30","2027-06-01"),{years:4,months:0,days:2,totalMonths:48});
 assert.equal(calculateExactAge("2027-06-02","2027-06-01"),null);
 assert.deepEqual(eligibleClassIds("2023-06-01",{ageAsOfDate:"2027-06-01",rules:{a:{minMonths:48,maxMonths:59},b:{minMonths:60,maxMonths:71}}}),["a"]);
 assert.deepEqual(eligibleClassIds("2023-06-01",null),[]);
});
test("annual fee is derived from term fee and terms per year",()=>{
 assert.equal(annualFee(25000,3),75000);
 assert.deepEqual(readPlanning({a:{termFee:25000,annualFees:15000,seatCapacity:40}}),{a:{termFee:25000,termCount:3,annualFees:75000,seatCapacity:40}});
 assert.deepEqual(readPlanning({b:{termFee:12000,termCount:4}}),{b:{termFee:12000,termCount:4,annualFees:48000}});
 assert.equal(seatBalance(undefined,10),null);assert.equal(seatBalance(10,12),-2);
});
test("separate admission fee and named other fees are preserved for quotes",()=>{
 const parsed = readPlanning({
  c1:{termFee:6000,termCount:4,admissionFee:5000,otherFees:[{label:" Registration ",amount:500},{label:"Books & uniform",amount:3000},{label:"",amount:999},{label:"Negative",amount:-10}]},
  c2:{termFee:7000,termCount:4,otherFees:[]},
  c3:{admissionFee:4000},
 });
 assert.deepEqual(parsed.c1,{
  termFee:6000,
  termCount:4,
  admissionFee:5000,
  otherFees:[{label:"Registration",amount:500},{label:"Books & uniform",amount:3000}],
  annualFees:24000,
 });
 assert.equal(otherFeesTotal(parsed.c1.otherFees),3500);
 assert.equal(firstYearTotal(parsed.c1),32500);
 assert.deepEqual(parsed.c2,{termFee:7000,termCount:4,annualFees:28000});
 assert.equal(firstYearTotal(parsed.c2),28000);
 assert.equal(firstYearTotal(parsed.c3),4000);
 assert.equal(firstYearTotal({}),undefined);
});
