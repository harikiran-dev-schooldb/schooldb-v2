export const MAX_IMPORT_ROWS=1000;
export const MAX_IMPORT_BYTES=2*1024*1024;
const MAX_COLUMNS=32;
const MAX_CELL=16000;
const normalize=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]/g,"");
export function parseImportCsv(text:string,headers:readonly string[]){
 if(new TextEncoder().encode(text).length>MAX_IMPORT_BYTES)throw Error("File exceeds the 2 MB import limit.");
 const records:string[][]=[];let row:string[]=[],value="",quoted=false,closed=false;
 const cell=()=>{if(value.length>MAX_CELL)throw Error("A cell exceeds the maximum length.");row.push(value.trim());value="";closed=false;if(row.length>MAX_COLUMNS)throw Error("Too many columns.");};
 const record=()=>{cell();if(row.some(v=>v!==""))records.push(row);row=[];if(records.length>MAX_IMPORT_ROWS+1)throw Error("Maximum 1,000 data rows per import.");};
 text=text.replace(/^\uFEFF/,"");
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'){if(text[i+1]==='"'){value+='"';i++;}else{quoted=false;closed=true;}}else value+=c;continue;}
 if(c===","){cell();continue;}if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;record();continue;}
 if(c==='"'&&value.trim()===""&&!closed){quoted=true;value="";continue;}
 if(closed){if(c===" "||c==="\t")continue;throw Error("Unexpected text after a quoted cell.");}
 if(c==='"')throw Error("Unexpected quote in an unquoted cell.");value+=c;}
 if(quoted)throw Error("A quoted value is not closed.");
 if(value||row.length||closed)record();
 const supplied=records.shift();if(!supplied)throw Error("The file is empty.");
 const names=supplied.map(normalize);
 if(names.some(n=>!n)||new Set(names).size!==names.length)throw Error("Blank or duplicate column names. Use the latest template.");
 const map=headers.map(h=>names.indexOf(normalize(h)));
 if(map.some(i=>i<0))throw Error("Missing columns: "+headers.filter((_,i)=>map[i]<0).join(", "));
 if(!records.length)throw Error("No data rows were found.");
 return records.map((r,i)=>{if(r.length!==supplied.length)throw Error("Data row "+(i+1)+": column count differs from the header.");return Object.fromEntries(headers.map((h,j)=>[h,r[map[j]]]));});
}
export function validImportRows(value:unknown):value is Record<string,string>[]{
 return Array.isArray(value)&&value.length>0&&value.length<=MAX_IMPORT_ROWS&&value.every(row=>row!==null&&typeof row==="object"&&!Array.isArray(row)&&Object.keys(row).length>0&&Object.keys(row).length<=MAX_COLUMNS&&Object.entries(row).every(([key,v])=>/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(key)&&!["__proto__","constructor","prototype"].includes(key)&&typeof v==="string"&&v.length<=MAX_CELL));
}
/** Spreadsheet downloads are text, never executable formulas. Numeric negatives remain numeric. */
export function safeCsvCell(value:string){
 const safe=/^[\s\uFEFF]*[=+@-]/.test(value)&&!/^[-+]?\d+(?:\.\d+)?$/.test(value.trim())?"'"+value:value;
 return /[",\r\n]/.test(safe)?'"'+safe.replaceAll('"','""')+'"':safe;
}
export function parseImportDate(value:string){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const date=new Date(value+"T00:00:00.000Z");
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value?date:null;
}
