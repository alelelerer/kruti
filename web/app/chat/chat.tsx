"use client";
import {useChat} from "@ai-sdk/react";
import {lastAssistantMessageIsCompleteWithApprovalResponses,isToolUIPart,getToolName} from "ai";
import {useEffect,useRef,useState} from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {Send,LoaderCircle,Bike,CloudSun,ClipboardList,Check,MessagesSquare,Plus,Download,ChevronDown} from "lucide-react";
import {exportChat} from "./export";
import {availabilityCard} from "./availability";
import {fill,presetOptions} from "@/app/actions";
import {outputText,needsApproval,writes,type Preset,type ToolOutput} from "@/types";

const titles:Record<string,string>={weather:"Погода",availability:"Наличие и цены",rental_info:"Данные аренды"};
const labels:Record<string,string>={vehicle_id:"Транспорт №",rental_id:"Аренда №",customer:"Клиент",issue:"Поломка",point_id:"Точка №",minutes:"Минуты"};
const icons:Record<string,typeof Bike>={weather:CloudSun,riding_weather:CloudSun,receipt:ClipboardList,free_at:Bike};

export default function Chat({presets,model}:{presets:Preset[];model:string}){
  const {messages,sendMessage,status,error,addToolApprovalResponse,setMessages,clearError,stop}=useChat({
    sendAutomaticallyWhen:lastAssistantMessageIsCompleteWithApprovalResponses,
  });
  const [text,setText]=useState("");
  const [chosen,setChosen]=useState<Preset>();
  const [value,setValue]=useState("");
  const [warning,setWarning]=useState("");
  const [loading,setLoading]=useState(false);
  const [options,setOptions]=useState<{value:string;label:string}[]>([]);
  const [lastPoint,setLastPoint]=useState("");
  async function choose(p:Preset){
    if(chosen?.name===p.name){setChosen(undefined);return}
    setWarning("");setLoading(true);setChosen(p);setOptions([]);setValue("");
    try{
      const {items,error}=await presetOptions(p.field);
      setOptions(items);
      setValue(p.field==="point"&&items.some(o=>o.value===lastPoint)?lastPoint:items[0]?.value||"");
      if(error)setWarning(error);
    }catch{setWarning("Не удалось загрузить список. Попробуйте ещё раз.")}
    finally{setLoading(false)}
  }
  const feed=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(feed.current)feed.current.scrollTop=feed.current.scrollHeight;
  },[messages,status]);
  const busy=status==="submitted"||status==="streaming"||loading;
  const waiting=messages.at(-1)?.parts.some(p=>isToolUIPart(p)&&p.state==="approval-requested");
  const disabled=busy||waiting;
  function send(input:string){
    if(!input.trim()||disabled)return;
    setWarning("");setText("");setChosen(undefined);setValue("");
    void sendMessage({text:input.trim()});
  }
  return <section className="stack conversation">
    <div className="row tools">
      <button className="link" disabled={busy||!messages.length} onClick={()=>{setMessages([]);clearError();setWarning("");setChosen(undefined);setText("")}}><Plus size={16}/>Новый разговор</button>
      {messages.length>0&&<button className="link" disabled={busy} onClick={()=>exportChat(messages,model,error?.message)}><Download size={15}/>Скачать журнал</button>}
    </div>
    <div ref={feed} aria-live="polite" className="feed">
      {!messages.length&&<div className="welcome">
        <MessagesSquare size={34} strokeWidth={1.6}/><h2>Чем помочь на смене?</h2>
        <p>Выберите вопрос ниже или напишите свой.</p></div>}
      {messages.map((m,index)=>{
        const card=availabilityCard(messages[index-1],m);
        return <div key={m.id} className={m.role==="user"?"ml-auto w-fit max-w-[92%] bg-emerald-900 text-white rounded-2xl p-3":"space-y-2"}>
        {m.parts.map((part,i)=>{
          if(card&&part.type==="text")return null;
          if(part.type==="text")return m.role==="user"?<p className="whitespace-pre-wrap wrap-anywhere" key={i}>{part.text}</p>:
            <div className="reply" key={i}><Markdown skipHtml remarkPlugins={[remarkGfm]} disallowedElements={["img","a"]} unwrapDisallowed>{part.text}</Markdown></div>;
          if(!isToolUIPart(part))return null;
          const name=getToolName(part);
          const approval=part.state==="approval-requested"?part.approval:undefined;
          const denied=part.state==="output-denied"||(part.state==="approval-responded"&&!part.approval.approved);
          const output=part.state==="output-available"?part.output as ToolOutput|null:null;
          const failed=denied||part.state==="output-error"||output?.isError;
          const title=needsApproval(name)?writes[name]:titles[name]||"Запрос";
          const raw=part.state==="output-error"?part.errorText:output?outputText(output):"";
          const args=Object.entries((part.input||{}) as Record<string,unknown>);
          return <div key={i} className={approval?"confirm-call":failed?"failed-call":"call"}>
            {approval&&<div className="stack">
              <h3>{title}?</h3>
              {args.map(([k,v])=><div key={k} className="row"><span>{labels[k]||k}</span><b>{String(v)}</b></div>)}
              {name==="return_rental"&&<p>Аренда закроется. Сумма рассчитается на момент возврата.</p>}
              <div className="flex flex-wrap gap-2">
                <button className="btn" disabled={busy} onClick={()=>void addToolApprovalResponse({id:approval.id,approved:true})}>Выполнить</button>
                <button className="btn light" disabled={busy} onClick={()=>void addToolApprovalResponse({id:approval.id,approved:false})}>Отменить</button>
              </div></div>}
            {denied?<p>Вы отменили действие. Данные не изменились.</p>:failed&&<p role="alert" className="whitespace-pre-wrap">{raw||"Запрос отклонён"}</p>}
            <details>
              <summary>{output&&!failed&&<Check size={15}/>}{approval?"Подробности":title+" · "+(denied?"отменено":failed?"отказ":output?"готово":part.state==="approval-responded"?"подтверждено":"в процессе")}<ChevronDown size={14}/></summary>
              <div className="trace"><b>{name}</b>
                <pre>{JSON.stringify(part.input,null,2)}</pre>
                {raw&&!failed&&<p className="whitespace-pre-wrap">{raw}</p>}
              </div>
            </details>
          </div>;
        })}
        {card}
      </div>})}
    </div>
    {busy&&!loading&&<div className="row"><span className="flex items-center gap-2"><LoaderCircle size={16} className="animate-spin"/>Ожидание ответа…</span>
      {!loading&&<button className="link" onClick={()=>void stop()}>Остановить</button>}</div>}
    {(error||warning)&&<p role="alert" className="error">{warning||error?.message||"Модель недоступна"}</p>}
    <div className="quick">{presets.map(p=>{
      const Icon=icons[p.name]||MessagesSquare;
      return <button key={p.name} aria-pressed={p.name===chosen?.name} disabled={disabled} onClick={()=>void choose(p)}><Icon size={16}/>{p.title}</button>
    })}</div>
    {chosen&&<form className="picker" onSubmit={async e=>{
      e.preventDefault();if(!value||disabled)return;setLoading(true);
      try{
        const r=await fill(chosen.name,chosen.field,value);
        if(chosen.field==="point")setLastPoint(value);
        if(r.text)send(r.text);else setWarning(r.error||"Не удалось составить вопрос.");
      }catch{setWarning("Не удалось отправить вопрос.")}finally{setLoading(false)}
    }}>
      {options.length?<label>{chosen.field==="rental"?"Аренда":"Точка выдачи"}
        <select disabled={disabled} value={value} onChange={e=>setValue(e.target.value)}>
          {options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </label>:<p>{loading?"Загружаю список…":warning?"":chosen.field==="rental"?"В журнале пока нет аренд.":"Нет доступных точек."}</p>}
      <div className="flex gap-3 items-center">
        {options.length>0&&<button className="btn" disabled={disabled||!value}>Спросить</button>}
        <button type="button" className="link" disabled={loading} onClick={()=>setChosen(undefined)}>Закрыть</button>
      </div>
    </form>}
    <form className="flex gap-2" onSubmit={e=>{e.preventDefault();send(text)}}>
      <input aria-label="Сообщение" disabled={disabled} maxLength={1500} value={text} onChange={e=>setText(e.target.value)} placeholder={waiting?"Подтвердите действие":"Введите сообщение"}/>
      <button className="btn" aria-label="Отправить" disabled={disabled||!text.trim()}><Send size={19}/></button>
    </form>
    <small>При обновлении страницы переписка очистится.</small>
  </section>;
}
