import {createHash} from "node:crypto";
import type {FeePaymentInput} from "./schemas/fee-payment.schema.ts";
export function manualPaymentId(schoolId:string,key:string){
 return "manual-"+createHash("sha256").update(JSON.stringify([schoolId,key])).digest("hex");
}
type Stored={studentEnrollmentId:string;paymentDate:Date;paymentMode:string;referenceNo:string|null;remarks:string|null;allocations:{studentFeeInstallmentId:string;amount:unknown}[]};
export function matchesPaymentRequest(stored:Stored,input:FeePaymentInput){
 const normalize=(rows:readonly {studentFeeInstallmentId:string;amount:unknown}[])=>rows.map(r=>[r.studentFeeInstallmentId,Math.round(Number(r.amount)*100)] as const).sort((a,b)=>a[0].localeCompare(b[0]));
 return stored.studentEnrollmentId===input.studentEnrollmentId&&stored.paymentDate.toISOString().slice(0,10)===input.paymentDate&&stored.paymentMode===input.paymentMode&&(stored.referenceNo||"")===(input.referenceNo||"")&&(stored.remarks||"")===(input.remarks||"")&&JSON.stringify(normalize(stored.allocations))===JSON.stringify(normalize(input.allocations));
}
