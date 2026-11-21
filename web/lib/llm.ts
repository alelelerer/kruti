import "server-only";
import {probeModel,rejectedKey,accessError} from "./model-probe";
import {createOpenAICompatible} from "@ai-sdk/openai-compatible";
import {ollama} from "ai-sdk-ollama";
import {checkFreeModel,cloudRuURL} from "./cloud-price";

const cloud=process.env.LLM_PROVIDER==="openai-compatible";
const model=process.env.LLM_MODEL||"qwen3:4b-instruct";
const base=process.env.LLM_BASE_URL?.replace(/\/$/,"");
const key=process.env.LLM_API_KEY?.trim();
export const isCloudRu=cloud && base===cloudRuURL;
export const missingCloudKey=isCloudRu && !key;
export const keyHelp="Для GigaChat нужен ключ Cloud.ru. Запустите CloudKey.bat в папке Kruti.";

class ModelError extends Error {}

export function modelError(e:unknown) {
  if(e instanceof ModelError) return e.message;
  const status=(e as {statusCode?:number}|null)?.statusCode;
  if(status===401||status===403) return "Доступ к модели отклонён. Проверьте ключ и права на модель.";
  if(status===429) return "Превышен лимит запросов модели. Повторите позже.";
  return cloud ? "Не удалось получить ответ облачной модели. Проверьте подключение и ключ API."
               : "Модель недоступна. Проверьте запуск Ollama и имя модели.";
}

const freeOnly:typeof fetch=async (input,init)=>{
  const warning=await checkFreeModel(model);
  if(warning) throw new ModelError(warning);
  const response=await fetch(input,{...init,redirect:"error",cache:"no-store"});
  if(await rejectedKey(response))return Response.json({error:{message:accessError}},{status:401});
  return response;
};

export function chatModel(){
  if(!cloud) return ollama(model);
  if(missingCloudKey) throw new ModelError(keyHelp);
  if(!base||!key||!process.env.LLM_MODEL) throw new ModelError("Проверьте параметры модели");
  return createOpenAICompatible({name:"cloud",baseURL:base,apiKey:key,
    fetch:isCloudRu?freeOnly:undefined}).chatModel(model);
}
export async function modelStatus(){
  if(missingCloudKey) return "GigaChat · нужен ключ Cloud.ru";
  if(cloud && (!key||!base||!process.env.LLM_MODEL)) return "Проверьте настройки облака";
  if(isCloudRu){
    const warning=await checkFreeModel(model);
    if(warning)return warning;
  }
  return probeModel({cloud,model,base,key});
}
