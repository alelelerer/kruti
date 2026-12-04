import {getToolName,isToolUIPart,type UIMessage} from "ai";
import {outputText,type ToolOutput} from "@/types";
import Link from "next/link";

// Only replace the standard one-hour shortcut. Free-form questions keep the full answer.
export function availabilityCard(question:UIMessage|undefined,answer:UIMessage){
  if(question?.role!=="user"||answer.role!=="assistant")return null;
  const text=question.parts.find(p=>p.type==="text")?.text;
  const point=text?.match(/^Что свободно на точке №(\d+) и сколько стоит час проката\?$/)?.[1];
  if(!point)return null;
  const tools=answer.parts.filter(isToolUIPart);
  const tool=tools[0];
  if(tools.length!==1||tool.state!=="output-available"||getToolName(tool)!=="availability")return null;
  const output=tool.output as ToolOutput;
  if(!output||output.isError)return null;
  const [head,...lines]=outputText(output).trim().split(/\r?\n/);
  const place=head.match(/^Точка №(\d+) (.+)\. Свободно (\d+) из (\d+)\.$/);
  if(!place||place[1]!==point||lines.length!==2)return null;
  const rows=lines.map(l=>l.match(/^(Велосипед|Самокат), \d+ ₽\/мин, за 60 мин (\d+) ₽\. Свободно (\d+): (.+)\.$/));
  if(rows.some(r=>!r))return null;
  return <div className="availability">
    <div className="row"><h3>{place[2]}</h3><span className="pill">Свободно {place[3]} из {place[4]}</span></div>
    {rows.map(r=>r&&<div className="tile" key={r[1]}>
      <div className="row"><b>{r[1]==="Велосипед"?"Велосипеды":"Самокаты"} · {r[3]}</b><span>{r[2]} ₽ за час</span></div>
      {r[3]==="0"?<small>Сейчас все заняты или на обслуживании.</small>:
        <div className="flex flex-wrap gap-2 mt-2">{r[4].split(", ").map(id=>
          <Link className="pill" href={"/rentals/new?vehicle="+id} key={id}>№{id} ↗</Link>)}</div>}
    </div>)}
    {place[3]!=="0"&&<small className="block mt-4">Выберите номер, чтобы оформить аренду.</small>}
  </div>;
}
