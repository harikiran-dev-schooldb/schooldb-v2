/** Validate a calendar date without JavaScript's overflow normalization. */
export function calendarDate(value:string):Date|null{
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const date=new Date(value+"T00:00:00.000Z");
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value?date:null;
}
export function validMoney(value:number){
 return Number.isFinite(value)&&value>0&&value<=9999999999.99&&Math.abs(value*100-Math.round(value*100))<0.00001;
}
