"use client";
import {useState,useRef} from "react";
import {checkAssistant} from "./actions";

export default function Services({dataError}:{dataError:string|null}){
  const [status,setStatus]=useState<string>();
  const running=useRef(false);
  async function check(){
    if(running.current)return;
    running.current=true;
    setStatus(undefined);
    try{
      const error=await checkAssistant();
      setStatus(error||"Ассистент ответил на проверочный запрос.");
    }catch{setStatus("Не удалось проверить ассистента. Повторите попытку.")}
    finally{running.current=false}
  }
  return <details className="small" onToggle={e=>{if(e.currentTarget.open)void check()}}>
    <summary className="cursor-pointer">Состояние сервисов</summary>
    <div className="mt-3 space-y-2">
      <p>{dataError||"Данные проката доступны"}</p>
      <p role="status">{status||"Проверяю доступ к модели…"}</p>
      <button className="link" disabled={!status} onClick={check}>Проверить ещё раз</button>
    </div>
  </details>;
}
