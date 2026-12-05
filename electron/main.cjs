const { app, BrowserWindow, ipcMain, shell, dialog } = require("electron");
const MicrosoftAuth = require("./microsoft-auth.cjs");
const ElyAuth = require("./ely-auth.cjs");
const path = require("node:path");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const crypto = require("node:crypto");
const { pipeline } = require("node:stream/promises");
const { Readable, Writable } = require("node:stream");
const { spawn, execFile } = require("node:child_process");
const { promisify } = require("node:util");
const extract = require("extract-zip");
const { autoUpdater } = require("electron-updater");
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = true;
autoUpdater.allowPrerelease = false;
const execFileAsync = promisify(execFile);
let mainWindow, activeInstall = false, runningGame = null, microsoftAuth = null, elyAuth = null;
const ROOT = "https://piston-meta.mojang.com/mc/game/version_manifest_v2.json";
function sendProgress(p){if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send("minecraft:progress",p)}
function sendUpdate(event,p={}){if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send("update:status",{event,...p})}
function updaterSupported(){return process.platform!=="linux"||Boolean(process.env.APPIMAGE)}
autoUpdater.on("checking-for-update",()=>sendUpdate("checking"));
autoUpdater.on("update-available",info=>sendUpdate("available",{version:info.version}));
autoUpdater.on("update-not-available",info=>sendUpdate("not-available",{version:info.version}));
autoUpdater.on("download-progress",p=>sendUpdate("download-progress",{percent:Math.round(p.percent),transferred:p.transferred,total:p.total}));
autoUpdater.on("update-downloaded",info=>sendUpdate("downloaded",{version:info.version}));
autoUpdater.on("error",error=>sendUpdate("error",{message:String(error.message||error)}));
function safeChild(base,child){const p=path.resolve(base,child);if(p!==base&&!p.startsWith(base+path.sep))throw new Error("Некорректный путь файла.");return p}
function assertVersionId(id){if(typeof id!=="string"||! /^[A-Za-z0-9._-]{1,80}$/.test(id)||id==="."||id==="..")throw new Error("Некорректный номер версии Minecraft.");return id}
async function hashFile(file){const h=crypto.createHash("sha1");await pipeline(fs.createReadStream(file),new Writable({write(c,e,cb){h.update(c);cb()}}));return h.digest("hex")}
async function downloadFile(url,dest,sha1){
 const parsed=new URL(url);
 if(parsed.protocol!=="https:")throw new Error("Разрешены только HTTPS-загрузки.");
 await fsp.mkdir(path.dirname(dest),{recursive:true});
 try{const s=await fsp.stat(dest);if(s.isFile()&&s.size>0&&(!sha1||await hashFile(dest)===sha1))return}catch{}
 const tmp=dest+"."+process.pid+"."+crypto.randomUUID()+".part";
 try{
  const response=await fetch(parsed,{signal:AbortSignal.timeout(120000),headers:{Accept:"*/*"}});
  if(!response.ok||!response.body)throw new Error("Загрузка не удалась: HTTP "+response.status+" — "+parsed.hostname);
  await pipeline(Readable.fromWeb(response.body),fs.createWriteStream(tmp,{flags:"wx"}));
  if(sha1&&await hashFile(tmp)!==String(sha1).toLowerCase())throw new Error("SHA-1 не совпадает: "+path.basename(dest));
  await fsp.rm(dest,{force:true});
  await fsp.rename(tmp,dest);
 }catch(error){
  await fsp.rm(tmp,{force:true}).catch(()=>{});
  if(error.name==="TimeoutError"||error.name==="AbortError")throw new Error("Истекло время ожидания загрузки: "+path.basename(dest));
  throw error;
 }
}
function osName(){return process.platform==="win32"?"windows":process.platform==="darwin"?"osx":"linux"}
function allowed(rules,features={}){if(!rules)return true;let ok=false;for(const r of rules){let match=!r.os||!r.os.name||r.os.name===osName();if(r.features)for(const [k,v] of Object.entries(r.features))if(features[k]!==v)match=false;if(match)ok=r.action==="allow"}return ok}
function offlineUuid(name){const b=crypto.createHash("md5").update("OfflinePlayer:"+name).digest();b[6]=(b[6]&15)|48;b[8]=(b[8]&63)|128;const h=b.toString("hex");return h.slice(0,8)+"-"+h.slice(8,12)+"-"+h.slice(12,16)+"-"+h.slice(16,20)+"-"+h.slice(20)}
function sub(s,v){return String(s).replace(/\$\{([^}]+)\}/g,(_,k)=>v[k]??"")}
function argValues(item,features,vars){if(typeof item==="string")return[sub(item,vars)];if(!allowed(item.rules,features))return[];const v=Array.isArray(item.value)?item.value:[item.value];return v.map(x=>sub(x,vars))}
async function metadataFor(id){
 const manifestResponse=await fetch(ROOT,{signal:AbortSignal.timeout(30000)});
 if(!manifestResponse.ok)throw new Error("Не удалось получить каталог Mojang: HTTP "+manifestResponse.status+".");
 const manifest=await manifestResponse.json();
 if(!Array.isArray(manifest.versions))throw new Error("Каталог Mojang имеет неизвестный формат.");
 const entry=manifest.versions.find(x=>x.id===id);
 if(!entry)throw new Error("Версия не найдена в каталоге Mojang.");
 const versionResponse=await fetch(entry.url,{signal:AbortSignal.timeout(30000)});
 if(!versionResponse.ok)throw new Error("Не удалось получить JSON версии: HTTP "+versionResponse.status+".");
 const metadata=await versionResponse.json();
 if(!metadata||metadata.id!==id||!metadata.downloads||!metadata.mainClass)throw new Error("Метаданные версии Minecraft неполные или повреждены.");
 return metadata;
}
const PROFILE_FILE=()=>path.join(app.getPath("userData"),"profiles.json");
const DEFAULT_PROFILE={id:"default",name:"Основной профиль",createdAt:"2026-01-01T00:00:00.000Z"};
async function readProfiles(){
 try{const parsed=JSON.parse(await fsp.readFile(PROFILE_FILE(),"utf8"));if(Array.isArray(parsed)&&parsed.some(p=>p.id==="default"))return parsed}catch{}
 await fsp.writeFile(PROFILE_FILE(),JSON.stringify([DEFAULT_PROFILE],null,2));
 const legacy=path.join(app.getPath("userData"),"minecraft"),target=profileGameDir("default");
 try{await fsp.access(path.join(legacy,"versions"));await fsp.mkdir(path.dirname(target),{recursive:true});await fsp.rename(legacy,target)}catch{}
 return [DEFAULT_PROFILE];
}
function profileGameDir(id){if(typeof id!=="string"||! /^[a-z0-9-]{1,40}$/.test(id))throw new Error("Некорректный профиль.");return path.join(app.getPath("userData"),"profiles",id,"minecraft")}
async function requireProfile(id){const profiles=await readProfiles();const p=profiles.find(x=>x.id===(id||"default"));if(!p)throw new Error("Профиль не найден. Обнови список профилей.");return p}
async function createProfile(name){
 const clean=String(name||"").trim().replace(/\s+/g," ").slice(0,32);
 if(clean.length<2)throw new Error("Название профиля должно содержать от 2 до 32 символов.");
 const profiles=await readProfiles();if(profiles.length>=12)throw new Error("Можно создать не более 12 профилей.");
 const id=crypto.randomUUID().slice(0,8),profile={id,name:clean,createdAt:new Date().toISOString()};
 profiles.push(profile);await fsp.writeFile(PROFILE_FILE(),JSON.stringify(profiles,null,2));
 await fsp.mkdir(profileGameDir(id),{recursive:true});return profile;
}
async function deleteProfile(id){
 if(id==="default")throw new Error("Основной профиль нельзя удалить.");
 const profiles=await readProfiles(),next=profiles.filter(p=>p.id!==id);
 if(next.length===profiles.length)throw new Error("Профиль не найден.");
 await fsp.writeFile(PROFILE_FILE(),JSON.stringify(next,null,2));
 await fsp.rm(path.join(app.getPath("userData"),"profiles",id),{recursive:true,force:true});return next;
}

async function modsDirectory(profileId){await requireProfile(profileId);const dir=path.join(profileGameDir(profileId),"mods");await fsp.mkdir(dir,{recursive:true});return dir}
async function listMods(profileId){
 const dir=await modsDirectory(profileId),entries=await fsp.readdir(dir,{withFileTypes:true}),mods=[];
 for(const entry of entries){if(!entry.isFile())continue;const lower=entry.name.toLowerCase();if(!lower.endsWith(".jar")&&!lower.endsWith(".jar.disabled"))continue;
  const stat=await fsp.stat(path.join(dir,entry.name));const disabled=lower.endsWith(".jar.disabled");
  mods.push({name:disabled?entry.name.slice(0,-9):entry.name,enabled:!disabled,size:stat.size});
 }
 return mods.sort((a,b)=>a.name.localeCompare(b.name));
}
async function importMods(profileId){
 const dir=await modsDirectory(profileId);
 const result=await dialog.showOpenDialog(mainWindow,{title:"Добавить Minecraft-моды",properties:["openFile","multiSelections"],filters:[{name:"Java mod files",extensions:["jar"]}]});
 if(result.canceled)return {mods:await listMods(profileId),added:0};
 let added=0;
 for(const source of result.filePaths){if(path.extname(source).toLowerCase()!==".jar")continue;
  const base=path.basename(source).replace(/[^a-zA-Z0-9._ -]/g,"_").slice(0,120);
  if(!base.toLowerCase().endsWith(".jar"))continue;
  let dest=path.join(dir,base),stem=base.slice(0,-4),n=1;
  while(true){try{await fsp.access(dest);dest=path.join(dir,stem+"-"+n+++".jar")}catch{break}}
  await fsp.copyFile(source,dest);added++;
 }
 return {mods:await listMods(profileId),added};
}
async function setModEnabled(profileId,name,enabled){
 const dir=await modsDirectory(profileId);
 if(typeof name!=="string"||path.basename(name)!==name||!name.toLowerCase().endsWith(".jar"))throw new Error("Некорректное имя мода.");
 const current=path.join(dir,name),disabled=path.join(dir,name+".disabled");
 if(enabled){try{await fsp.access(disabled);await fsp.rename(disabled,current)}catch(e){if(e.code!=="ENOENT")throw e}}
 else{try{await fsp.access(current);await fsp.rename(current,disabled)}catch(e){if(e.code!=="ENOENT")throw e}}
 return listMods(profileId);
}
async function removeMod(profileId,name){
 const dir=await modsDirectory(profileId);
 if(typeof name!=="string"||path.basename(name)!==name||!name.toLowerCase().endsWith(".jar"))throw new Error("Некорректное имя мода.");
 await fsp.rm(path.join(dir,name+".disabled"),{force:true});await fsp.rm(path.join(dir,name),{force:true});
 return listMods(profileId);
}


function mavenArtifactPath(name){
 const parts=String(name||"").split(":");if(parts.length<3)return null;
 const [group,artifact,version,classifier]=parts;
 return group.replace(/\./g,"/")+"/"+artifact+"/"+version+"/"+artifact+"-"+version+(classifier?"-"+classifier:"")+".jar";
}
async function downloadLoaderLibraries(libraries,game){
 const queue=[];
 for(const lib of libraries||[]){
  if(!allowed(lib.rules))continue;
  const artifact=lib.downloads?.artifact;
  if(artifact){queue.push({url:artifact.url,dest:safeChild(path.join(game,"libraries"),artifact.path),sha1:artifact.sha1});continue}
  const rel=mavenArtifactPath(lib.name);if(!rel)continue;
  const base=lib.url||"https://libraries.minecraft.net/";
  queue.push({url:new URL(rel,base.endsWith("/")?base:base+"/").toString(),dest:path.join(game,"libraries",rel)});
 }
 await Promise.all(queue.map(x=>downloadFile(x.url,x.dest,x.sha1)));
}
async function installLoader({profileId="default",minecraftVersion,loader,javaPath}){
 assertVersionId(minecraftVersion);
 if(!["fabric","quilt","forge"].includes(loader))throw new Error("Выбери Fabric, Quilt или Forge.");
 await requireProfile(profileId);
 const game=profileGameDir(profileId);
 await installVersion(minecraftVersion,profileId);
 let javaExecutable=String(javaPath||"java").trim()||"java";
 const javaCheck=await execFileAsync(javaExecutable,["-version"],{windowsHide:true}).catch(()=>null);
 if(loader==="forge"&&!javaCheck){const runtime=await installJavaForVersion(minecraftVersion);javaExecutable=runtime.path;}
 let loaderVersion,meta,versionId;
 if(loader==="fabric"||loader==="quilt"){
  const api=loader==="fabric"?"https://meta.fabricmc.net/v2/versions/loader/":"https://meta.quiltmc.org/v3/versions/loader/";
  const versionsResponse=await fetch(api+encodeURIComponent(minecraftVersion));
  if(!versionsResponse.ok)throw new Error(loader.toUpperCase()+" не поддерживает Minecraft "+minecraftVersion+".");
  const versions=await versionsResponse.json();if(!Array.isArray(versions)||!versions.length)throw new Error("Для этой версии не найден загрузчик "+loader+".");
  loaderVersion=versions.find(x=>x.loader?.stable!==false)?.loader?.version||versions[0].loader?.version;
  const profileUrl=loader==="fabric"
   ?"https://meta.fabricmc.net/v2/versions/loader/"+encodeURIComponent(minecraftVersion)+"/"+encodeURIComponent(loaderVersion)+"/profile/json"
   :"https://meta.quiltmc.org/v3/versions/loader/"+encodeURIComponent(minecraftVersion)+"/"+encodeURIComponent(loaderVersion)+"/profile/json";
  const response=await fetch(profileUrl);if(!response.ok)throw new Error("Не удалось получить профиль "+loader+".");
  const profile=await response.json(),base=await metadataFor(minecraftVersion);
  versionId=minecraftVersion+"-"+loader+"-"+loaderVersion;
  meta={...base,...profile,id:versionId,inheritsFrom:undefined,mainClass:profile.mainClass||base.mainClass,libraries:[...(base.libraries||[]),...(profile.libraries||[])],arguments:{...(base.arguments||{}),...(profile.arguments||{}),jvm:[...(base.arguments?.jvm||[]),...(profile.arguments?.jvm||[])],game:[...(base.arguments?.game||[]),...(profile.arguments?.game||[])]},downloads:base.downloads,assetIndex:base.assetIndex,assets:base.assets,javaVersion:base.javaVersion};
  const source=path.join(game,"versions",minecraftVersion),dest=path.join(game,"versions",versionId);
  await fsp.mkdir(dest,{recursive:true});
  await fsp.copyFile(path.join(source,minecraftVersion+".jar"),path.join(dest,versionId+".jar"));
  try{await fsp.cp(path.join(source,"natives"),path.join(dest,"natives"),{recursive:true})}catch{}
  await downloadLoaderLibraries(profile.libraries,game);
  await fsp.writeFile(path.join(dest,versionId+".json"),JSON.stringify(meta,null,2));
 }else{
  const promos=await(await fetch("https://files.minecraftforge.net/net/minecraftforge/forge/promotions_slim.json")).json();
  const version=promos.promos?.[minecraftVersion+"-recommended"]||promos.promos?.[minecraftVersion+"-latest"];
  if(!version)throw new Error("Для Minecraft "+minecraftVersion+" не найден рекомендованный Forge.");
  loaderVersion=version;versionId=minecraftVersion+"-forge-"+loaderVersion;
  const installerUrl="https://maven.minecraftforge.net/net/minecraftforge/forge/"+minecraftVersion+"-"+loaderVersion+"/forge-"+minecraftVersion+"-"+loaderVersion+"-installer.jar";
  const installer=path.join(app.getPath("temp"),"kafen-forge-"+minecraftVersion+"-"+loaderVersion+"-installer.jar");
  await downloadFile(installerUrl,installer);
  sendProgress({versionId,phase:"loader",percent:90,message:"Устанавливаем Forge через официальный установщик…"});
  await execFileAsync(javaExecutable,[ "-jar",installer,"--installClient",game],{windowsHide:true,maxBuffer:16*1024*1024});
  const candidates=await fsp.readdir(path.join(game,"versions"),{withFileTypes:true});
  const forgeDir=candidates.filter(x=>x.isDirectory()&&x.name.toLowerCase().includes("forge")&&x.name.startsWith(minecraftVersion)).map(x=>x.name).sort().reverse()[0];
  if(!forgeDir)throw new Error("Установщик Forge не создал профиль версии. Проверь Java и журнал установки.");
  versionId=forgeDir;
 }
 sendProgress({versionId,phase:"done",percent:100,message:loader.toUpperCase()+" установлен для Minecraft "+minecraftVersion+"."});
 return {versionId,loader,loaderVersion,minecraftVersion};
}

async function installVersion(id,profileId="default"){
 assertVersionId(id);
 if(activeInstall)throw new Error("Установка уже выполняется.");activeInstall=true;
 try{
  await requireProfile(profileId);
  const game=profileGameDir(profileId),vdir=path.join(game,"versions",id),libs=path.join(game,"libraries"),assets=path.join(game,"assets");
  await Promise.all([fsp.mkdir(vdir,{recursive:true}),fsp.mkdir(libs,{recursive:true}),fsp.mkdir(assets,{recursive:true})]);
  sendProgress({versionId:id,phase:"metadata",percent:1,message:"Получаем метаданные Mojang…"});
  const meta=await metadataFor(id);await fsp.writeFile(path.join(vdir,id+".json"),JSON.stringify(meta,null,2));
  const tasks=[],nativeTasks=[],classPath=[];
  if(!meta.downloads?.client?.url)throw new Error("У Mojang нет доступного client JAR для этой версии.");
  tasks.push({url:meta.downloads.client.url,dest:path.join(vdir,id+".jar"),sha1:meta.downloads.client.sha1,label:"Клиент Minecraft"});
  const nativeDir=path.join(vdir,"natives");await fsp.mkdir(nativeDir,{recursive:true});
  const os=osName(),arch=process.arch==="ia32"?"32":"64";
  for(const lib of meta.libraries||[]){
   if(!allowed(lib.rules))continue;
   const d=lib.downloads||{};
   if(d.artifact){const a=d.artifact,p=safeChild(libs,a.path);tasks.push({url:a.url,dest:p,sha1:a.sha1,label:"Библиотека"});classPath.push(p)}
   else if(lib.name){const [g,n,v,c]=lib.name.split(":");const rel=[g.replace(/\./g,"/"),n,v,c?n+"-"+v+"-"+c+".jar":n+"-"+v+".jar"].join("/");const p=path.join(libs,rel);tasks.push({url:(lib.url||"https://libraries.minecraft.net/")+rel,dest:p,label:"Библиотека"});classPath.push(p)}
   const key=lib.natives&&lib.natives[os];
   if(key){const classifier=key.replace("${arch}",arch),a=d.classifiers&&d.classifiers[classifier];if(a){const p=safeChild(libs,a.path);tasks.push({url:a.url,dest:p,sha1:a.sha1,label:"Нативная библиотека"});nativeTasks.push(p)}}
  }
  let assetIndexFile=null;
  if(meta.assetIndex?.url){assetIndexFile=path.join(assets,"indexes",meta.assetIndex.id+".json");tasks.push({url:meta.assetIndex.url,dest:assetIndexFile,sha1:meta.assetIndex.sha1,label:"Индекс ресурсов"})}
  let done=0;const q=[...tasks],total=q.length;
  await Promise.all(Array.from({length:6},async()=>{while(q.length){const t=q.shift();await downloadFile(t.url,t.dest,t.sha1);done++;sendProgress({versionId:id,phase:"download",percent:Math.round(4+done/Math.max(total,1)*72),message:t.label+" ("+done+"/"+total+")"})}}));
  for(const p of nativeTasks)await extract(p,{dir:nativeDir});
  if(assetIndexFile){const idx=JSON.parse(await fsp.readFile(assetIndexFile,"utf8")),objects=Object.values(idx.objects||{}),aq=[...objects];let ad=0;await Promise.all(Array.from({length:10},async()=>{while(aq.length){const o=aq.shift(),prefix=o.hash.slice(0,2);await downloadFile("https://resources.download.minecraft.net/"+prefix+"/"+o.hash,path.join(assets,"objects",prefix,o.hash),o.hash);ad++;if(ad%40===0||ad===objects.length)sendProgress({versionId:id,phase:"assets",percent:Math.round(78+ad/Math.max(objects.length,1)*21),message:"Ресурсы "+ad+"/"+objects.length})}}))
   if(idx.virtual||idx.map_to_resources){
    for(const [logical,obj] of Object.entries(idx.objects||{})){
     const source=path.join(assets,"objects",obj.hash.slice(0,2),obj.hash);
     const target=idx.virtual?safeChild(path.join(assets,"virtual",idx.id),logical):safeChild(path.join(game,"resources"),logical);
     await fsp.mkdir(path.dirname(target),{recursive:true});
     try{await fsp.access(target)}catch{await fsp.copyFile(source,target)}
    }
   }
  }
  sendProgress({versionId:id,phase:"done",percent:100,message:"Minecraft "+id+" установлен."});return{versionId:id,gameDir:game};
 }finally{activeInstall=false}
}
async function launchVersion({versionId,username,javaPath,profileId="default",memoryMb=4096,authMode="offline"}){
 assertVersionId(versionId);
 if(runningGame&&!runningGame.killed)throw new Error("Minecraft уже запущен.");
 await requireProfile(profileId);
 const game=profileGameDir(profileId),vdir=path.join(game,"versions",versionId);
 let meta=JSON.parse(await fsp.readFile(path.join(vdir,versionId+".json"),"utf8"));
 let jar=path.join(vdir,versionId+".jar"),nativeVersionDir=vdir;
 if(meta.inheritsFrom){
  const parentId=assertVersionId(meta.inheritsFrom),parentDir=path.join(game,"versions",parentId);
  const parent=JSON.parse(await fsp.readFile(path.join(parentDir,parentId+".json"),"utf8"));
  meta={...parent,...meta,libraries:[...(parent.libraries||[]),...(meta.libraries||[])],
   arguments:{...(parent.arguments||{}),...(meta.arguments||{}),
    jvm:[...(parent.arguments?.jvm||[]),...(meta.arguments?.jvm||[])],
    game:[...(parent.arguments?.game||[]),...(meta.arguments?.game||[])]},
   downloads:parent.downloads,assetIndex:parent.assetIndex,assets:parent.assets,
   javaVersion:meta.javaVersion||parent.javaVersion};
  try{await fsp.access(jar)}catch{jar=path.join(parentDir,parentId+".jar")}
  nativeVersionDir=parentDir;
 }
 await fsp.access(jar);
 const authenticated = authMode === "microsoft" && microsoftAuth ? await microsoftAuth.getLaunchSession() : null;
 const elyAuthenticated = authMode === "ely" && elyAuth ? await elyAuth.getLaunchSession() : null;
 if(authMode==="microsoft"&&!authenticated)throw new Error("Microsoft-аккаунт не авторизован. Войди заново в разделе «Аккаунт».");
 if(authMode==="ely"&&!elyAuthenticated)throw new Error("Аккаунт Ely.by не авторизован. Войди заново в разделе «Аккаунт».");
 const activeAuth=authenticated||elyAuthenticated;
 const name=activeAuth?.profile.name || String(username||"KafenPlayer").replace(/[^a-zA-Z0-9_]/g,"").slice(0,16)||"KafenPlayer";
 const uuid=activeAuth?.profile.id || offlineUuid(name), accessToken=activeAuth?.accessToken || "0", userType=authenticated ? "msa" : "legacy";
 const userProperties="[]", assets=path.join(game,"assets"),natives=path.join(nativeVersionDir,"natives"),cp=[];
 for(const lib of meta.libraries||[]){if(!allowed(lib.rules))continue;const a=lib.downloads?.artifact;if(a)cp.push(safeChild(path.join(game,"libraries"),a.path));else if(lib.name){const[g,n,v,c]=lib.name.split(":");cp.push(path.join(game,"libraries",g.replace(/\./g,"/"),n,v,(c?n+"-"+v+"-"+c:n+"-"+v)+".jar"))}}
 const sep=path.delimiter,classpath=[...cp,jar].join(sep),vars={auth_player_name:name,version_name:versionId,game_directory:game,assets_root:assets,assets_index_name:meta.assets||meta.assetIndex?.id||"legacy",auth_uuid:uuid,auth_access_token:accessToken,auth_session:"token:"+accessToken,user_properties:userProperties,auth_properties:"{}",game_assets:assets,clientid:"",auth_xuid:authenticated?.xuid||"",user_type:userType,version_type:meta.type||"release",natives_directory:natives,launcher_name:"KAFEN",launcher_version:"0.7.1",classpath,classpath_separator:sep};
 const memory=Number(memoryMb);if(!Number.isInteger(memory)||memory<512||memory>16384)throw new Error("Выделение памяти должно быть от 512 до 16384 МБ."); const features={is_demo_user:false,has_custom_resolution:false},args=["-Xms512M","-Xmx"+memory+"M"];
 if(elyAuthenticated){
  const versionMatch=String(versionId).match(/^(?:1\.)?(\d+)(?:\.(\d+))?/);
  const oldVersion=versionMatch&&(Number(versionMatch[1])<7||(Number(versionMatch[1])===7&&Number(versionMatch[2]||0)<2));
  if(oldVersion)throw new Error("Ely.by и скины через authlib-injector поддерживаются в KAFEN для Minecraft 1.7.2 и новее.");
  const injector=path.join(app.getPath("userData"),"runtime","authlib-injector-1.2.8.jar");
  await downloadFile("https://github.com/yushijinhun/authlib-injector/releases/download/v1.2.8/authlib-injector-1.2.8.jar",injector);
  args.push("-javaagent:"+injector+"=ely.by");
 }
 if(Array.isArray(meta.arguments?.jvm))for(const x of meta.arguments.jvm)args.push(...argValues(x,features,vars));else args.push("-Djava.library.path="+natives);
 args.push("-cp",classpath,meta.mainClass||"net.minecraft.client.main.Main");
 if(Array.isArray(meta.arguments?.game))for(const x of meta.arguments.game)args.push(...argValues(x,features,vars));
 else if(meta.minecraftArguments)args.push(...meta.minecraftArguments.split(" ").map(x=>sub(x,vars)));
 else args.push("--username",name,"--version",versionId,"--gameDir",game,"--assetsDir",assets,"--assetIndex",vars.assets_index_name,"--uuid",uuid,"--accessToken",accessToken,"--userType",userType);
 let java=javaPath?.trim()||"java";
 let javaInfo;
 try{
  javaInfo=await execFileAsync(java,["-version"],{windowsHide:true});
 }catch{
  sendProgress({versionId,phase:"java",percent:1,message:"Java не найдена. Устанавливаем подходящую версию автоматически…"});
  const runtime=await installJavaForVersion(versionId);
  java=runtime.path;
  javaInfo=await execFileAsync(java,["-version"],{windowsHide:true});
 }
 let javaText=(javaInfo.stderr||"")+" "+(javaInfo.stdout||"");
 let match=javaText.match(/version "?(?:1\.)?(\d+)/i);
 let actualMajor=match?Number(match[1]):0, requiredMajor=Number(meta.javaVersion?.major||0);
 if(requiredMajor&&actualMajor&&actualMajor<requiredMajor){
  sendProgress({versionId,phase:"java",percent:1,message:"Обновляем Java до версии "+requiredMajor+"…"});
  const runtime=await installJavaForVersion(versionId);
  java=runtime.path;
  javaInfo=await execFileAsync(java,["-version"],{windowsHide:true});
  javaText=(javaInfo.stderr||"")+" "+(javaInfo.stdout||"");
  match=javaText.match(/version "?(?:1\.)?(\d+)/i);
  actualMajor=match?Number(match[1]):0;
  if(actualMajor&&actualMajor<requiredMajor)throw new Error("Для Minecraft "+versionId+" нужна Java "+requiredMajor+". Автоматически установленная Java "+actualMajor+" не подходит.");
 }
 const logsDir=path.join(game,"logs");await fsp.mkdir(logsDir,{recursive:true});
 const logFile=path.join(logsDir,"kafen-latest.log");
 const logStream=fs.createWriteStream(logFile,{flags:"w"});
 const child=spawn(java,args,{cwd:game,windowsHide:true,stdio:["ignore","pipe","pipe"]});
 runningGame=child;
 child.stdout.pipe(logStream,{end:false});
 child.stderr.pipe(logStream,{end:false});
 child.on("close",(code,signal)=>{
  logStream.write("\n[KAFEN] Minecraft завершился: code="+code+", signal="+(signal||"none")+"\n");
  logStream.end();
  if(runningGame===child)runningGame=null;
 });
 child.on("error",error=>{
  logStream.write("\n[KAFEN] Ошибка запуска Java: "+String(error.message||error)+"\n");
  if(runningGame===child)runningGame=null;
 });
 await new Promise((resolve,reject)=>{
  child.once("spawn",resolve);
  child.once("error",reject);
 });
 return{started:true,versionId,username:name};
}

function requiredJavaMajor(meta,versionId){
 if(Number(meta?.javaVersion?.major)>0)return Number(meta.javaVersion.major);
 const m=String(versionId).match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
 if(!m)return 17;
 const major=Number(m[1]),minor=Number(m[2]),patch=Number(m[3]||0);
 if(major===1&&(minor>20||(minor===20&&patch>=5)))return 21;
 if(major===1&&minor>=18)return 17;
 if(major===1&&minor===17)return 16;
 return 8;
}
async function findJavaExecutable(root){
 const wanted=process.platform==="win32"?"java.exe":"java";
 async function walk(dir,depth){
  if(depth>5)return null;
  let entries;try{entries=await fsp.readdir(dir,{withFileTypes:true})}catch{return null}
  for(const entry of entries){
   const full=path.join(dir,entry.name);
   if(entry.isFile()&&entry.name.toLowerCase()===wanted.toLowerCase())return full;
   if(entry.isDirectory()){const found=await walk(full,depth+1);if(found)return found}
  }
  return null;
 }
 return walk(root,0);
}
async function installJavaForVersion(versionId){
 assertVersionId(versionId);
 const meta=await metadataFor(versionId),major=requiredJavaMajor(meta,versionId);
 const arch=process.arch==="arm64"?"aarch64":process.arch==="x64"?"x64":null;
 if(!arch)throw new Error("Автоматическая установка Java поддерживает только x64 и ARM64.");
 const os=process.platform==="win32"?"windows":process.platform==="linux"?"linux":null;
 if(!os)throw new Error("Автоматическая установка Java доступна в Windows и Linux.");
 const root=path.join(app.getPath("userData"),"runtime","java-"+major);
 const existing=await findJavaExecutable(root);
 if(existing){
  try{await execFileAsync(existing,["-version"],{windowsHide:true});return{path:existing,major,installed:false}}catch{}
 }
 sendProgress({versionId,phase:"java",percent:2,message:"Скачиваем Java "+major+" (Eclipse Temurin)…"});
 const url="https://api.adoptium.net/v3/binary/latest/"+major+"/ga/"+os+"/"+arch+"/jre/hotspot/normal/eclipse?project=jdk";
 const archive=path.join(app.getPath("temp"),"kafen-java-"+major+"-"+process.pid+(os==="windows"?".zip":".tar.gz"));
 await downloadFile(url,archive);
 sendProgress({versionId,phase:"java",percent:55,message:"Распаковываем Java "+major+"…"});
 await fsp.rm(root,{recursive:true,force:true});
 await fsp.mkdir(root,{recursive:true});
 try{
  if(os==="windows")await extract(archive,{dir:root});
  else await execFileAsync("tar",["-xzf",archive,"-C",root],{windowsHide:true,maxBuffer:16*1024*1024});
 }finally{await fsp.rm(archive,{force:true})}
 const executable=await findJavaExecutable(root);
 if(!executable)throw new Error("Архив Java распакован, но исполняемый файл не найден.");
 if(process.platform==="linux")await fsp.chmod(executable,0o755);
 const check=await execFileAsync(executable,["-version"],{windowsHide:true});
 const textVersion=(check.stderr||"")+" "+(check.stdout||"");
 if(!textVersion.includes(String(major)))throw new Error("Установленная Java не прошла проверку версии.");
 sendProgress({versionId,phase:"java",percent:100,message:"Java "+major+" готова к запуску."});
 return{path:executable,major,installed:true};
}

const SETTINGS_FILE="launcher-settings.json";
async function readLauncherSettings(){
 const file=path.join(app.getPath("userData"),SETTINGS_FILE);
 try{
  const value=JSON.parse(await fsp.readFile(file,"utf8"));
  return {
   username:String(value.username||"KafenPlayer").replace(/[^a-zA-Z0-9_]/g,"").slice(0,16)||"KafenPlayer",
   javaPath:typeof value.javaPath==="string"?value.javaPath.slice(0,1024):"",
   memoryMb:Number.isInteger(value.memoryMb)&&value.memoryMb>=1024&&value.memoryMb<=8192?value.memoryMb:4096,
   clientId:typeof value.clientId==="string"&&/^[0-9a-f-]{36}$/i.test(value.clientId)?value.clientId:"",
   loaderType:["fabric","forge","quilt"].includes(value.loaderType)?value.loaderType:"fabric"
  };
 }catch{return{username:"KafenPlayer",javaPath:"",memoryMb:4096,clientId:"",loaderType:"fabric"}}
}
async function writeLauncherSettings(value){
 const settings={
  username:String(value?.username||"KafenPlayer").replace(/[^a-zA-Z0-9_]/g,"").slice(0,16)||"KafenPlayer",
  javaPath:typeof value?.javaPath==="string"?value.javaPath.slice(0,1024):"",
  memoryMb:Number.isInteger(value?.memoryMb)&&value.memoryMb>=1024&&value.memoryMb<=8192?value.memoryMb:4096,
  clientId:typeof value?.clientId==="string"&&/^[0-9a-f-]{36}$/i.test(value.clientId)?value.clientId:"",
  loaderType:["fabric","forge","quilt"].includes(value?.loaderType)?value.loaderType:"fabric"
 };
 const file=path.join(app.getPath("userData"),SETTINGS_FILE),tmp=file+"."+process.pid+".tmp";
 await fsp.mkdir(path.dirname(file),{recursive:true});
 await fsp.writeFile(tmp,JSON.stringify(settings,null,2),{mode:0o600});
 await fsp.rename(tmp,file);
 return settings;
}

let splashWindow=null,startupFinished=false;
function setSplashProgress(percent,message){
 if(!splashWindow||splashWindow.isDestroyed()||splashWindow.webContents.isLoading())return;
 const p=Math.max(0,Math.min(100,Number(percent)||0));
 const safeMessage=JSON.stringify(String(message||"Загрузка…"));
 splashWindow.webContents.executeJavaScript(`window.kafenSplashUpdate&&window.kafenSplashUpdate(${p},${safeMessage})`).catch(()=>{});
}
function finishStartup(){
 if(startupFinished)return;
 startupFinished=true;
 setSplashProgress(100,"Готово");
 setTimeout(()=>{
  if(mainWindow&&!mainWindow.isDestroyed())mainWindow.show();
  if(splashWindow&&!splashWindow.isDestroyed())splashWindow.close();
  splashWindow=null;
 },320);
}
function createWindow(){
 splashWindow=new BrowserWindow({
  width:650,height:190,resizable:false,maximizable:false,minimizable:false,
  center:true,show:false,backgroundColor:"#24242a",title:"Kafen Launcher • 10% • Запуск приложения",
  icon:path.join(__dirname,"..","build","icon.ico"),
  autoHideMenuBar:true,webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true}
 });
 splashWindow.setMenu(null);
 splashWindow.once("ready-to-show",()=>splashWindow&&!splashWindow.isDestroyed()&&splashWindow.show());
 splashWindow.webContents.once("did-finish-load",()=>{
  setSplashProgress(35,"Подготовка компонентов…");
  setTimeout(()=>setSplashProgress(75,"Загрузка библиотек и интерфейса…"),180);
 });
 splashWindow.loadFile(path.join(__dirname,"splash.html")).catch(()=>{});
 mainWindow=new BrowserWindow({
  width:1360,height:860,minWidth:980,minHeight:680,
  backgroundColor:"#0b0812",frame:false,autoHideMenuBar:true,show:false,
  title:"Kafen Launcher",
  icon:path.join(__dirname,"..","build","icon.ico"),
  webPreferences:{preload:path.join(__dirname,"preload.cjs"),contextIsolation:true,nodeIntegration:false,sandbox:true}
 });
 mainWindow.setMenu(null);
 mainWindow.once("ready-to-show",finishStartup);
 mainWindow.webContents.on("did-fail-load",(_event,_code,_description,_url,isMainFrame)=>{
  if(isMainFrame)finishStartup();
 });
 const u=process.env.VITE_DEV_SERVER_URL;
 const loading=u?mainWindow.loadURL(u):mainWindow.loadFile(path.join(__dirname,"..","dist","index.html"));
 loading.catch(()=>finishStartup());
}
ipcMain.handle("window:minimize",()=>{mainWindow?.minimize();return true});
ipcMain.handle("window:toggle-maximize",()=>{if(!mainWindow)return false;if(mainWindow.isMaximized())mainWindow.unmaximize();else mainWindow.maximize();return mainWindow.isMaximized()});
ipcMain.handle("window:close",()=>{mainWindow?.close();return true});

ipcMain.handle("settings:get",()=>readLauncherSettings());
ipcMain.handle("settings:save",(_e,value)=>writeLauncherSettings(value));
ipcMain.handle("logs:open",async(_e,profileId)=>{
 const id=String(profileId||"default");
 await requireProfile(id);
 const file=path.join(profileGameDir(id),"logs","kafen-latest.log");
 await fsp.mkdir(path.dirname(file),{recursive:true});
 try{await fsp.access(file)}catch{await fsp.writeFile(file,"KAFEN Launcher — журнал Minecraft.\n")}
 const error=await shell.openPath(file);
 if(error)throw new Error("Не удалось открыть журнал: "+error);
 return{ok:true};
});
ipcMain.handle("update:check",async()=>{if(!app.isPackaged)throw new Error("Проверка обновлений доступна в установленной версии KAFEN.");if(!updaterSupported())throw new Error("Автообновление Linux доступно в AppImage. Для DEB установи новую версию вручную.");return autoUpdater.checkForUpdates()});
ipcMain.handle("update:download",async()=>{if(!app.isPackaged)throw new Error("Скачивание обновления доступно в установленной версии KAFEN.");if(!updaterSupported())throw new Error("Автообновление Linux доступно в AppImage. Для DEB установи новую версию вручную.");return autoUpdater.downloadUpdate()});
ipcMain.handle("update:install",()=>{if(!app.isPackaged)throw new Error("Установка обновления доступна в установленной версии KAFEN.");autoUpdater.quitAndInstall(false,true);return{ok:true}});
ipcMain.handle("profiles:list",()=>readProfiles());
ipcMain.handle("profiles:create",(_e,name)=>createProfile(name));
ipcMain.handle("profiles:delete",(_e,id)=>deleteProfile(String(id)));
ipcMain.handle("mods:list",(_e,id)=>listMods(String(id||"default")));
ipcMain.handle("mods:import",(_e,id)=>importMods(String(id||"default")));
ipcMain.handle("mods:toggle",(_e,args)=>setModEnabled(String(args?.profileId||"default"),String(args?.name||""),Boolean(args?.enabled)));
ipcMain.handle("mods:remove",(_e,args)=>removeMod(String(args?.profileId||"default"),String(args?.name||"")));
ipcMain.handle("minecraft:install",(_e,args)=>installVersion(String(args?.versionId||""),String(args?.profileId||"default")));
ipcMain.handle("minecraft:install-loader",(_e,args)=>installLoader({profileId:String(args?.profileId||"default"),minecraftVersion:String(args?.minecraftVersion||""),loader:String(args?.loader||""),javaPath:String(args?.javaPath||"")}));
ipcMain.handle("minecraft:launch",(_e,args)=>launchVersion(args||{}));
ipcMain.handle("minecraft:installed",async(_e,profileId)=>{await requireProfile(profileId);const p=path.join(profileGameDir(profileId),"versions");try{return(await fsp.readdir(p,{withFileTypes:true})).filter(x=>x.isDirectory()).map(x=>x.name)}catch{return[]}});
ipcMain.handle("minecraft:java-install",(_e,versionId)=>installJavaForVersion(String(versionId||"")));
ipcMain.handle("minecraft:java-check",async(_e,p)=>{try{const r=await execFileAsync(p?.trim()||"java",["-version"],{windowsHide:true});return{ok:true,version:r.stderr||r.stdout}}catch(e){return{ok:false,error:e.message}}});
ipcMain.handle("auth:start",async(_e,clientId)=>{if(!microsoftAuth)throw new Error("Авторизация ещё загружается.");const info=await microsoftAuth.start(clientId);await shell.openExternal(info.verificationUri);return info;});
ipcMain.handle("auth:poll",async()=>microsoftAuth.poll());
ipcMain.handle("auth:account",async()=>microsoftAuth.restore());
ipcMain.handle("auth:logout",async()=>microsoftAuth.logout());
ipcMain.handle("auth:ely-login",async(_e,args)=>{if(!elyAuth)throw new Error("Авторизация Ely.by ещё загружается.");return elyAuth.login(String(args?.username||""),String(args?.password||""),String(args?.twoFactorCode||""));});
ipcMain.handle("auth:ely-account",async()=>elyAuth.restore());
ipcMain.handle("auth:ely-logout",async()=>elyAuth.logout());
app.whenReady().then(()=>{microsoftAuth=new MicrosoftAuth(app.getPath("userData"));elyAuth=new ElyAuth(app.getPath("userData"));createWindow();if(app.isPackaged&&updaterSupported()){setTimeout(()=>autoUpdater.checkForUpdates().catch(error=>sendUpdate("error",{message:String(error.message||error)})),8000)}});app.on("window-all-closed",()=>{if(process.platform!=="darwin")app.quit()});
