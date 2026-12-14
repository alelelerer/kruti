const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline/promises");
const {Writable} = require("node:stream");

async function configureKey() {
  const file = path.join(__dirname, "web", ".env.local");
  const previous = fs.readFileSync(file, "utf8");
  if (!/^LLM_BASE_URL=https:\/\/foundation-models\.api\.cloud\.ru\/v1\r?$/m.test(previous)
      || !/^LLM_PROVIDER=openai-compatible\r?$/m.test(previous)
      || !/^LLM_API_KEY=/m.test(previous)) {
    console.error("Сначала выберите Cloud.ru в web/.env.local. Файл не изменён.");
    process.exitCode = 1;
    return;
  }
  console.log("Вставьте Key Secret из Cloud.ru и нажмите Enter. Ввод скрыт.");
  console.log("Пустая строка отменяет настройку.");
  const silent = new Writable({write(_chunk, _encoding, done) { done(); }});
  const input = readline.createInterface({input:process.stdin, output:silent, terminal:!!process.stdin.isTTY, historySize:0});
  let secret;
  try { secret = (await input.question("")).trim(); }
  finally { input.close(); }
  if (!secret) return;
  if (!/^[A-Za-z0-9._~+\/=:-]{12,4096}$/.test(secret)) {
    console.error("Не удалось распознать Key Secret. Скопируйте значение без кавычек и префикса Bearer.");
    process.exitCode = 1;
    return;
  }
  const updated = previous.replace(/^LLM_API_KEY=[^\r\n]*/m, () => "LLM_API_KEY=" + secret);
  fs.writeFileSync(file, updated, {encoding:"utf8", mode:0o600});
  console.log("Ключ сохранён локально. Обновите страницу чата. Если настройки не изменились, перезапустите Next.js.");
}

configureKey().catch(() => {
  console.error("Не удалось сохранить настройку. Проверьте доступ к web/.env.local.");
  process.exitCode = 1;
});
