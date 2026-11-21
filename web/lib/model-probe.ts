type Settings={model:string;cloud:boolean;base?:string;key?:string};

export const accessError="Доступ отклонён. Проверьте ключ и права на модель.";

// Cloud.ru также возвращает 400 при неверном формате Key Secret.
export async function rejectedKey(response:Response) {
  if(response.status===401||response.status===403)return true;
  if(response.status!==400)return false;
  const body=await response.clone().json().catch(()=>null);
  return /invalid api key|invalid token|incorrect api key/i.test(body?.message||body?.error?.message||"");
}

export async function probeModel({model,cloud,base,key}:Settings,request:typeof fetch=fetch){
  const offline="Модель недоступна. Проверьте подключение и повторите попытку.";
  if(cloud&&!key)return "Ключ доступа к модели не задан.";
  if(cloud&&!base)return "Адрес модели не задан.";
  try{
    const response=await request(cloud?base+"/chat/completions":"http://127.0.0.1:11434/api/chat",{
      method:"POST",cache:"no-store",redirect:"error",signal:AbortSignal.timeout(cloud?15000:45000),
      headers:{"Content-Type":"application/json",...(cloud?{Authorization:"Bearer "+key}:{})},
      body:JSON.stringify({model,stream:false,messages:[{role:"user",content:"Ответь только словом ОК."}],
        ...(cloud?{max_tokens:8}:{options:{num_predict:8}})}),
    });
    if(await rejectedKey(response))return accessError;
    if(response.status===429)return "Лимит запросов исчерпан. Повторите проверку позже.";
    if(response.status===404)return "Модель не найдена. Проверьте её название и адрес.";
    if(!response.ok)return offline;
    const data=await response.json();
    const text=cloud?data?.choices?.[0]?.message?.content:data?.message?.content;
    return !data?.error&&typeof text==="string"&&text.trim()?null:"Модель не вернула текст. Повторите проверку.";
  }catch(error){
    return error instanceof Error&&error.name==="TimeoutError"?"Модель не ответила вовремя. Повторите проверку.":offline;
  }
}
