"use strict";
const $=id=>document.getElementById(id);
const labels={network:"Network (HTTP meta)",navigation:"Gezinti ve tıklamalar",dom:"DOM yapısı ve değişim",scripts:"JS / WASM kaynak listesi",performance:"Performans ölçümleri",errors:"JS hata bilgileri",console:"Konsol mesajları",storage:"Storage envanteri",appState:"Uygulama debug state",styles:"CSS ve stil örnekleri",images:"Görsel / ikon envanteri",animations:"Animasyonlar",screenshots:"Manuel ekran görüntüsü",storageValues:"Storage değerleri (hassas)",cookies:"Çerezler + oturum (hassas)",httpBodies:"HTTP başlık/gövde (hassas)",formValues:"Form değerleri (hassas)",frameworkState:"React/Vue state (hassas)",indexedDb:"IndexedDB kayıtları (hassas)",extendedStorage:"Cache/OPFS/Service Worker/Web Locks (hassas)",htmlSnapshot:"Ham HTML snapshot (hassas)"};
let busy=false,latest=null,refreshing=false;
const message=(text,error=false)=>{$("message").hidden=!text;$("message").textContent=text||"";$("message").className=error?"error":"";};
const api=async(type,data={})=>{const r=await chrome.runtime.sendMessage({type,...data});if(!r?.ok)throw new Error(r?.error||"Eklenti yanıt vermedi.");return r.value;};
const LARGE_EVENTS=8000,LARGE_BYTES=32*1024*1024;
function openExtensionPage(path){
  const url=chrome.runtime.getURL(path);
  const fallback=()=>{try{const w=window.open(url,"_blank");if(!w)location.href=url;}catch(_){location.href=url;}};
  try{
    if(chrome.tabs&&typeof chrome.tabs.create==="function"){
      const ret=chrome.tabs.create({url},()=>{if(chrome.runtime.lastError)fallback();});
      if(ret&&typeof ret.catch==="function")ret.catch(fallback);
      return;
    }
  }catch(_){}
  fallback();
}
function setOptions(values){
  $("options").replaceChildren();
  for(const [key,title] of Object.entries(labels)){
    const label=document.createElement("label");label.className="opt";
    const input=document.createElement("input");input.type="checkbox";input.id="opt_"+key;input.checked=values[key];
    label.append(input,document.createTextNode(title));$("options").append(label);
  }
}
function getOptions(){return {...Object.fromEntries(Object.keys(labels).map(k=>[k,$("opt_"+k).checked])),captureMode:BBTR.captureMode($("captureMode")?.value)};}
function updateModeHint(key){
  const item=(BBTR.CAPTURE_MODE_LIST||[]).find(m=>m.key===BBTR.captureMode(key));
  if(item&&$("modeHint"))$("modeHint").textContent=item.hint;
}
function setModeUI(key){
  const sel=$("captureMode");if(!sel)return;
  if(!sel.options.length){
    for(const m of BBTR.CAPTURE_MODE_LIST||[]){const opt=document.createElement("option");opt.value=m.key;opt.textContent=m.label;sel.append(opt);}
    sel.onchange=()=>updateModeHint(sel.value);
  }
  sel.value=BBTR.captureMode(key);updateModeHint(sel.value);
}
const formatBytes=b=>b>=1024*1024?(b/1024/1024).toFixed(1)+" MB":Math.round(b/1024)+" KB";
const sessionTitle=s=>(s.origins&&s.origins.length?s.origins:s.origin?[s.origin]:[]).join(" · ")||"Tüm sayfalar";
function time(ms){const s=Math.floor(Math.max(0,ms)/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,"0")).join(":");}
async function render(){
  if(refreshing)return;refreshing=true;
  try{
    const status=await api("STATUS"),a=status.active;
    latest=a;
    $("setup").hidden=!!a;$("running").hidden=!a;
    $("status").textContent=a?"● Kayıt aktif":"Hazır";$("status").className=a?"pill active":"pill";
    if(a){const s=a.session;$("activeOrigin").textContent=sessionTitle(s);$("activeOrigin").title=$("activeOrigin").textContent;$("elapsed").textContent=time(Date.now()-s.startedAt);$("count").textContent=s.count.toLocaleString("tr");$("tabs").textContent=a.tabs.length;$("size").textContent=formatBytes(s.bytes);$("dropped").textContent=a.writeError||(s.dropped?"Atlanan olay: "+s.dropped:"");$("snapshot").hidden=!a.options.screenshots;}
  }finally{refreshing=false;}
}
async function archives(){
  $("archives").replaceChildren();
  const all=await BBTRDB.listSessions(),ended=all.filter(x=>x.endedAt);
  if(!ended.length){const p=document.createElement("p");p.className="hint";p.textContent="Henüz tamamlanmış oturum yok."; $("archives").append(p);}
  for(const s of ended){
    const row=document.createElement("div");row.className="archive";
    const info=document.createElement("div");info.className="info";
    const label=sessionTitle(s),title=document.createElement("strong");title.textContent=label;title.title=label;
    const small=document.createElement("small");small.textContent=new Date(s.startedAt).toLocaleString("tr-TR")+" · "+s.count+" olay · "+formatBytes(s.bytes);
    info.append(title,small);
    if(s.dropped||s.health?.unreachable||s.health?.writeError){const warn=document.createElement("div");warn.textContent="Eksik kayıt olası · kayıp "+s.dropped+" · yanıtsız sekme "+(s.health?.unreachable||0);warn.style.color="#aa1934";info.append(warn);}
    const exp=document.createElement("button");exp.textContent="ZIP indir";exp.onclick=async()=>{exp.disabled=true;try{
      if((s.count||0)>LARGE_EVENTS||(s.bytes||0)>LARGE_BYTES){openExtensionPage("parts.html?id="+encodeURIComponent(s.id));message("Büyük oturum indirme sayfasında açıldı; oradaki ZIP indir düğmesini kullan.");return;}
      const events=await BBTRDB.getEvents(s.id),blob=BBTREXPORT.build(s,events);
      await BBTRDownload.download(blob,"BBTR-Inspector-"+new Date(s.startedAt).toISOString().replace(/[:.]/g,"-")+".zip");
      message("ZIP indirme başlatıldı.");
    }catch(e){message(e.message,true);}finally{exp.disabled=false;}};
    const del=document.createElement("button");del.className="delete";del.textContent="Sil";del.onclick=async()=>{if(!confirm("Bu yerel oturum kalıcı olarak silinsin mi?"))return;try{await api("DELETE",{id:s.id});await archives();}catch(e){message(e.message,true);}};
    const parts=document.createElement("button");parts.textContent="Parçala";parts.title="Büyük oturumu indirme sayfasında aç (klasör veya parçalı ZIP)";parts.onclick=()=>openExtensionPage("parts.html?id="+encodeURIComponent(s.id));
    row.append(info,exp,parts,del);$("archives").append(row);
  }
}
async function action(button,fn){
  if(busy)return;busy=true;button.disabled=true;message("");
  try{await fn();await render();await archives();}catch(e){message(e.message,true);}finally{busy=false;button.disabled=false;}
}
$("start").onclick=()=>action($("start"),async()=>{
  const rawOrigin=$("origin").value.trim(),extra=$("origins").value.split(/\s+/).filter(Boolean),options=getOptions(),openWindow=$("newWindow").checked;
  const origins=BBTR.scopes(rawOrigin,extra),origin=origins[0]||null;
  if(BBTR.hasSensitive(options)&&!confirm("Hassas kayıt seçenekleri açık (varsayılan): oturum çerezleri, tokenlar, storage ve IndexedDB kayıtları, Cache Storage/OPFS dosyaları, Service Worker/Web Locks bilgileri, form değerleri (şifre alanları dahil), React/Vue state, ham HTML ile HTTP/WebSocket/SSE başlık ve gövdeleri düz metin olarak kaydedilecek. İstemediğin seçenekleri kapatabilirsin. Arşivi yalnızca kendi projende kullan ve güvenmediğin kişilerle paylaşma. Devam edilsin mi?"))return;
  let permitted=true;try{if(chrome.permissions&&typeof chrome.permissions.contains==="function")permitted=await chrome.permissions.contains({origins:["http://*/*","https://*/*"]});}catch(_){permitted=true;}
  if(!permitted)throw new Error("Tüm siteler izni verilmedi. Eklentiyi chrome://extensions sayfasından yeniden yükleyip site erişimini tüm siteler yap.");
  await chrome.storage.local.set({settings:{origin:origin||"",origins,options,openWindow}});
  await api("START",{origin:origin||"",origins,options,openWindow});
  message(openWindow?"Kayıt başladı. Yeni Chrome penceresi açıldı; açtığın tüm HTTP(S) sayfaları izleniyor.":(origins.length?"Kayıt başladı. Projende gezinmeye devam edebilirsin.":"Kayıt başladı. Tüm HTTP(S) sayfaları izleniyor."));
});
$("stop").onclick=()=>action($("stop"),async()=>{await api("STOP");message("Kayıt durduruldu. ZIP dosyasını aşağıdan indirebilirsin.");});
$("snapshot").onclick=()=>action($("snapshot"),async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});await api("SCREENSHOT",{windowId:tab.windowId});message("Ekran görüntüsü kaydedildi.");});
$("refresh").onclick=()=>archives().catch(e=>message(e.message,true));
$("reset").onclick=()=>{setOptions(BBTR.DEFAULTS);setModeUI(BBTR.DEFAULTS.captureMode);};
(async()=>{
  try{const {settings}=await chrome.storage.local.get("settings");const opts=BBTR.options(settings?.options);setOptions(opts);setModeUI(opts.captureMode);$("origin").value=settings?.origin||"";$("origins").value=(settings?.origins||[]).slice(1).join("\n");$("newWindow").checked=settings?.openWindow!==false;
    await render();await archives();
  }catch(e){message(e.message,true);}
})();
setInterval(()=>{if(!busy)render().catch(()=>{});},1200);
