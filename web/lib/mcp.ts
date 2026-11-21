import "server-only";
import {createMCPClient} from "@ai-sdk/mcp";
import {outputText, type Reference, type Rental, type Result, type Preset, type Write, type ToolOutput} from "@/types";

export function mcpError(error:unknown) {
  const err = error as {statusCode?:number;code?:string;cause?:{code?:string;message?:string}} | null;
  const code = err?.cause?.code ?? err?.code ?? err?.statusCode;
  const s = [String(error),err?.cause?.message,code].join(" ");
  if(s.includes("MCP_URL не задан")) return "MCP_URL не задан в web/.env.local";
  if(s.includes("MCP_TOKEN не задан")) return "MCP_TOKEN не задан в web/.env.local";
  if(/401|403|unauthorized|forbidden|authorization|access denied/i.test(s))
    return "Нет доступа к MCP. Проверьте совпадение токенов.";
  if(/не найдена/i.test(s)) return "Аренда не найдена. Проверьте номер.";
  if(/ECONNREFUSED|ENOTFOUND|EHOSTUNREACH|fetch failed/i.test(s))
    return "Нет связи с MCP. Проверьте запуск сервера проката и обновите страницу.";
  if(/timeout|timed out/i.test(s)) return "Сервер проката не ответил вовремя. Повторите запрос.";
  if(error instanceof SyntaxError) return "Не удалось прочитать данные сервера проката.";
  console.warn("[MCP] Запрос не выполнен", error instanceof Error ? error.name : "Ошибка", code);
  return "Не удалось выполнить запрос к MCP. Проверьте совместимость клиента и сервера.";
}

export async function openMcp(){
  const {MCP_URL:url,MCP_TOKEN:token}=process.env;
  if(!url) throw Error("MCP_URL не задан");
  if(!token) throw Error("MCP_TOKEN не задан");
  return createMCPClient({transport:{type:"http",url,headers:{Authorization:"Bearer "+token}}});
}
type Client = Awaited<ReturnType<typeof openMcp>>;
async function usingMcp<T>(run:(c:Client)=>Promise<T>) {
  const client=await openMcp();
  try {return await run(client)} finally {await client.close().catch(()=>{})}
}
export async function safe<T>(work:Promise<T>){
  try {return {data:await work,error:null} as const}
  catch(e){return {data:null,error:mcpError(e)} as const}
}
async function resource<T>(path:string):Promise<T>{
  return usingMcp(async c=>{
    const item=(await c.readResource({uri:"rental://desk/"+path})).contents[0];
    if(!item || !("text" in item) || typeof item.text!=="string") throw Error("Пустой ресурс");
    return JSON.parse(item.text) as T;
  });
}
export const reference=()=>resource<Reference>("reference");
export const rentals=()=>resource<Rental[]>("rentals");
export const card=(id:number)=>resource<Rental>("rentals/"+id);
export const presets=()=>usingMcp(async c=>{
  const result=await c.experimental_listPrompts();
  return result.prompts.map((p):Preset=>({
    name:p.name,title:p.description?.trim()||p.name,field:p.arguments?.[0]?.name||"point"
  }));
});
export const promptText=(name:string,field:string,value:string)=>usingMcp(async c=>{
  const r=await c.experimental_getPrompt({name,arguments:{[field]:value}});
  return r.messages.map(m=>m.content.type==="text"?m.content.text:"").join("\n");
});
export const invoke=(name:Write|"weather",args:Record<string,unknown>)=>usingMcp(async (c):Promise<Result>=>{
  const r=await c.callTool({name,arguments:args});
  const text=outputText(r as ToolOutput);
  return r.isError?{error:text||"Сервер отклонил запрос."}:{text};
});
