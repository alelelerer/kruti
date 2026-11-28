"use client";
import {useState} from "react";
import type {Reference} from "@/types";
import Operation from "@/app/operation";
export default function Issue({data,initial}:{data:Reference;initial:number}){
  const [point,setPoint]=useState(data.fleet.find(v=>v.id===initial&&v.available)?.point??data.points.find(p=>p.free)?.id??1);
  const [id,setId]=useState(initial||0);
  const [minutes,setMinutes]=useState("60");
  const options=data.fleet.filter(v=>v.point===point&&v.available);
  const selected=options.find(v=>v.id===id)||options[0];
  return <section className="stack">
    <label>Точка выдачи<select value={point} onChange={e=>setPoint(+e.target.value)}>
      {data.points.map(p=><option key={p.id} value={p.id}>{p.name} · свободно {p.free}</option>)}
    </select></label>
    {selected?<Operation name="start_rental">
      <label>Транспорт<select name="vehicle_id" value={selected.id} onChange={e=>setId(+e.target.value)}>
        {options.map(v=><option key={v.id} value={v.id}>{v.title} №{v.id} · {v.price} ₽/мин</option>)}
      </select></label>
      <label>Имя клиента<input name="customer" required maxLength={80} placeholder="Имя и фамилия"/></label>
      <label>Плановая длительность, мин<input name="minutes" type="number" min="1" max="1440" required value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>
      <div className="success"><div className="row"><span>По плану</span><h2>{selected.price*Number(minutes)} ₽</h2></div>
        <p className="small mt-2">При возврате оплачивается фактическое время с округлением вверх до минуты.</p></div>
    </Operation>:<p>На этой точке нет свободного транспорта.</p>}
  </section>;
}
