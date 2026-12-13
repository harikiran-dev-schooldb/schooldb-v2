import test from "node:test";
import assert from "node:assert/strict";
import {chooseFeeEnrollment} from "../src/lib/fee-academic-year.ts";
const historical={id:"old",academicYearId:"2025",active:false,createdAt:new Date("2026-12-13"),academicYear:{active:false,startDate:new Date("2025-04-01")}};
const current={id:"now",academicYearId:"2026",active:true,createdAt:new Date("2026-06-12"),academicYear:{active:true,startDate:new Date("2026-04-01")}};
test("recently inserted historical records never displace the active fee enrollment",()=>{assert.equal(chooseFeeEnrollment([historical,current])?.id,"now");assert.equal(chooseFeeEnrollment([current,historical],"2025")?.id,"old");assert.equal(chooseFeeEnrollment([historical],"2026"),undefined);assert.equal(chooseFeeEnrollment([historical])?.id,"old");});
