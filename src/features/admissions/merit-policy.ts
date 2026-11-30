type Stage = {status:string;score:number|null;maximum:number|null};
export function meritPercentage(entrance:Stage,interview:Stage):number|null {
  const stages=[entrance,interview].filter(s=>s.status!=="NOT_REQUIRED");
  if (!stages.length || stages.some(s=>s.status!=="PASSED"||s.score===null||s.maximum===null||s.maximum<=0||s.score<0||s.score>s.maximum)) return null;
  // Equal weight per required stage, irrespective of its maximum marks.
  return Math.round(stages.reduce((sum,s)=>sum+s.score!/s.maximum!,0)/stages.length*10000)/100;
}
export function rankMerit<T extends {id:string;submittedAt:Date;percentage:number|null}>(rows:T[]) {
  const sorted=rows.filter(r=>r.percentage!==null).sort((a,b)=>b.percentage!-a.percentage!||a.submittedAt.getTime()-b.submittedAt.getTime()||a.id.localeCompare(b.id));
  return sorted.map((row,index)=>({...row,rank:index>0&&row.percentage===sorted[index-1].percentage?sorted.findIndex(r=>r.percentage===row.percentage)+1:index+1}));
}
