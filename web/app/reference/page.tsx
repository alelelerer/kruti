import {Bike,MapPin,Zap} from "lucide-react";
import Link from "next/link";
import {safe,reference} from "@/lib/mcp";
import Operation from "@/app/operation";
export default async function Page({searchParams}:{searchParams:Promise<{view?:string}>}){
  const service=(await searchParams).view==="service";
  const {data,error}=await safe(reference());
  if(!data)return <p className="error">{error}</p>;
  return <div className="stack"><div className="row"><h1>Парк и тарифы</h1><div className="switcher">
      <Link aria-current={!service?"page":undefined} href="/reference">Обзор</Link>
      <Link aria-current={service?"page":undefined} href="/reference?view=service">Обслуживание</Link>
    </div></div>
    {!service&&<>
    <div className="grid gap-4 sm:grid-cols-2">{data.rates.map(r=>
      <section key={r.kind} className="row"><h3 className="flex items-center gap-2">{r.kind==="bike"?<Bike/>:<Zap/>}{r.title}</h3>
        <b>{r.price} ₽/мин · {r.price*60} ₽/ч</b></section>)}</div>
    <p className="muted">Оплата за каждую начатую минуту. Минимальный срок аренды составляет одну минуту.</p></>}
    {service&&<p className="muted">Оператор может отметить поломку при осмотре или по сообщению клиента. Передать транспорт в ремонт можно после возврата.</p>}
    {data.points.map(p=><section key={p.id} id={"point-"+p.id}>
      <div className="row mb-2"><h2>№{p.id} · {p.name}</h2><span className="pill">Свободно {p.free} из {p.size}</span></div>
      <div className="row mb-3"><span className="muted flex items-center gap-1"><MapPin size={16}/>{p.address}</span>
        {!service&&<Operation name="weather"><input name="point_id" type="hidden" value={p.id}/></Operation>}</div>
      <p className="small">Доступно велосипедов · {p.bikes}　 Самокатов · {p.scooters}</p>
      {data.fleet.filter(v=>v.point===p.id).map(v=>!service?<div key={v.id} className="row tile"><b>{v.title} №{v.id}</b><div className="flex gap-2 flex-wrap">{v.rental&&<Link className="pill gray" href={"/rentals/"+v.rental}>В аренде №{v.rental}</Link>}{v.available?<span className="pill">Свободен</span>:v.state!=="ok"&&<span className="pill orange">{v.state==="repair"?"В ремонте":"Неисправен"}</span>}</div></div>:<details key={v.id} className="tile">
        <summary className="cursor-pointer"><b>{v.title} №{v.id}</b>　<span className={v.available?"pill":v.state==="ok"?"pill gray":"pill orange"}>
          {v.available?"Свободен":v.state==="repair"?"В ремонте":v.state==="broken"?"Поломка":"В аренде"}</span></summary>
        <div className="stack mt-4">
          {v.rental&&<Link className="link" href={"/rentals/"+v.rental}>Аренда №{v.rental} →</Link>}
          {v.issue&&<p className="error">{v.issue}</p>}
          {v.rental&&v.state==="broken"?<p>Для ремонта сначала оформите возврат.</p>:
            <Operation name={v.state==="ok"?"report_breakdown":v.state==="broken"?"send_to_repair":"complete_repair"}>
              <input type="hidden" name="vehicle_id" value={v.id}/>
              {v.state==="ok"&&<label>Описание поломки<input required name="issue" maxLength={180}/></label>}
            </Operation>}
        </div>
      </details>)}
    </section>)}
  </div>;
}
