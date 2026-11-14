import Link from "next/link";
import {Bike,ArrowUpRight,MapPin,Wrench,ClipboardList,MessagesSquare} from "lucide-react";
import {reference,safe,rentals} from "@/lib/mcp";
import Services from "./services";

export default async function Overview(){
  const [ref,history]=await Promise.all([safe(reference()),safe(rentals())]);
  const fleet=ref.data?.fleet||[];
  const active=history.data?.filter(r=>!r.ended);
  return <div className="stack">
    <div className="row mb-2"><h1>Обзор проката</h1><span className="flex items-center gap-1 muted"><MapPin size={16}/>Омск</span></div>
    <div className="grid gap-4 md:grid-cols-[1.65fr_1fr]">
      <section className="hero stack"><Bike strokeWidth={1}/><h3>Свободно сейчас</h3>
        <div><strong>{ref.data?fleet.filter(v=>v.available).length:"—"}</strong> {ref.data&&"из "+fleet.length}</div>
        <div className="relative flex gap-5 flex-wrap">{ref.data?.rates.map(rate=><span key={rate.kind}>{rate.kind==="bike"?"Велосипеды":"Самокаты"} · {fleet.filter(v=>v.available&&v.kind===rate.kind).length}</span>)}</div>
      </section>
      <section className="shift">
        <Link href="/rentals"><ClipboardList size={19}/>В аренде<b>{ref.data?fleet.filter(v=>v.rental).length:"?"}</b></Link>
        <Link href="/reference?view=service"><Wrench size={19}/>Требуют ремонта<b>{ref.data?fleet.filter(v=>v.state==="broken").length:"?"}</b></Link>
        <Link href="/chat"><MessagesSquare size={19}/>Спросить ассистента<ArrowUpRight size={17}/></Link>
      </section>
    </div>
    {ref.error&&<p className="error">{ref.error}</p>}
    <div className="row mt-4"><h2>Точки выдачи</h2><Link className="link" href="/reference">Парк и тарифы →</Link></div>
    <div className="grid gap-4 md:grid-cols-3">{ref.data?.points.map(p=>
      <Link key={p.id} href={"/reference#point-"+p.id} className="box stack hover:border-emerald-500">
        <div className="row"><h3>{p.name}</h3><span className="pill">{p.free} из {p.size}</span></div>
        <div className="bar"><div style={{width:100*p.free/(p.size||1)+"%"}}/></div>
        <div className="small row"><span>Велосипеды · {p.bikes}</span><span>Самокаты · {p.scooters}</span></div>
      </Link>)}</div>
    <section><div className="row"><h2>В аренде</h2><Link href="/rentals" className="link">Весь журнал →</Link></div>
      {history.error&&history.error===ref.error?null:history.error?<p className="error mt-4">{history.error}</p>:active?.length?active.slice(0,5).map(r=>
        <Link key={r.id} className="row tile" href={"/rentals/"+r.id}><b>№{r.id} · {r.customer}</b><span>{r.title} №{r.vehicle}</span><span>{r.amount} ₽ →</span></Link>):
        <p className="muted mt-4">Сейчас нет открытых аренд. Для выдачи выберите «Новая аренда».</p>}
    </section>
    <Services dataError={ref.error||history.error}/>
  </div>;
}
