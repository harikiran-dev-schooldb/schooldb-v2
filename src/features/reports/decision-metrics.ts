export function decisionSchoolDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {timeZone:"Asia/Kolkata",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(now);
  const part=(type:string)=>parts.find(p=>p.type===type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}
export function decisionRate(numerator:number, denominator:number) {
  return denominator>0 ? (numerator/denominator*100).toFixed(1)+"%" : "N/A";
}
export function decisionScoreChange(exams:readonly {pending:number;score:number|null}[]) {
  const eligible=exams.flatMap(exam=>exam.pending===0&&exam.score!==null&&Number.isFinite(exam.score)?[exam.score]:[]);
  return eligible.length>1?eligible[eligible.length-1]-eligible[0]:null;
}
