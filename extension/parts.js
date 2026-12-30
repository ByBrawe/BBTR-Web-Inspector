"use strict";
const $=id=>document.getElementById(id);
const statusEl=$("progress");
const fmtBytes=b=>(b||0)>=1024*1024?((b||0)/1024/1024).toFixed(1)+" MB":Math.round((b||0)/1024)+" KB";
const sessionId=new URLSearchParams(location.search).get("id");
let session=null,lastId=0,partNo=0,eventCount=0,busy=false,finished=false;
function status(text,error=false){statusEl.textContent=text;statusEl.className="hint"+(error?" error":"");}
function stamp(){return new Date(session.startedAt).toISOString().replace(/[:.]/g,"-");}
function partMeta(n,rows){
  const categories={};for(const e of rows)categories[e.category]=(categories[e.category]||0)+1;
  let bytes=0;try{bytes=new TextEncoder().encode(JSON.stringify(rows)).length;}catch(_){}
  return {...session,part:n,categories,count:rows.length,bytes};
}
function partBlob(n,rows){return BBTREXPORT.build(partMeta(n,rows),rows);}
function lock(){busy=true;for(const b of document.querySelectorAll("button"))b.disabled=true;}
function unlock(){busy=false;$("single").disabled=!session;$("save").disabled=!session||typeof window.showDirectoryPicker!=="function";$("next").disabled=!session||finished;$("index").disabled=!session;}
async function single(){
  if(busy||!session)return;lock();
  try{
    status("Tek ZIP hazırlanıyor…");
    const events=await BBTRDB.getEvents(sessionId);
    await BBTRDownload.download(BBTREXPORT.build(session,events),"BBTR-Inspector-"+stamp()+".zip");
    status("ZIP indirme başlatıldı.");
  }catch(e){status(e.message||String(e),true);}finally{unlock();}
}
async function saveFolder(){
  if(busy||!session)return;
  if(typeof window.showDirectoryPicker!=="function"){status("Bu tarayıcı klasör seçimini desteklemiyor; parçaları sırayla indir.",true);return;}
  lock();
  try{
    const root=await window.showDirectoryPicker({mode:"readwrite"});
    const dir=await root.getDirectoryHandle("BBTR-"+session.id+"-"+Date.now(),{create:true});
    const write=async(name,data)=>{const h=await dir.getFileHandle(name,{create:true}),w=await h.createWritable();try{await w.write(data);}finally{await w.close();}};
    let last=0,n=0,total=0;
    for(;;){
      const rows=await BBTRDB.page(sessionId,last);if(!rows.length)break;
      last=rows[rows.length-1].id;n++;total+=rows.length;
      await write("part-"+String(n).padStart(5,"0")+".zip",partBlob(n,rows));
      status(total+" / "+session.count+" olay aktarıldı.");
    }
    if(total!==session.count)throw new Error("Olay sayısı eşleşmedi. Kaydı silmeden yeniden deneyin.");
    await write("index.json",JSON.stringify({session,parts:n,events:total},null,2));
    status(n+" parça kaydedildi. Toplam "+total+" olay.");
  }catch(e){
    if(e&&e.name==="AbortError")status("Klasör seçimi iptal edildi.");
    else status(e.message||String(e),true);
  }finally{unlock();}
}
async function nextPart(){
  if(busy||finished||!session)return;lock();
  try{
    const rows=await BBTRDB.page(sessionId,lastId);
    if(!rows.length){
      if(eventCount!==session.count)throw new Error("Olay sayısı eşleşmedi. Kaydı silmeden yeniden deneyin.");
      finished=true;$("next").hidden=true;$("index").hidden=false;
      status(partNo+" parça indirildi. Toplam "+eventCount+" olay. index.json dosyasını da indirebilirsin.");
      return;
    }
    const n=partNo+1,nextCount=eventCount+rows.length,nextLast=rows[rows.length-1].id;
    if(nextCount>session.count)throw new Error("Olay sayısı beklenenden fazla. Kayıt bozulmuş olabilir.");
    await BBTRDownload.download(partBlob(n,rows),"BBTR-"+stamp()+"-part-"+String(n).padStart(5,"0")+".zip");
    lastId=nextLast;partNo=n;eventCount=nextCount;
    if(eventCount===session.count){
      finished=true;$("next").hidden=true;$("index").hidden=false;
      status(partNo+" parça indirildi. Toplam "+eventCount+" olay. index.json dosyasını da indirebilirsin.");
    }else{
      $("next").textContent=(partNo+1)+". parçayı indir";
      status(partNo+". parça indirildi ("+eventCount+" / "+session.count+" olay). Sonraki parça için dokun.");
    }
  }catch(e){status(e.message||String(e),true);}
  finally{unlock();}
}
async function indexFile(){
  if(busy||!session)return;lock();
  try{
    await BBTRDownload.download(new Blob([JSON.stringify({session,parts:partNo,events:eventCount},null,2)],{type:"application/json"}),"BBTR-"+stamp()+"-index.json");
    status("index.json indirme başlatıldı.");
  }catch(e){status(e.message||String(e),true);}finally{unlock();}
}
$("single").onclick=single;$("save").onclick=saveFolder;$("next").onclick=nextPart;$("index").onclick=indexFile;
(async()=>{
  try{
    session=await BBTRDB.getSession(sessionId);
    if(!session?.endedAt)throw new Error("Tamamlanmış kayıt bulunamadı.");
    $("sessionInfo").textContent=((session.origins&&session.origins.length?session.origins:session.origin?[session.origin]:[]).join(" · ")||"Tüm sayfalar")+" · "+session.count+" olay · "+fmtBytes(session.bytes);
    const directory=typeof window.showDirectoryPicker==="function";
    $("directoryBox").hidden=!directory;$("sequentialBox").hidden=directory;
    status(directory?"Klasör seçerek veya tek ZIP indirerek dışa aktarabilirsin.":"Klasör seçimi bu tarayıcıda yok; tek ZIP veya parçalı indirebilirsin.");
    unlock();
  }catch(e){status(e.message||String(e),true);}
})();
