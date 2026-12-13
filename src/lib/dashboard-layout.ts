export type WidgetLayout={id:string;hidden:boolean;wide:boolean};
export function normalizeLayout(value:unknown,defaults:readonly WidgetLayout[]):WidgetLayout[]{
 const allowed=new Map(defaults.map(item=>[item.id,item]));
 const result:WidgetLayout[]=[];const seen=new Set<string>();
 if(Array.isArray(value))for(const item of value){
  if(!item||typeof item!=="object"||typeof item.id!=="string"||!allowed.has(item.id)||seen.has(item.id))continue;
  const fallback=allowed.get(item.id)!;seen.add(item.id);
  result.push({id:item.id,hidden:item.hidden===true,wide:typeof item.wide==="boolean"?item.wide:fallback.wide});
 }
 return [...result,...defaults.filter(item=>!seen.has(item.id))];
}
export function parseLayout(raw:string|null,defaults:readonly WidgetLayout[]){
 try{return normalizeLayout(JSON.parse(raw??"null"),defaults);}catch{return normalizeLayout(null,defaults);}
}
export function moveWidget(layout:readonly WidgetLayout[],from:string,to:string){
 const a=layout.findIndex(x=>x.id===from),b=layout.findIndex(x=>x.id===to);
 if(a<0||b<0||a===b)return [...layout];
 const next=[...layout];const [item]=next.splice(a,1);next.splice(b,0,item);return next;
}
