import Link from "next/link";
import {card,safe} from "@/lib/mcp";
import Operation from "@/app/operation";
import {stamp} from "../time";
export default async function Page({params}:{params:Promise<{id:string}>}){
  const {id}=await params;
  if(!/^[1-9]\d{0,9}$/.test(id))return <p className="error">Некорректный номер аренды.</p>;
  const {data:r,error}=await safe(card(+id));
  if(!r)return <p className="error">{error}</p>;
  const hidden=<input type="hidden" name="rental_id" value={id}/>;
  return <div className="stack max-w-3xl mx-auto">
    <Link className="link" href="/rentals">← Все аренды</Link>
    <div className="row"><h1>Аренда №{id}</h1><span className={r.ended?"pill gray":"pill"}>{r.ended?"Закрыта":"В аренде"}</span></div>
    <section className="stack">
      <div className="row"><h2>{r.customer}</h2><b>{r.title} №{r.vehicle}</b></div>
      <div className="row">Пункт проката<b>{r.station}</b></div>
      <div className="row">Выдано, Омск<b>{stamp(r.started)}</b></div>
      <div className="row">По плану · {r.minutes} мин<b>{stamp(r.due)}</b></div>
      {r.ended&&<div className="row">Возвращено<b>{stamp(r.ended)}</b></div>}
      <div className="success row">{r.ended?"К оплате":"На момент обновления"} · {r.price} ₽/мин<h2>{r.amount} ₽</h2></div>
      {!r.ended&&r.issue&&<p className="error">Поломка · {r.issue}</p>}
    </section>
    {!r.ended&&<section className="stack"><h2>Управление арендой</h2>
      {r.state==="ok"&&<Operation name="extend_rental">{hidden}<label>Добавить минут<input name="minutes" type="number" defaultValue="15" min="1" max="1440" required/></label></Operation>}
      <Operation name="return_rental">{hidden}</Operation>
      {r.state==="ok"&&<Operation name="report_breakdown"><input type="hidden" name="vehicle_id" value={r.vehicle}/><label>Что сломалось<input name="issue" maxLength={180} required/></label></Operation>}
    </section>}
    <Link href="/reference" className="link">Парк и ремонт →</Link>
  </div>;
}
