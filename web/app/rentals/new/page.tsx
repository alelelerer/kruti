import {safe,reference} from "@/lib/mcp";
import Issue from "./issue";
export default async function Page({searchParams}:{searchParams:Promise<{vehicle?:string}>}){
  const vehicle=Number((await searchParams).vehicle);
  const {data,error}=await safe(reference());
  return <div className="stack max-w-2xl mx-auto"><h1>Новая аренда</h1>
    {data&&vehicle&&!data.fleet.some(v=>v.id===vehicle&&v.available)?<p className="error">Этот номер уже недоступен. Выберите другой транспорт.</p>:null}
    {data?<Issue data={data} initial={vehicle}/>:<p className="error">{error}</p>}</div>;
}
