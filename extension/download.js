// Robust downloads for desktop and mobile Chromium extension pages.
(function(g){
  "use strict";
  function safeName(name){
    const base=String(name||"bbtr-indirme.bin").replace(/[\\/:*?"<>|\u0000-\u001f]/g,"_").replace(/\s+/g," ").trim();
    return (base||"bbtr-indirme.bin").slice(0,160);
  }
  function revokeLater(url,ms=180000){
    setTimeout(()=>{try{URL.revokeObjectURL(url);}catch(_){}} ,ms);
  }
  function anchorDownload(blob,filename){
    return new Promise((resolve,reject)=>{
      let url="";
      try{
        if(typeof URL==="undefined"||typeof URL.createObjectURL!=="function")throw new Error("Blob indirme desteklenmiyor.");
        url=URL.createObjectURL(blob);
        const a=document.createElement("a");
        a.href=url;a.download=safeName(filename);a.rel="noopener";a.style.display="none";
        (document.body||document.documentElement).appendChild(a);
        a.click();
        setTimeout(()=>{try{a.remove();}catch(_){}} ,1500);
        revokeLater(url);
        resolve({ok:true,method:"anchor",filename:a.download});
      }catch(e){
        if(url)try{URL.revokeObjectURL(url);}catch(_){}
        reject(e);
      }
    });
  }
  function apiDownload(blob,filename){
    return new Promise((resolve,reject)=>{
      const dl=g.chrome&&g.chrome.downloads;
      if(!dl||typeof dl.download!=="function")return reject(new Error("downloads API yok"));
      let url="";
      try{url=URL.createObjectURL(blob);}catch(e){return reject(e);}
      const name=safeName(filename);
      let settled=false,observed=false,timer=null;
      const fail=err=>{
        if(settled)return;settled=true;
        if(timer){clearTimeout(timer);timer=null;}
        try{URL.revokeObjectURL(url);}catch(_){}
        reject(err instanceof Error?err:new Error(String(err||"İndirme başlatılamadı.")));
      };
      const ok=id=>{
        if(settled){
          if(typeof id==="number"){try{const c=dl.cancel&&dl.cancel(id);if(c&&typeof c.catch==="function")c.catch(()=>{});}catch(_){}}
          return;
        }
        if(typeof id!=="number"){fail(new Error("İndirme kimliği alınamadı."));return;}
        settled=true;if(timer){clearTimeout(timer);timer=null;}
        if(!observed){
          observed=true;
          try{
            const onChanged=delta=>{
              if(!delta||delta.id!==id)return;
              const state=delta.state&&delta.state.current;
              if(state==="complete"){
                try{dl.onChanged.removeListener(onChanged);}catch(_){}
                revokeLater(url,120000);
              }else if(state==="interrupted"){
                try{dl.onChanged.removeListener(onChanged);}catch(_){}
                try{URL.revokeObjectURL(url);}catch(_){}
                const reason=delta.error&&delta.error.current;
                if(reason!=="USER_CANCELED")anchorDownload(blob,name).catch(()=>{});
              }
            };
            if(dl.onChanged&&typeof dl.onChanged.addListener==="function")dl.onChanged.addListener(onChanged);
          }catch(_){}
        }
        resolve({ok:true,method:"downloads",id,filename:name});
      };
      // Some mobile forks expose the API but never call back; do not stall the user.
      timer=setTimeout(()=>fail(new Error("İndirme API'si yanıt vermedi.")),3000);
      if(timer&&typeof timer.unref==="function")timer.unref();
      try{
        const ret=dl.download({url,filename:name,saveAs:false},id=>{
          const err=g.chrome.runtime&&g.chrome.runtime.lastError;
          if(err)fail(new Error(err.message||"İndirme API hatası."));
          else ok(id);
        });
        if(ret&&typeof ret.then==="function")ret.then(ok,fail);
      }catch(e){fail(e);}
    });
  }
  async function download(blob,filename){
    try{return await apiDownload(blob,filename);}
    catch(apiError){
      try{return await anchorDownload(blob,filename);}
      catch(anchorError){throw new Error("İndirme başlatılamadı: "+(anchorError.message||apiError.message||"bilinmeyen hata"));}
    }
  }
  g.BBTRDownload={download,anchorDownload,apiDownload,safeName};
})(globalThis);
