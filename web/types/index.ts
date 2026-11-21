export type Vehicle = {
  id:number; point:number; title:string; kind:"bike"|"scooter"; price:number;
  station:string; available:number; state:"ok"|"broken"|"repair"; issue:string; rental:number|null;
};
export type Rental = Pick<Vehicle,"title"|"station"|"price"|"state"|"issue"> & {
  id:number; customer:string; vehicle:number; started:number; minutes:number;
  due:number; ended:number|null; amount:number; total:number|null;
};
export type Reference = {
  points:{id:number;name:string;address:string;size:number;free:number;bikes:number;scooters:number}[];
  rates:{kind:string;title:string;price:number}[];
  fleet:Vehicle[];
};
export type Preset = {name:string; title:string; field:string};
export type Result = {error?:string; text?:string};
export type ToolOutput = {isError?:boolean;content?:{type:string;text?:string}[]};
export const writes = {
  start_rental:"Оформить аренду", extend_rental:"Продлить", return_rental:"Оформить возврат",
  report_breakdown:"Отметить поломку", send_to_repair:"Передать в ремонт", complete_repair:"Завершить ремонт"
};
export type Write = keyof typeof writes;
export const needsApproval = (name:string):name is Write => Object.hasOwn(writes, name);
export const outputText = (r:ToolOutput) => r.content?.map(b=>b.text).filter(Boolean).join("\n") || "";
