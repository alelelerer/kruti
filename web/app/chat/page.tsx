import {safe,presets} from "@/lib/mcp";
import {missingCloudKey} from "@/lib/llm";
import Chat from "./chat";
export default async function Page(){
  const {data,error}=await safe(presets());
  return <div className="stack max-w-3xl mx-auto">
    <h1>Ассистент проката</h1>
    {missingCloudKey&&<p className="error">Чат пока не настроен. Откройте CloudKey.bat в папке проекта и добавьте ключ.</p>}
    {error&&<p className="error">{error}</p>}
    <Chat model={process.env.LLM_MODEL||"qwen3:4b-instruct"} presets={data||[]}/>
  </div>;
}
