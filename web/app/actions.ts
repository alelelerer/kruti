"use server";
import {revalidatePath} from "next/cache";
import {invoke,mcpError,promptText,reference,rentals} from "@/lib/mcp";
import {needsApproval,type Result} from "@/types";
import {modelStatus} from "@/lib/llm";

export async function checkAssistant(){
  return modelStatus();
}

export async function execute(name:string,data:FormData):Promise<Result>{
  const args:Record<string,unknown>={};
  if(name!=="weather" && (!needsApproval(name)||data.get("confirmed")!=="yes"))
    return {error:"Изменение не подтверждено."};
  for(const field of ["vehicle_id","rental_id","minutes","point_id"]){
    if(data.has(field)) args[field]=Number(data.get(field));
  }
  for(const field of ["customer","issue"]) if(data.has(field)) args[field]=String(data.get(field));
  try{
    const result=await invoke(name,args);
    if(!result.error&&name!=="weather") revalidatePath("/","layout");
    return result;
  }catch(e){return {error:mcpError(e)}}
}
export async function fill(name:string,field:string,value:string):Promise<Result>{
  if(!/^[1-9]\d{0,8}$/.test(value)||!["point","rental"].includes(field)||name.length>48)
    return {error:"Введите положительный номер."};
  try{
    const prompt=await promptText(name,field,value);
    // Старый сервер продолжает работать до перезапуска. Убираем из его шаблонов служебные команды.
    const text=prompt.replace(/^Вызови availability для точки №(\d+)\..*$/,"Что свободно на точке №$1 и сколько стоит час проката?")
      .replace(/^Вызови weather для точки №(\d+)\..*$/,"Какая сейчас погода на точке №$1?")
      .replace(/^Через rental_info проверь аренду №(\d+)\..*$/,"На какой срок оформлена аренда №$1 и сколько к оплате?");
    return {text};
  }
  catch(e){return {error:mcpError(e)}}
}
export async function presetOptions(field:string){
  try{
    if(field==="rental"){
      const rows=await rentals();
      return {items:rows.map(r=>({value:String(r.id),label:"№"+r.id+" · "+r.customer+" · "+r.title+" №"+r.vehicle+(r.ended?" · закрыта":" · в аренде")})),error:""};
    }
    const {points}=await reference();
    return {items:points.map(p=>({value:String(p.id),label:p.name+" · "+p.address})),error:""};
  }catch(error){return {items:[],error:mcpError(error)}}
}
