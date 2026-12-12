/** Pure UI helpers; never persist record data or query text. */
export function nextResultIndex(current:number,length:number,direction:1|-1) {
  if(length<=0)return -1;
  if(current<0||current>=length)return direction===1?0:length-1;
  return (current+direction+length)%length;
}
export type DisplayView={compact:boolean;hidden:string[];pinFirst:boolean};
export function parseDisplayView(raw:string|null,allowed:readonly string[],allColumns:readonly string[]):DisplayView|null {
  try {
    const v=JSON.parse(raw??"null");
    if(!v||typeof v.compact!=="boolean"||!Array.isArray(v.hidden))return null;
    const hidden=[...new Set<string>(v.hidden.filter((id:unknown):id is string=>typeof id==="string"&&allowed.includes(id)))];
    return {compact:v.compact,hidden:hidden.length>=allColumns.length?[]:hidden,pinFirst:v.pinFirst===true};
  } catch{return null;}
}
export function marksFingerprint(rows:readonly {studentEnrollmentId:string;mark:{marksObtained:string|number|null;grade:string|null;status:string;remarks:string|null}}[]) {
  return JSON.stringify(rows.map(r=>[r.studentEnrollmentId,r.mark.status,r.mark.marksObtained===null||r.mark.marksObtained===""?null:String(r.mark.marksObtained),r.mark.grade??null,r.mark.remarks??null]));
}
export function invalidMark(value:string|number|null,max:number) {
  return value!==null&&value!==""&&(!Number.isFinite(Number(value))||Number(value)<0||Number(value)>max);
}
