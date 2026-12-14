const path=require("node:path");
const fs=require("node:fs");
const {randomBytes}=require("node:crypto");
const server=path.join(__dirname,"mcp-server",".env");
const web=path.join(__dirname,"web",".env.local");
const read=p=>fs.existsSync(p)?fs.readFileSync(p,"utf8"):"";
const tokenOf=p=>read(p).match(/^MCP_TOKEN=([A-Za-z0-9_-]{32,})\s*$/m)?.[1];
const token=tokenOf(server)||tokenOf(web)||randomBytes(32).toString("hex");
for(const file of [server,web]){
  if(fs.existsSync(file)){
    if(tokenOf(file)!==token)throw Error("Проверьте MCP_TOKEN в обоих файлах. Текущая конфигурация сохранена.");
    continue;
  }
  const example=read(path.join(path.dirname(file),".env.example"));
  fs.writeFileSync(file,example.replace("replace-with-random-token",token),{flag:"wx",mode:0o600});
}
console.log("Настройки готовы.");
