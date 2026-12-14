const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const net = require("node:net");
const {spawn,spawnSync} = require("node:child_process");
const {setTimeout: delay} = require("node:timers/promises");

const local = path.join(__dirname, ".local");
const backend = path.join(__dirname, "mcp-server");
const web = path.join(__dirname, "web");
const python = path.join(backend, ".venv", "Scripts", "python.exe");
const uv = path.join(local, "uv-0.9.11.data", "scripts", "uv.exe");
const npm = path.join(path.dirname(process.execPath),"node_modules","npm","bin","npm-cli.js");
const next = path.join(web,"node_modules","next","dist","bin","next");
const env = {...process.env, UV_PYTHON_INSTALL_DIR:path.join(local,"python"),
  UV_CACHE_DIR:path.join(local,"uv-cache"), UV_PYTHON_PREFERENCE:"only-managed",
  npm_config_cache:path.join(local,"npm"), PYTHONUTF8:"1", NEXT_TELEMETRY_DISABLED:"1"};
const children = [];
function run(program,args,cwd=__dirname){
  const result=spawnSync(program,args,{cwd,env,stdio:"inherit"});
  if(result.error)throw result.error;
  if(result.status!==0)throw Error("Ошибка установки: "+path.basename(program));
}
function hash(content){return crypto.createHash("sha256").update(content).digest("hex")}
async function prepare(){
  console.log("[2/4] Python 3.14 и сервер проката");
  if(!fs.existsSync(uv)){
    const response=await fetch("https://files.pythonhosted.org/packages/2c/2f/d51c02627de68a7ca5b82f0a5d61d753beee3fe696366d1a1c5d5e40cd58/uv-0.9.11-py3-none-win_amd64.whl",{signal:AbortSignal.timeout(180000)});
    if(!response.ok)throw Error("Загрузка uv: HTTP "+response.status);
    const data=Buffer.from(await response.arrayBuffer());
    if(hash(data)!=="c65a024ad98547e32168f3a52360fe73ff39cd609a8fb9dd2509aac91483cfc8")throw Error("Повреждён архив uv.");
    const file=path.join(local,"uv.whl");
    fs.writeFileSync(file,data);
    run("tar.exe",["-xf",file,"-C",local,"uv-0.9.11.data/scripts/uv.exe"]);
    fs.unlinkSync(file);
  }
  const pyStamp=path.join(local,"python.ready");
  const pyId=__dirname+hash(fs.readFileSync(path.join(backend,"requirements.txt")));
  const moved=!fs.existsSync(python)||spawnSync(python,["-c","import sys; assert sys.version_info[:2]==(3,14)"],{env}).status!==0;
  if(moved){
    run(uv,["venv","--python","3.14","--allow-existing",".venv"],backend);
  }
  if(moved||!fs.existsSync(pyStamp)||fs.readFileSync(pyStamp,"utf8")!==pyId){
    run(uv,["pip","install","--python",python,"-r","requirements.txt"],backend);
    fs.writeFileSync(pyStamp,pyId);
  }
  console.log("[3/4] Зависимости веб-приложения");
  const lock=hash(fs.readFileSync(path.join(web,"package-lock.json")));
  const stamp=path.join(local,"web.ready");
  if(!fs.existsSync(next)||!fs.existsSync(stamp)||fs.readFileSync(stamp,"utf8")!==lock){
    run(process.execPath,[npm,"ci","--include=dev","--no-audit","--no-fund"],web);
    fs.writeFileSync(stamp,lock);
  }
  require("./configure.cjs");
}
function free(port){
  return new Promise((resolve,reject)=>{
    const socket=net.createServer();
    socket.once("error",reject);
    socket.listen(port,"127.0.0.1",()=>socket.close(resolve));
  });
}
let stopping=false;
function stop(code){
  if(stopping)return;
  stopping=true;
  for(const child of children)if(child.exitCode===null)child.kill();
  process.exitCode=code;
}
function service(exe,args,cwd,extra={}){
  const child=spawn(exe,args,{cwd,env:{...env,...extra},stdio:"inherit"});
  children.push(child);
  child.on("error",e=>{console.error(e.message);stop(1)});
  child.on("exit",()=>{if(!stopping)stop(1)});
}
async function waitReady(url,status){
  for(let i=0;i<120&&!stopping;i++){
    try{
      const response=await fetch(url,{method:status===401?"POST":"GET",signal:AbortSignal.timeout(15000)});
      await response.body?.cancel();
      if(response.status===status)return;
      throw Error("HTTP "+response.status);
    }catch{await delay(500)}
  }
  throw Error("Служба не запустилась: "+url);
}
async function start(){
  const port=Number(process.env.KRUTI_WEB_PORT||3000);
  const api=Number(process.env.KRUTI_MCP_PORT||8001);
  for(const p of [api,port])try{await free(p)}catch{throw Error("Порт "+p+" занят. Проверьте, не запущена ли уже другая копия проката.")}
  await prepare();
  console.log("[4/4] Запускаю прокат. Оставьте это окно открытым.");
  const mcp="http://127.0.0.1:"+api+"/mcp";
  const url="http://127.0.0.1:"+port;
  service(python,["server.py"],backend,{KRUTI_MCP_PORT:String(api)});
  await waitReady(mcp,401);
  service(process.execPath,[next,"dev","--hostname","127.0.0.1","--port",String(port)],web,{MCP_URL:mcp});
  await waitReady(url,200);
  console.log("Прокат работает: "+url+"   Для остановки нажмите Ctrl+C.");
  if(process.env.KRUTI_NO_BROWSER!=="1"){
    spawn("explorer.exe",[url],{stdio:"ignore",windowsHide:true}).on("error",()=>console.log("Откройте в браузере "+url)).unref();
  }
}
process.on("SIGINT",()=>stop(0));
process.on("SIGTERM",()=>stop(0));
start().catch(e=>{console.error(e.message,e.cause?.code||"");stop(1)});
