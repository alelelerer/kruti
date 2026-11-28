import Link from "next/link";
import {safe,rentals} from "@/lib/mcp";
import {stamp} from "./time";
export default async function Page(){
  const {data,error}=await safe(rentals());
  return <div className="stack"><div className="row"><h1>Журнал аренд</h1><span className="muted">До 100 записей · сначала открытые</span></div>
    {error&&<p className="error">{error}</p>}
    {data?.length===0&&<section className="stack"><h2>Пока нет аренд</h2><Link className="link" href="/rentals/new">Оформить первую выдачу →</Link></section>}
    {data?.map(r=><Link className="box row hover:border-emerald-500" key={r.id} href={"/rentals/"+r.id}>
      <div className="sm:w-1/3"><h3>№{r.id} · {r.customer}</h3><small>{stamp(r.started)} · {r.station}</small></div>
      <span>{r.title} №{r.vehicle}</span>
      <span className={r.ended?"pill gray":"pill"}>{r.ended?"Закрыта":"В аренде"}</span><b>{r.amount} ₽ →</b>
    </Link>)}
  </div>;
}
