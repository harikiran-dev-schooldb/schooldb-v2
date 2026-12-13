import {calendarDate,validMoney} from "../../lib/form-validation.ts";
type ScheduleRow={name:string;amount:number;dueDate:string;sequence:number;periodStart?:string;periodEnd?:string};
export function validatedCustomSchedule(rows:readonly ScheduleRow[],amount:number,year:{startDate:Date;endDate:Date}){
 if(!rows.length||rows.length>120)throw Error("Provide 1–120 custom installments.");
 const seen=new Set<number>();let total=0;
 const result=[...rows].sort((a,b)=>a.sequence-b.sequence).map(row=>{
  const dueDate=calendarDate(row.dueDate),periodStart=row.periodStart?calendarDate(row.periodStart):null,periodEnd=row.periodEnd?calendarDate(row.periodEnd):null;
  if(!row.name.trim()||!validMoney(row.amount)||!Number.isInteger(row.sequence)||row.sequence<1||seen.has(row.sequence))throw Error("Each installment requires a name, valid amount and unique positive sequence.");
  seen.add(row.sequence);total+=Math.round(row.amount*100);
  if(!dueDate||dueDate<year.startDate||dueDate>year.endDate)throw Error("Installment due dates must be valid and within the academic year.");
  if(Boolean(row.periodStart)!==Boolean(row.periodEnd)||row.periodStart&&!periodStart||row.periodEnd&&!periodEnd||periodStart&&periodEnd&&(periodStart>periodEnd||periodStart<year.startDate||periodEnd>year.endDate))throw Error("Billing periods must have two valid ordered dates within the academic year.");
  return {name:row.name.trim(),amount:row.amount,dueDate,sequence:row.sequence,periodStart,periodEnd};
 });
 if(!validMoney(amount)||total!==Math.round(amount*100))throw Error("Custom installment amounts must equal the fee item total.");
 return result;
}
