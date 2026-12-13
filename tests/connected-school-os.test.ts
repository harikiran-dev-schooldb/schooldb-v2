import test from "node:test";
import assert from "node:assert/strict";
import {summarizeReviewChecks,type ActionSignal} from "../src/features/unified-operations/core.ts";
import {unifiedPermissions,type UnifiedActor} from "../src/features/unified-operations/access-policy.ts";
test("review coverage distinguishes clear, positive and unavailable checks",()=>{
 const signal=(key:string,count:number|null,severity:ActionSignal["severity"]):ActionSignal=>({key,label:key,count,severity,route:"students",description:""});
 assert.deepEqual(summarizeReviewChecks([signal("clear",0,"urgent"),signal("unavailable",null,"urgent"),signal("attendance",3,"attention"),signal("integrity",1,"urgent")]),{checked:4,clear:1,attention:2,urgent:1,unavailable:1});
});
test("new integrity and attendance checks retain role and school route gates",()=>{
 const actor:UnifiedActor={schoolId:"school",role:"SCHOOL_ADMIN",customPermissionsEnabled:false,permissions:[],school:{slug:"school",routeAccessRestricted:false,allowedRoutes:[]}};
 assert.equal(unifiedPermissions(actor).attendance,true);
 assert.equal(unifiedPermissions({...actor,role:"TEACHER"}).examIntegrity,false);
 assert.equal(unifiedPermissions({...actor,school:{...actor.school,routeAccessRestricted:true,allowedRoutes:["dashboard"]}}).enrollmentIntegrity,false);
 assert.equal(unifiedPermissions({...actor,customPermissionsEnabled:true}).attendance,false);
});
