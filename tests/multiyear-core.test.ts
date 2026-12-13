import test from "node:test";
import assert from "node:assert/strict";
import {comparableWindows,retention,difference} from "../src/features/reports/multiyear-core.ts";
test("compares equal elapsed academic year windows",()=>{
 const c={startDate:new Date("2026-04-01"),endDate:new Date("2027-03-31")},p={startDate:new Date("2025-04-01"),endDate:new Date("2026-03-31")};
 assert.deepEqual(comparableWindows(c,p,"2026-06-12","2026-12-12"),{currentFrom:"2026-06-12",currentTo:"2026-12-12",previousFrom:"2025-06-12",previousTo:"2025-12-12",days:184});
 assert.equal(comparableWindows(c,p,"2027-04-01","2027-04-02"),null);
});
test("unavailable denominators are not represented as zero",()=>{assert.equal(retention(0,0),null);assert.equal(retention(413,413),100);assert.equal(difference(null,10),null);assert.equal(difference(90.6,87.5),3.1);});
