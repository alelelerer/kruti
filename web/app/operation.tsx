"use client";
import {useRef,useState} from "react";
import {useRouter} from "next/navigation";
import {execute} from "./actions";
import {needsApproval,writes,type Result,type Write} from "@/types";

const labels:Record<string,string>={vehicle_id:"Транспорт №",rental_id:"Аренда №",customer:"Клиент",minutes:"Минуты",issue:"Поломка"};
export default function Operation({name,children}:{name:Write|"weather";children:React.ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [confirm,setConfirm]=useState<FormData|null>(null);
  const [pending,setPending]=useState(false);
  const [result,setResult]=useState<Result>({});
  const router=useRouter();
  const title=needsApproval(name)?writes[name]:"Узнать погоду";
  async function submit(data:FormData){
    setPending(true);
    setResult({});
    try{
      const answer=await execute(name,data);
      setResult(answer);
      if(!answer.error && name==="start_rental"){
        const id=answer.text?.match(/№(\d+)/)?.[1];
        router.push(id?"/rentals/"+id:"/rentals");
      }
    }catch{setResult({error:"Связь прервана. Проверьте журнал перед повтором."})}
    finally{setPending(false)}
  }
  return <div className="stack">
    {result.error&&<p role="alert" className="error whitespace-pre-wrap">{result.error}</p>}
    {result.text&&<p role="status" className="success">{result.text}</p>}
    <form className="stack" onSubmit={e=>{
      e.preventDefault();
      const data=new FormData(e.currentTarget);
      if(!needsApproval(name)){void submit(data);return}
      setConfirm(data);dialog.current?.showModal();
    }}>
      {children}
      <button disabled={pending} className={"btn "+(name==="start_rental"?"":name==="report_breakdown"?"warn":"light")}>{pending?"Выполняется…":title}</button>
    </form>
    <dialog ref={dialog} onClose={()=>setConfirm(null)}>
      <div className="stack"><h2>{title}?</h2>
        {confirm&&Array.from(confirm.entries()).map(([k,v])=><div key={k} className="row"><span>{labels[k]||k}</span><b>{String(v)}</b></div>)}
        {name==="return_rental"&&<p>Аренда закроется окончательно. Сумма будет рассчитана на момент возврата.</p>}
        <div className="row"><button className="btn light" onClick={()=>dialog.current?.close()}>Отменить</button>
          <button className="btn" disabled={pending} onClick={()=>{
            if(!confirm)return;
            confirm.set("confirmed","yes");dialog.current?.close();void submit(confirm);
          }}>Выполнить</button></div>
      </div>
    </dialog>
  </div>;
}
