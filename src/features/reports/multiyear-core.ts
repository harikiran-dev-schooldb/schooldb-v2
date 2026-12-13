const DAY=86400000;
type Year={startDate:Date;endDate:Date};
function epoch(value:string){return Date.parse(value+"T00:00:00Z");}
function day(value:Date){return epoch(value.toISOString().slice(0,10));}
function iso(value:number){return new Date(value).toISOString().slice(0,10);}
export function comparableWindows(current:Year,previous:Year,from:string,to:string){
 const c=day(current.startDate),p=day(previous.startDate),offset=Math.max(0,epoch(from)-c);
 const length=Math.min(epoch(to)-c,day(current.endDate)-c,day(previous.endDate)-p);
 if(!Number.isFinite(offset)||!Number.isFinite(length)||length<offset)return null;
 return {currentFrom:iso(c+offset),currentTo:iso(c+length),previousFrom:iso(p+offset),previousTo:iso(p+length),days:(length-offset)/DAY+1};
}
export function retention(returned:number,eligible:number){return eligible>0?Math.round(returned/eligible*1000)/10:null;}
export function difference(current:number|null,previous:number|null){return current===null||previous===null?null:Math.round((current-previous)*100)/100;}
