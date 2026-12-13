type EnrollmentYear={academicYearId:string;active:boolean;academicYear:{active:boolean;startDate:Date}};
/** Never infer academic year from a record's insertion timestamp. */
export function chooseFeeEnrollment<T extends EnrollmentYear>(enrollments:readonly T[],requestedYear?:string):T|undefined{
 if(requestedYear)return enrollments.find(row=>row.academicYearId===requestedYear);
 const sorted=[...enrollments].sort((a,b)=>b.academicYear.startDate.getTime()-a.academicYear.startDate.getTime());
 return sorted.find(row=>row.active&&row.academicYear.active)??sorted.find(row=>row.academicYear.active)??sorted[0];
}
