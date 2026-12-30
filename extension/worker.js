importScripts("core.js","db.js");
const C=BBTR, DB=BBTRDB;
let active=null, stopping=false, starting=false, joinJobs=new Map();
const ready=chrome.storage.local.get("active").then(async r=>{
  if(r.active){const s=await DB.getSession(r.active.id);if(s&&!s.endedAt)active=r.active;else await chrome.storage.local.remove("active");}
});
const writeActive=()=>active?chrome.storage.local.set({active}):chrome.storage.local.remove("active");
async function setBadge(text){try{await chrome.action?.setBadgeText?.({text});}catch(_){}}
function fromOrigin(raw,origin){
  try { const u=new URL(raw);return u.origin===origin||((u.protocol==="ws:"||u.protocol==="wss:")&&(u.protocol==="ws:"?"http://":"https://")+u.host===origin); } catch(_){return false;}
}
function scope(raw){return active&&(active.origins||[active.origin]).find(o=>fromOrigin(raw,o));}
function owns(id) {return active?.tabs.includes(id);}
function sessionEvent(category,kind,data,tabId=null){return {at:Date.now(),tabId,category,kind,data};}
async function record(events){
  await ready;if(!active)return;
  try{await DB.append(active.id,events);}catch(error){
    if(active){active.writeError="Depolama hatası: "+error.name;await writeActive();await setBadge("!");}
    throw error;
  }
}
async function eligible(tab,origin){
  return !!(tab?.id&&fromOrigin(tab.url,origin));
}
async function join(tab){
  if(!active||stopping||!tab?.id||!scope(tab.url))return;
  if(joinJobs.has(tab.id))return joinJobs.get(tab.id);
  const sid=active.id, origin=scope(tab.url);
  const job=(async()=>{
    if(!await eligible(tab,origin)){if(active?.id===sid&&owns(tab.id))await leave(tab.id,"not-enabled");return;}
    if(!active||active.id!==sid||stopping)return;
    const isNew=!owns(tab.id);
    if(isNew){active.tabs.push(tab.id);await writeActive();}
    try{
      await chrome.scripting.executeScript({target:{tabId:tab.id},files:["core.js","observe.js","schema.js","content.js"]});
      if(active?.id===sid&&(active.options.httpBodies||active.options.storageValues||active.options.console||active.options.frameworkState))try{await chrome.scripting.executeScript({target:{tabId:tab.id},world:"MAIN",files:["hook.js"]});}catch(_){}
      const answer=await chrome.tabs.sendMessage(tab.id,{type:"AGENT_START",sessionId:sid,origin,options:active.options},{frameId:0});
      if(!answer?.ok)throw Error("Başlatılamadı");
      if(active?.id===sid&&active.options.navigation) await record([sessionEvent("navigation",isNew?"tab-joined":"page-ready",{url:C.safeUrl(tab.url,origin)},tab.id)]);
    }catch(_){
      if(active?.id===sid)await leave(tab.id,"instrumentation-failed");
      if(active?.id===sid&&active.options.errors)await record([sessionEvent("errors","instrumentation-unavailable",{},tab.id)]);
    }
  })().finally(()=>joinJobs.delete(tab.id));
  joinJobs.set(tab.id,job);return job;
}
async function leave(id,reason){
  if(!owns(id))return;
  active.tabs=active.tabs.filter(t=>t!==id);await writeActive();
  if(active.options.navigation)await record([sessionEvent("navigation",reason,{},id)]);
}
function newId(){
  try{if(globalThis.crypto&&typeof crypto.randomUUID==="function")return crypto.randomUUID();}catch(_){}
  return "bbtr-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10)+Math.random().toString(36).slice(2,6);
}
async function start(origin,opts,requested=[]){
  await ready;if(active||stopping||starting)throw new Error("Önce mevcut kaydı durdurun.");
  starting=true;
  try {
    origin=C.parseOrigin(origin);opts=C.options(opts);
    const origins=C.scopes(origin,requested),patterns=[...new Set(origins.map(C.hostPattern))];
    let permitted=true;try{if(chrome.permissions&&typeof chrome.permissions.contains==="function")permitted=await chrome.permissions.contains({origins:patterns});}catch(_){permitted=true;}
    if(!permitted)throw new Error("Proje erişim izni verilmedi.");
    const tabs=await chrome.tabs.query({url:patterns});
    const allowed=[];
    for(const tab of tabs){
      const project=origins.find(o=>fromOrigin(tab.url,o));
      if(project&&await eligible(tab,project))allowed.push(tab);
    }
    if(!allowed.length)throw new Error("Proje sekmesi bulunamadı. Kaydedilecek site açık bir sekmede olmalı.");
    const id=newId();
    await DB.putSession({id,origin,origins,options:opts,startedAt:Date.now(),endedAt:null,count:0,bytes:0,dropped:0,categories:{}});
    active={id,origin,origins,options:opts,tabs:[]};await writeActive();
    for(const t of allowed)await join(t);
    if(!active.tabs.length){await DB.endSession(id,"no-agent");active=null;await writeActive();throw Error("Proje sekmesinde kayıt başlatılamadı.");}
    if(opts.cookies)await snapshotCookies("start");
    await setBadge("REC");
    return id;
  } finally { starting=false; }
}
async function stop(){
  await ready;if(!active)return null;if(stopping)throw new Error("Kayıt zaten durduruluyor.");stopping=true;
  const current=active;
  try{
    await Promise.allSettled([...joinJobs.values()]);
    const results=await Promise.allSettled(current.tabs.map(id=>chrome.tabs.sendMessage(id,{type:"AGENT_STOP",sessionId:current.id},{frameId:0})));
    const lost=results.reduce((n,r)=>n+(r.value?.dropped||0),0);
    const unreachable=results.filter(r=>r.status==="rejected"||!r.value?.ok).length;
    if(current.options.cookies)await snapshotCookies("final");
    await DB.endSession(current.id,"user",{lost,unreachable,writeError:current.writeError});await setBadge("");active=null;await writeActive();return current.id;
  }finally{stopping=false;}
}
chrome.tabs.onUpdated?.addListener((id,change,tab)=>{void (async()=>{
  await ready;if(!active||stopping)return;
  if(change.url&&!scope(change.url)){await leave(id,"left-scope");return;}
  if(change.status==="complete"&&scope(tab.url))await join(tab);
})().catch(console.warn);});
chrome.tabs.onRemoved?.addListener(id=>{void ready.then(()=>leave(id,"tab-closed")).catch(console.warn);});
chrome.runtime.onStartup?.addListener(()=>{void (async()=>{await ready;if(active){await DB.endSession(active.id,"browser-restarted");active=null;await writeActive();}})();});
// Only request metadata: no headers, payloads or cookie material.
const networkKinds={onBeforeRequest:"start",onCompleted:"complete",onErrorOccurred:"failed"};
function net(d,kind){
  void (async()=>{
    await ready;if(!active||stopping||!active.options.network||!owns(d.tabId)||!scope(d.url))return;
    const url=C.safeUrl(d.url,scope(d.url));
    const data={requestId:d.requestId,url,method:d.method,type:d.type};
    if(kind==="complete"){data.status=d.statusCode;data.cache=!!d.fromCache;}
    if(kind==="failed")data.error=/^net::ERR_[A-Z_]+$/.test(d.error)?d.error:"request-error";
    await record([{at:d.timeStamp,tabId:d.tabId,category:"network",kind,data}]);
  })().catch(console.warn);
}
if(chrome.webRequest)for(const [event,kind] of Object.entries(networkKinds))chrome.webRequest[event]?.addListener(d=>net(d,kind),{urls:["http://*/*","https://*/*"]});
// Optional, opt-in cookie capture (sensitive): full values including HttpOnly via chrome.cookies.
function cookieApplies(cookie,origin){
  try{
    const host=new URL(origin).hostname.toLowerCase(),domain=String(cookie?.domain||"").replace(/^\./,"").toLowerCase();
    return !!domain&&(host===domain||host.endsWith("."+domain));
  }catch(_){return false;}
}
function cookieInScope(cookie){return !!active&&(active.origins||[active.origin]).some(o=>cookieApplies(cookie,o));}
function cookieView(c){
  return {name:c.name,value:c.value,domain:c.domain,path:c.path,secure:!!c.secure,httpOnly:!!c.httpOnly,sameSite:c.sameSite||null,session:!!c.session,hostOnly:!!c.hostOnly,expirationDate:c.expirationDate??null};
}
async function snapshotCookies(reason){
  if(!active?.options.cookies||!chrome.cookies?.getAll)return;
  try{
    const found=new Map();
    for(const origin of (active.origins||[active.origin])){
      const host=new URL(origin).hostname;
      let list=[];try{list=await chrome.cookies.getAll({domain:host});}catch(_){}
      if(!list.length){try{list=await chrome.cookies.getAll({url:origin+"/"});}catch(_){}}
      for(const c of list||[])if(cookieInScope(c))found.set([c.domain,c.path,c.name,c.storeId||""].join("|"),c);
    }
    await record([sessionEvent("cookies",reason,{cookies:[...found.values()].map(cookieView)})]);
  }catch(_){}
}
if(chrome.cookies?.onChanged)chrome.cookies.onChanged.addListener(info=>{
  void (async()=>{
    await ready;
    if(!active||stopping||!active.options.cookies||!info?.cookie||!cookieInScope(info.cookie))return;
    const cookie=cookieView(info.cookie);
    await record([sessionEvent("cookies",info.removed?"removed":"changed",{cause:info.cause||"unknown",removed:!!info.removed,cookie})]).catch(console.warn);
  })().catch(console.warn);
});
async function screenshot(windowId){
  await ready;if(!active?.options.screenshots||stopping)throw new Error("Ekran görüntüsü seçeneği etkin değil.");
  if(typeof chrome.tabs?.captureVisibleTab!=="function")throw new Error("Bu tarayıcı sekme ekran görüntüsünü desteklemiyor.");
  const [tab]=await chrome.tabs.query({active:true,windowId});
  if(!tab||!owns(tab.id)||!scope(tab.url)||!await eligible(tab,scope(tab.url)))throw new Error("Kayıt kapsamındaki proje sekmesini açın.");
  const before=active.id;
  const png=await chrome.tabs.captureVisibleTab(windowId,{format:"png"});
  const [after]=await chrome.tabs.query({active:true,windowId});
  if(active?.id!==before||after?.id!==tab.id||after?.url!==tab.url)throw new Error("Sekme değişti; görüntü kaydedilmedi.");
  
  await record([sessionEvent("screenshots","manual",{png},tab.id)]);
}
chrome.runtime.onMessage.addListener((m,sender,respond)=>{
  if(!m||typeof m.type!=="string")return;
  void (async()=>{
    await ready;
    if(m.type==="BATCH"){
      if(!active||m.sessionId!==active.id||!owns(sender.tab?.id)||sender.frameId!==0||!scope(sender.url))return;
      const allowed=new Set(["navigation","dom","scripts","performance","errors","console","storage","appState","forms","framework","styles","images","animations","user","network"]);
      const enabled=e=>{
        const o=active.options;
        if(e.category==="user")return o.navigation===true;
        if(e.category==="network")return (e.kind==="exchange"||e.kind==="websocket"||e.kind==="sse")?o.httpBodies===true:o.network===true;
        if(e.category==="storage"){
          if(["cache-storage","opfs","service-workers","web-locks"].includes(e.kind))return o.extendedStorage===true;
          if(e.kind==="indexeddb-data")return o.storageValues===true||o.indexedDb===true;
          if(e.kind==="value-change")return o.storageValues===true;
          return o.storage===true||o.storageValues===true||o.indexedDb===true||o.extendedStorage===true;
        }
        if(e.category==="dom")return e.kind==="html"?o.htmlSnapshot===true:o.dom===true;
        if(e.category==="forms")return o.formValues===true;
        if(e.category==="framework")return o.frameworkState===true;
        return o[e.category]===true;
      };
      const batch=(Array.isArray(m.events)?m.events:[]).slice(0,100).filter(e=>e&&allowed.has(e.category)&&typeof e.kind==="string"&&typeof e.at==="number"&&enabled(e))
        .map(e=>({at:e.at,tabId:sender.tab.id,category:e.category,kind:e.kind.slice(0,50),data:e.data}));
      if(batch.length)await record(batch);
      return true;
    }
    if(sender.id!==chrome.runtime.id||sender.tab&&sender.url?.startsWith("http"))throw new Error("Yalnızca eklenti arayüzü.");
    switch(m.type){
      case "START":return start(m.origin,m.options,m.origins);
      case "STOP":return stop();
      case "STATUS":return {active:active?{...active,session:await DB.getSession(active.id)}:null};
      case "SCREENSHOT":return screenshot(m.windowId);
      case "DELETE":if(active?.id===m.id)throw new Error("Aktif kayıt silinemez.");return DB.deleteSession(m.id);
      default:throw new Error("Bilinmeyen işlem.");
    }
  })().then(value=>respond({ok:true,value}),error=>respond({ok:false,error:error.message||String(error)}));
  return true;
});
