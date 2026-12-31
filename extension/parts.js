"use strict";
const $=id=>document.getElementById(id);
const statusEl=$("progress");
const fmtBytes=b=>(b||0)>=1024*1024?((b||0)/1024/1024).toFixed(1)+" MB":Math.round((b||0)/1024)+" KB";
const sessionId=new URLSearchParams(location.search).get("id");
let session=null,lastId=0,partNo=0,eventCount=0,rawScanned=0,busy=false,finished=false;
let scanning=false,scanInfo=null,allCategories=[],selectedCats=new Set(),seqOpts=null;
function emptyStats(){return {scanned:0,categoryExcluded:0,skippedLarge:0,exported:0,trimmedFields:0,trimmedChars:0,originalBytes:0,exportedBytes:0,extractedFields:0,contentFiles:0,contentReused:0,contentBytes:0};}
let aggStats=emptyStats();
function status(text,error=false){statusEl.textContent=text;statusEl.className="hint"+(error?" error":"");}
function stamp(){return new Date(session.startedAt).toISOString().replace(/[:.]/g,"-");}
function snapshot(){return {...session};}
function partMeta(n,rows){
  const categories={};for(const e of rows)categories[e.category]=(categories[e.category]||0)+1;
  let bytes=0;try{bytes=new TextEncoder().encode(JSON.stringify(rows)).length;}catch(_){}
  return {...session,part:n,categories,count:rows.length,bytes};
}
function cloneStats(a){return {...emptyStats(),...a};}
function mergeStats(dst,src){
  for(const k of Object.keys(emptyStats()))dst[k]=(dst[k]||0)+(Number(src&&src[k])||0);
  return dst;
}
function values(){
  const val=(id,def)=>{const e=$(id);return e?e.value:def;};
  return {
    maxEventBytes:Number(val("maxEvent","0"))||0,
    textLimit:Number(val("textLimit","0"))||0,
    report:(()=>{const e=$("optReport");return e?!!e.checked:true;})(),
    extract:(()=>{const e=$("optExtract");return e?!!e.checked:true;})()
  };
}
function currentOptions(){
  const v=values();
  return {...v,categories:allCategories.length?[...selectedCats]:null};
}
function categoriesOk(){return allCategories.length===0||selectedCats.size>0;}
function applyFilter(rows,opts){
  if(typeof BBTREXPORT.filter==="function")return BBTREXPORT.filter(rows,opts);
  return {events:rows.slice(),stats:{...emptyStats(),scanned:rows.length,exported:rows.length}};
}
function buildPart(n,rows,stats,opts){
  const local={...stats};
  return {blob:BBTREXPORT.build(partMeta(n,rows),rows,{...opts,prepared:true,stats:local}),stats:local};
}
function filterMeta(stats,opts){
  const out={
    categories:opts.categories||null,
    maxEventBytes:opts.maxEventBytes||0,
    textLimit:opts.textLimit||0,
    report:opts.report!==false,
    extract:opts.extract!==false
  };
  for(const k of Object.keys(emptyStats()))out[k]=stats[k]||0;
  return out;
}
function lock(){busy=true;for(const b of document.querySelectorAll("button"))b.disabled=true;}
function unlock(){
  busy=false;
  const ready=!!session&&!scanning&&categoriesOk();
  $("single").disabled=!ready;
  $("save").disabled=!ready||typeof window.showDirectoryPicker!=="function";
  $("next").disabled=!ready||finished;
  $("index").disabled=!ready;
  for(const id of ["selectAll","clearAll"]){const b=$(id);if(b)b.disabled=!ready;}
}
function renderCategories(){
  const list=$("categoryList");if(!list)return;
  list.textContent="";
  if(!allCategories.length){
    const p=document.createElement("p");p.className="hint";p.textContent="Kategori bilgisi yok; tüm olaylar seçili.";list.appendChild(p);return;
  }
  for(const cat of allCategories){
    const c=(scanInfo&&scanInfo.categories&&scanInfo.categories[cat])||{count:0,bytes:0};
    const label=document.createElement("label");label.className="opt category-row";
    const cb=document.createElement("input");cb.type="checkbox";cb.value=cat;cb.checked=selectedCats.has(cat);
    cb.onchange=()=>{if(cb.checked)selectedCats.add(cat);else selectedCats.delete(cat);updatePreview();unlock();};
    const text=document.createElement("span");text.className="category-label";text.textContent=cat+" · "+c.count+" olay · ~"+fmtBytes(c.bytes);
    label.appendChild(cb);label.appendChild(text);list.appendChild(label);
  }
}
function updatePreview(){
  const out=$("filterSummary");if(!out)return;
  if(scanning){out.textContent="Kategoriler taranıyor…";return;}
  if(!session)return;
  if(!categoriesOk()){out.textContent="Hiç kategori seçilmedi. Aktarmak için en az bir kategori seç.";return;}
  const v=values();
  const cats=allCategories.length?[...selectedCats]:Object.keys((scanInfo&&scanInfo.categories)||{});
  let count=0,bytes=0,over=0,trim=0,extract=0;
  for(const cat of cats){
    const c=(scanInfo&&scanInfo.categories&&scanInfo.categories[cat])||{count:session.categories?.[cat]||0,bytes:0,extract:0,over:{},strings:{}};
    count+=c.count||0;bytes+=c.bytes||0;extract+=c.extract||0;
    if(v.maxEventBytes)over+=c.over?.[v.maxEventBytes]||0;
    if(v.textLimit)trim+=c.strings?.[v.textLimit]||0;
  }
  if(!allCategories.length){count=session.count||0;bytes=session.bytes||0;extract=(scanInfo&&scanInfo.total&&scanInfo.total.extract)||0;}
  const totalCount=(scanInfo&&scanInfo.total&&scanInfo.total.count)??session.count??count;
  let text="Seçili: "+count+" / "+totalCount+" olay · tahmini ~"+fmtBytes(bytes);
  if(v.maxEventBytes)text+=" · Atlanan: ~"+over;
  if(v.textLimit)text+=" · Kısaltılacak alan: ~"+trim;
  if(v.extract)text+=" · Ayrı dosya/tekrar alanı: ~"+extract;
  out.textContent=text;
}
function bindFilters(){
  const all=$("selectAll");
  if(all)all.onclick=()=>{selectedCats=new Set(allCategories);renderCategories();updatePreview();unlock();};
  const clear=$("clearAll");
  if(clear)clear.onclick=()=>{selectedCats=new Set();renderCategories();updatePreview();unlock();};
  for(const id of ["maxEvent","textLimit","optReport","optExtract"]){const el=$(id);if(el)el.onchange=()=>updatePreview();}
}
async function loadScan(){
  scanning=true;lock();
  updatePreview();
  let info=null;
  try{if(typeof BBTRDB.scan==="function")info=await BBTRDB.scan(sessionId);}catch(_){info=null;}
  if(!info){
    info={total:{count:session.count||0,bytes:session.bytes||0},categories:{}};
    for(const [cat,count] of Object.entries(session.categories||{}))info.categories[cat]={count,bytes:0,over:{},strings:{}};
  }
  scanInfo=info;
  allCategories=Object.keys(info.categories||{}).sort();
  selectedCats=new Set(allCategories);
  renderCategories();
  scanning=false;
  updatePreview();
  unlock();
}
async function single(){
  if(busy||!session||!categoriesOk())return;lock();
  try{
    status("Tek ZIP hazırlanıyor…");
    const opts=currentOptions();
    const events=await BBTRDB.getEvents(sessionId);
    const filtered=applyFilter(events,opts);
    const stats={...filtered.stats};
    const blob=BBTREXPORT.build(session,filtered.events,{...opts,prepared:true,stats});
    await BBTRDownload.download(blob,"BBTR-Inspector-"+stamp()+".zip");
    status("ZIP indirme başlatıldı.");
  }catch(e){status(e.message||String(e),true);}finally{unlock();}
}
async function saveFolder(){
  if(busy||!session||!categoriesOk())return;
  if(typeof window.showDirectoryPicker!=="function"){status("Bu tarayıcı klasör seçimini desteklemiyor; parçaları sırayla indir.",true);return;}
  lock();
  try{
    status("Klasör seçiliyor…");
    const root=await window.showDirectoryPicker({mode:"readwrite"});
    const dir=await root.getDirectoryHandle("BBTR-"+session.id+"-"+Date.now(),{create:true});
    const write=async(name,data)=>{const h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable();try{await w.write(data);}finally{await w.close();}};
    const opts=currentOptions();
    let last=0,n=0,total=0,scanned=0;
    const agg=emptyStats();
    for(;;){
      const rows=await BBTRDB.page(sessionId,last);if(!rows.length)break;
      last=rows[rows.length-1].id;scanned+=rows.length;
      const filtered=applyFilter(rows,opts);
      if(!filtered.events.length){mergeStats(agg,filtered.stats);continue;}
      n++;total+=filtered.events.length;
      const part=buildPart(n,filtered.events,filtered.stats,opts);
      await write("part-"+String(n).padStart(5,"0")+".zip",part.blob);
      mergeStats(agg,part.stats);
      status(total+" olay dışa aktarıldı · "+scanned+" / "+session.count+" olay tarandı.");
    }
    if(scanned!==session.count)throw new Error("Olay sayısı eşleşmedi. Kaydı silmeden yeniden deneyin.");
    await write("index.json",JSON.stringify({session,parts:n,events:total,scannedEvents:scanned,filter:filterMeta(agg,opts)},null,2));
    status(n+" parça kaydedildi. Toplam "+total+" olay.");
  }catch(e){
    if(e&&e.name==="AbortError")status("Klasör seçimi iptal edildi.");
    else status(e.message||String(e),true);
  }finally{unlock();}
}
async function nextPart(){
  if(busy||finished||!session||!categoriesOk())return;lock();
  try{
    const opts=seqOpts||(seqOpts=currentOptions());
    let last=lastId,raw=rawScanned,part=partNo,count=eventCount;
    const agg=cloneStats(aggStats);
    for(;;){
      const rows=await BBTRDB.page(sessionId,last);
      if(!rows.length){
        if(raw!==session.count)throw new Error("Olay sayısı eşleşmedi. Kaydı silmeden yeniden deneyin.");
        lastId=last;rawScanned=raw;partNo=part;eventCount=count;aggStats=agg;
        finished=true;$("next").hidden=true;$("index").hidden=false;
        status(partNo+" parça indirildi. Toplam "+eventCount+" olay. index.json dosyasını da indirebilirsin.");
        return;
      }
      last=rows[rows.length-1].id;raw+=rows.length;
      const filtered=applyFilter(rows,opts);
      if(!filtered.events.length){mergeStats(agg,filtered.stats);continue;}
      const n=part+1,nextCount=count+filtered.events.length;
      if(nextCount>session.count)throw new Error("Olay sayısı beklenenden fazla. Kayıt bozulmuş olabilir.");
      const partResult=buildPart(n,filtered.events,filtered.stats,opts);
      await BBTRDownload.download(partResult.blob,"BBTR-"+stamp()+"-part-"+String(n).padStart(5,"0")+".zip");
      mergeStats(agg,partResult.stats);
      lastId=last;rawScanned=raw;partNo=n;eventCount=nextCount;aggStats=agg;
      if(eventCount===session.count){
        finished=true;$("next").hidden=true;$("index").hidden=false;
        status(partNo+" parça indirildi. Toplam "+eventCount+" olay. index.json dosyasını da indirebilirsin.");
      }else{
        $("next").textContent=(partNo+1)+". parçayı indir";
        status(partNo+". parça indirildi ("+eventCount+" / "+session.count+" olay). Sonraki parça için dokun.");
      }
      return;
    }
  }catch(e){status(e.message||String(e),true);}
  finally{unlock();}
}
async function indexFile(){
  if(busy||!session||!categoriesOk())return;lock();
  try{
    const opts=seqOpts||currentOptions();
    const index={session:snapshot(),parts:partNo,events:eventCount,scannedEvents:rawScanned,filter:filterMeta(aggStats,opts)};
    await BBTRDownload.download(new Blob([JSON.stringify(index,null,2)],{type:"application/json"}),"BBTR-"+stamp()+"-index.json");
    status("index.json indirme başlatıldı.");
  }catch(e){status(e.message||String(e),true);}finally{unlock();}
}
$("single").onclick=single;$("save").onclick=saveFolder;$("next").onclick=nextPart;$("index").onclick=indexFile;
(async()=>{
  try{
    bindFilters();
    status("Kategoriler taranıyor…");
    session=await BBTRDB.getSession(sessionId);
    if(!session?.endedAt)throw new Error("Tamamlanmış kayıt bulunamadı.");
    $("sessionInfo").textContent=((session.origins&&session.origins.length?session.origins:session.origin?[session.origin]:[]).join(" · ")||"Tüm sayfalar")+" · "+session.count+" olay · "+fmtBytes(session.bytes);
    const directory=typeof window.showDirectoryPicker==="function";
    $("directoryBox").hidden=!directory;$("sequentialBox").hidden=directory;
    await loadScan();
    status(directory?"Klasör seçerek veya tek ZIP indirerek dışa aktarabilirsin.":"Klasör seçimi bu tarayıcıda yok; tek ZIP veya parçalı indirebilirsin.");
  }catch(e){scanning=false;status(e.message||String(e),true);unlock();}
})();
