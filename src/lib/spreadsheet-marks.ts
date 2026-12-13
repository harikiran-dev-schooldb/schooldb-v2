/** Preview only. No network, persistence or automatic status/grade changes. */
export type MarkTarget={id:string;admissionNo:string;name:string;status:string;value:string|number|null};
export type PasteMode="admission"|"position";
export type MarkChange={id:string;admissionNo:string;name:string;before:string|number|null;after:string};
export type PastePlan={changes:MarkChange[];errors:string[];unchanged:number};
export function planMarksPaste(text:string,targets:readonly MarkTarget[],mode:PasteMode,start:number,max:number):PastePlan{
 const changes:MarkChange[]=[];const errors:string[]=[];let unchanged=0;
 if(!Number.isFinite(max)||max<0)return {changes,errors:["Maximum marks unavailable."],unchanged};
 if(text.length>100000)return {changes,errors:["Paste at most 100,000 characters."],unchanged};
 const rows=text.replace(/\r\n?/g,"\n").replace(/\n$/,"").split("\n");
 if(!text.trim()||rows.length>1000)return {changes,errors:["Paste between 1 and 1,000 rows."],unchanged};
 if(mode==="position"&&(!Number.isInteger(start)||start<0||start+rows.length>targets.length))return {changes,errors:["Pasted rows exceed the selected section."],unchanged};
 const lookup=new Map<string,MarkTarget[]>();
 for(const target of targets){const key=target.admissionNo.trim();lookup.set(key,[...(lookup.get(key)??[]),target]);}
 const seen=new Set<string>();
 rows.forEach((line,index)=>{
  const columns=line.split("\t").map(c=>c.trim());const row=index+1;
  if(columns.length!==(mode==="admission"?2:1)){errors.push("Row "+row+": expected "+(mode==="admission"?"admission number and marks":"one marks column")+".");return;}
  const matches=mode==="admission"?lookup.get(columns[0]):[targets[start+index]];
  if(!matches||matches.length!==1||!matches[0]){errors.push("Row "+row+": admission number not uniquely found in this section.");return;}
  const target=matches[0];const value=columns[mode==="admission"?1:0];
  if(seen.has(target.id)){errors.push("Row "+row+": duplicate student.");return;}seen.add(target.id);
  if(target.status!=="PRESENT"){errors.push("Row "+row+": "+target.admissionNo+" is absent or exempted.");return;}
  if(!/^\d+(?:\.\d{1,2})?$/.test(value)||!Number.isFinite(Number(value))||Number(value)>max){errors.push("Row "+row+": enter numeric marks from 0 to "+max+" (maximum two decimals).");return;}
  if(target.value!==null&&target.value!==""&&Number(target.value)===Number(value)){unchanged++;return;}
  changes.push({id:target.id,admissionNo:target.admissionNo,name:target.name,before:target.value,after:String(Number(value))});
 });
 return {changes:errors.length?[]:changes,errors,unchanged};
}
export type EditHistory<T>={past:T[];present:T;future:T[]};
export type EditAction<T>={type:"reset";value:T}|{type:"edit";update:(value:T)=>T}|{type:"undo"}|{type:"redo"};
export function editHistory<T>(state:EditHistory<T>,action:EditAction<T>):EditHistory<T>{
 if(action.type==="reset")return {past:[],present:action.value,future:[]};
 if(action.type==="undo"){if(!state.past.length)return state;return {past:state.past.slice(0,-1),present:state.past[state.past.length-1],future:[state.present,...state.future]};}
 if(action.type==="redo"){if(!state.future.length)return state;return {past:[...state.past,state.present].slice(-30),present:state.future[0],future:state.future.slice(1)};}
 const next=action.update(state.present);if(next===state.present)return state;
 return {past:[...state.past,state.present].slice(-30),present:next,future:[]};
}
