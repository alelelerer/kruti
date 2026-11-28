const format=new Intl.DateTimeFormat("ru-RU",{timeZone:"Asia/Omsk",dateStyle:"short",timeStyle:"short"});
export const stamp=(seconds:number)=>format.format(seconds*1000);
