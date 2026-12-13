import test from "node:test";
import assert from "node:assert/strict";
import {calendarDate,validMoney} from "../src/lib/form-validation.ts";
import {validatedCustomSchedule} from "../src/features/fees/custom-schedule.ts";
const year={startDate:new Date("2026-04-01"),endDate:new Date("2027-03-31")};
const row={name:"Term 1",amount:100,sequence:1,dueDate:"2026-06-12",periodStart:"2026-04-01",periodEnd:"2026-06-30"};
test("strict date and money validation rejects overflow and fractional paise",()=>{assert.equal(calendarDate("2026-02-30"),null);assert.ok(calendarDate("2024-02-29"));assert.equal(validMoney(1.001),false);assert.equal(validMoney(12.34),true);});
test("custom schedule requires exact totals, unique sequence and valid academic dates",()=>{assert.equal(validatedCustomSchedule([row],100,year).length,1);assert.throws(()=>validatedCustomSchedule([row],101,year));assert.throws(()=>validatedCustomSchedule([row,row],200,year));assert.throws(()=>validatedCustomSchedule([{...row,dueDate:"2026-02-30"}],100,year));assert.throws(()=>validatedCustomSchedule([{...row,periodEnd:""}],100,year));assert.throws(()=>validatedCustomSchedule([],100,year));});

import {manualPaymentId,matchesPaymentRequest} from "../src/features/fee-payments/payment-replay.ts";
test("manual payment replay is tenant-key scoped and must match original immutable details",()=>{
 const key="bcafc934-6bd4-4897-b3fd-7b7150963a2d";
 const input={studentEnrollmentId:"e",paymentDate:"2026-12-13",paymentMode:"CASH" as const,allocations:[{studentFeeInstallmentId:"a",amount:12.34},{studentFeeInstallmentId:"b",amount:20}],referenceNo:"ref"};
 const stored={...input,paymentDate:new Date(input.paymentDate),remarks:null,allocations:[...input.allocations].reverse()};
 assert.equal(manualPaymentId("s",key),manualPaymentId("s",key));assert.notEqual(manualPaymentId("s",key),manualPaymentId("other",key));assert.equal(matchesPaymentRequest(stored,input),true);assert.equal(matchesPaymentRequest(stored,{...input,allocations:[{studentFeeInstallmentId:"a",amount:13}]}),false);assert.equal(matchesPaymentRequest(stored,{...input,studentEnrollmentId:"other"}),false);
});
