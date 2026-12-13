export type FeeYearOption={id:string;label:string;active:boolean;startDate:string};
type Assignment={id:string;active:boolean;studentEnrollment:{academicYearId:string};feePlan:{academicYearId:string}};
export function defaultFeeYear(years:readonly FeeYearOption[],assignments:readonly Assignment[]){
 const ordered=[...years].sort((a,b)=>b.startDate.localeCompare(a.startDate));
 return ordered.find(y=>y.active)?.id??ordered.find(y=>feeIdsForYear(assignments,y.id).length>0)?.id??"";
}
export function feeIdsForYear(assignments:readonly Assignment[],yearId:string){
 return assignments.filter(f=>f.active&&f.studentEnrollment.academicYearId===yearId&&f.feePlan.academicYearId===yearId).map(f=>f.id);
}
type Installment={outstanding:number;status:string;studentEnrollmentId?:string};
export function isOutstandingInstallment(row:Installment){return row.outstanding>0.005;}
export function visibleFeeInstallments<T extends Installment>(rows:readonly T[],showCollected:boolean){
 const due=rows.filter(isOutstandingInstallment);
 return showCollected?[...due,...rows.filter(r=>!isOutstandingInstallment(r))]:due;
}
export function paymentInstallmentsForEnrollment<T extends Installment>(rows:readonly T[],enrollmentId:string){
 return rows.filter(row=>row.studentEnrollmentId===enrollmentId&&isOutstandingInstallment(row)&&(row.status==="PENDING"||row.status==="PARTIAL"));
}
