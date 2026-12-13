import test from "node:test";
import assert from "node:assert/strict";
import {calendarDate,validMoney} from "../src/lib/form-validation.ts";
import {validatedCustomSchedule} from "../src/features/fees/custom-schedule.ts";
const year={startDate:new Date("2026-04-01"),endDate:new Date("2027-03-31")};
const row={name:"Term 1",amount:100,sequence:1,dueDate:"2026-06-12",periodStart:"2026-04-01",periodEnd:"2026-06-30"};
test("strict date and money validation rejects overflow and fractional paise",()=>{assert.equal(calendarDate("2026-02-30"),null);assert.ok(calendarDate("2024-02-29"));assert.equal(validMoney(1.001),false);assert.equal(validMoney(12.34),true);});
test("custom schedule requires exact totals, unique sequence and valid academic dates",()=>{assert.equal(validatedCustomSchedule([row],100,year).length,1);assert.throws(()=>validatedCustomSchedule([row],101,year));assert.throws(()=>validatedCustomSchedule([row,row],200,year));assert.throws(()=>validatedCustomSchedule([{...row,dueDate:"2026-02-30"}],100,year));assert.throws(()=>validatedCustomSchedule([{...row,periodEnd:""}],100,year));assert.throws(()=>validatedCustomSchedule([],100,year));});
