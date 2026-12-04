import {isToolUIPart,getToolName,type UIMessage} from "ai";
import {outputText,type ToolOutput} from "@/types";

export function exportChat(messages:UIMessage[],model:string,error?:string){
  const records:{request:string;calls:string[];result:string[]}[]=[];
  for(const message of messages){
    if(message.role==="user"){
      records.push({request:message.parts.map(p=>p.type==="text"?p.text:"").join(" "),calls:[],result:[]});
      continue;
    }
    const row=records.at(-1);
    if(!row)continue;
    for(const p of message.parts){
      if(p.type==="text")row.result.push(p.text);
      if(!isToolUIPart(p))continue;
      row.calls.push(getToolName(p)+" "+JSON.stringify(p.input)+" · "+p.state);
      if(p.state==="output-available"){
        const out=p.output as ToolOutput;
        row.result.push((out?.isError?"Отказ: ":"")+(out?outputText(out):"Нет результата"));
      }
      if(p.state==="output-error")row.result.push(p.errorText);
      if(p.state==="output-denied")row.result.push("Отклонено человеком");
    }
  }
  if(error)records.at(-1)?.result.push(error);
  const escape=(s:string)=>s.replaceAll("|","\\|").replace(/\s+/g," ").replaceAll("<","&lt;");
  const lines=records.map(r=>[r.request,"Указать",r.calls.join(", ")||"Нет вызовов",r.result.join(" / ")||"Нет ответа","Оценить"].map(escape).join(" | "));
  const file=new Blob([["# Проверка · "+model,new Date().toISOString(),"","Запрос | Ожидание | Вызовы | Результат | Вывод","---|---|---|---|---",...lines].join("\n")],{type:"text/markdown;charset=utf-8"});
  const link=document.createElement("a");
  link.href=URL.createObjectURL(file);
  link.download="chat-journal.md";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}
