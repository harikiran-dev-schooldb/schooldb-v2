export type ScoreEvidence={subjectId:string;subjectName:string;examName:string;obtained:number;maximum:number};
function key(row:ScoreEvidence){return JSON.stringify([row.subjectId,row.examName.trim().toLowerCase()]);}
function unique(rows:readonly ScoreEvidence[]){
 const result=new Map<string,ScoreEvidence>();const duplicates=new Set<string>();
 for(const row of rows){const k=key(row);if(result.has(k)||duplicates.has(k)){result.delete(k);duplicates.add(k);continue;}result.set(k,row);}
 return result;
}
export function matchSubjectEvidence(previous:readonly ScoreEvidence[],current:readonly ScoreEvidence[]){
 const old=unique(previous),next=unique(current);
 const groups=new Map<string,{subjectId:string;subjectName:string;examCount:number;previousTotal:number;currentTotal:number}>();
 for(const [k,c] of next){const p=old.get(k);if(!p||[p,c].some(r=>!Number.isFinite(r.obtained)||!Number.isFinite(r.maximum)||r.maximum<=0||r.obtained<0||r.obtained>r.maximum))continue;
 const g=groups.get(c.subjectId)??{subjectId:c.subjectId,subjectName:c.subjectName,examCount:0,previousTotal:0,currentTotal:0};
 g.examCount++;g.previousTotal+=100*p.obtained/p.maximum;g.currentTotal+=100*c.obtained/c.maximum;groups.set(c.subjectId,g);}
 return [...groups.values()].map(g=>({subjectId:g.subjectId,subjectName:g.subjectName,examCount:g.examCount,previous:Math.round(g.previousTotal/g.examCount*100)/100,current:Math.round(g.currentTotal/g.examCount*100)/100,change:Math.round((g.currentTotal-g.previousTotal)/g.examCount*100)/100})).sort((a,b)=>a.subjectName.localeCompare(b.subjectName));
}
