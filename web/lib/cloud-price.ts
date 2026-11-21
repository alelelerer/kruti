export const cloudRuURL = "https://foundation-models.api.cloud.ru/v1";

type Catalogue = {
  data?: Array<{
    id: string;
    metadata?: {prompt_tokens_cost?: number; generated_tokens_cost?: number};
  }>;
};

// Preview может закончиться. Отсутствие цены также запрещает запрос.
export async function checkFreeModel(model: string, request: typeof fetch = fetch) {
  const unavailable = "Не удалось проверить тариф Cloud.ru. Запрос к модели остановлен.";
  try {
    const r = await request(cloudRuURL + "/models", {
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000),
    });
    if (!r.ok) return unavailable;
    const list: Catalogue = await r.json();
    const rate = list.data?.find(entry => entry.id === model)?.metadata;
    if (rate?.prompt_tokens_cost !== 0 || rate.generated_tokens_cost !== 0)
      return "Для этой модели Cloud.ru не подтверждён бесплатный тариф. Запрос остановлен.";
    return null;
  } catch {
    return unavailable;
  }
}
