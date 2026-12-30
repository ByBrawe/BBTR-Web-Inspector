(() => {
  "use strict";
  if (globalThis.__BBTR_AGENT) return;
  globalThis.__BBTR_AGENT=true;
  let current=null;
  const C=BBTR;
  const now=()=>Date.now();
  function emit(category,kind,data) {
    const s=current;
    let enabled=false;
    if(s){
      const o=s.options;
      if(category==="user")enabled=o.navigation===true;
      else if(category==="network")enabled=(kind==="exchange"||kind==="websocket"||kind==="sse")?o.httpBodies===true:o.network===true;
      else if(category==="storage"){
        if(["cache-storage","opfs","service-workers","web-locks"].includes(kind))enabled=o.extendedStorage===true;
        else if(kind==="indexeddb-data")enabled=o.storageValues===true||o.indexedDb===true;
        else if(kind==="value-change")enabled=o.storageValues===true;
        else enabled=o.storage===true||o.storageValues===true||o.indexedDb===true||o.extendedStorage===true;
      }
      else if(category==="dom")enabled=kind==="html"?o.htmlSnapshot===true:o.dom===true;
      else if(category==="forms")enabled=o.formValues===true;
      else if(category==="framework")enabled=o.frameworkState===true;
      else enabled=o[category]===true;
    }
    if(!enabled)return;
    if(!s.alive)return;
    if(s.queue.length>=500){s.dropped++;return;}
    s.queue.push({at:now(),category,kind,data});
    if(s.queue.length>=40)void flush(s);
  }
  async function flush(s=current){
    if(!s)return;
    if(s.flushing)return s.pending;
    s.flushing=true;let finish;s.pending=new Promise(r=>finish=r);
    try {
      while(s.queue.length){
        const batch=s.queue.slice(0,50);
        try{
          const r=await chrome.runtime.sendMessage({type:"BATCH",sessionId:s.id,events:batch});
          if(!r?.ok||r.value!==true)break;
          s.queue.splice(0,batch.length);
        } catch(_){break;}
      }
    }finally{s.flushing=false;finish();}
  }
  function on(s,node,type,handler,opts){
    node.addEventListener(type,handler,opts);
    s.cleanup.push(()=>node.removeEventListener(type,handler,opts));
  }
  const safeLabel=s=>/^[-_A-Za-z0-9]{1,64}$/.test(s||"")&&!C.SENSITIVE.test(s)?s:undefined;
  const cleanTag=e=>e?.tagName?.toLowerCase().replace(/[^a-z0-9:-]/g,"").slice(0,40)||"unknown";
  function skeleton(limit=2000){
    let total=0;
    const maxNodes=Number.isFinite(limit)&&limit>0?limit:2000;
    const skip=new Set(["script","style","noscript","template","iframe","object","embed","svg","canvas"]);
    function node(el,depth){
      if(total>=maxNodes||depth>24)return null;
      total++;
      const tag=cleanTag(el),out={tag};
      if(el.ownerDocument===document&&tag!=="script"&&tag!=="style"){
        const r=el.getBoundingClientRect();
        if(r.width>1&&r.height>1&&r.right>=0&&r.bottom>=0&&r.top<innerHeight&&r.left<innerWidth)
          out.rect=[r.left,r.top,r.width,r.height].map(Math.round);
      }
      const role=safeLabel(el.getAttribute("role"));if(role)out.role=role;
      const id=safeLabel(el.id);if(id)out.id=id;
      const classes=Array.from(el.classList||[]).map(safeLabel).filter(Boolean).slice(0,6);if(classes.length)out.classes=classes;
      if(tag==="button"||tag==="input"){const type=safeLabel(el.getAttribute("type"));if(type)out.type=type;}
      if(el.shadowRoot){out.shadow=[];for(const c of el.shadowRoot.children){const n=node(c,depth+1);if(!n)break;out.shadow.push(n);}}
      if(tag==="iframe")try{if(el.contentDocument?.body&&el.contentWindow.location.origin===location.origin)out.frame=node(el.contentDocument.body,depth+1);}catch{}
      if(skip.has(tag))return out;
      const children=[];
      for(const child of el.children){const c=node(child,depth+1);if(!c)break;children.push(c);}
      if(children.length)out.children=children;
      return out;
    }
    return {tree:document.body?node(document.body,0):null,elements:total,viewport:{width:innerWidth,height:innerHeight}};
  }
  function storageInfo(store,full){
    try{
      const keys=[],diagnostic=full?undefined:Object.create(null),values=full?Object.create(null):undefined;
      const limit=full?store.length:Math.min(store.length,150);
      for(let i=0;i<limit;i++){
        const k=store.key(i);if(k===null)continue;
        if(full){keys.push(k);values[k]=store.getItem(k);continue;}
        keys.push(C.safeKey(k));
        if(k.startsWith("bbtr.debug.")&&!C.SENSITIVE.test(k)){
          const raw=store.getItem(k);
          if(raw!==null&&raw.length<=5000){
            let val;try{val=JSON.parse(raw);}catch(_){val=raw;}
            diagnostic[k]=C.safeDiagnostic(val);
          }
        }
      }
      return full?{count:store.length,keys,values}:{count:store.length,keys,diagnostic};
    }catch(_){return {unavailable:true};}
  }
  const storageActive=o=>o.storage===true||o.storageValues===true||o.indexedDb===true||o.extendedStorage===true;
  const EXTENDED_KINDS=[["cacheStorage","cache-storage"],["opfs","opfs"],["serviceWorkers","service-workers"],["webLocks","web-locks"]];
  const TEXT_EXT=/\.(txt|json|js|mjs|cjs|css|html?|xml|svg|md|markdown|csv|tsv|yml|yaml|map|webmanifest|graphql|sql)$/i;
  function withTimeout(promise,ms,fallback=null){
    let timer;return Promise.race([Promise.resolve(promise).catch(()=>fallback),new Promise(resolve=>{timer=setTimeout(()=>resolve(fallback),ms);})]).finally(()=>clearTimeout(timer));
  }
  async function mapLimit(items,limit,fn){
    const out=new Array(items.length);let next=0;
    const runners=Array.from({length:Math.min(Math.max(1,limit),items.length)},async()=>{while(next<items.length){const i=next++;out[i]=await fn(items[i],i);}});
    await Promise.all(runners);return out;
  }
  const textLike=(type,url)=>{
    const ct=String(type||"").toLowerCase();
    if(/^(text\/|application\/(json|javascript|xml|x-www-form-urlencoded|graphql|ld\+json|manifest\+json|sql))/.test(ct)||/\+json|\+xml/.test(ct))return true;
    if(ct)return false;
    try{return TEXT_EXT.test(new URL(url,location.href).pathname);}catch{return TEXT_EXT.test(String(url||""));}
  };
  function headersToObject(h){
    const out={};
    try{if(!h||typeof h.forEach!=="function")return out;h.forEach((v,k)=>{if(Object.keys(out).length<80)out[String(k).slice(0,120)]=String(v).slice(0,1000);});}catch(_){}
    return out;
  }
  async function captureStorageMeta(){
    const out={};
    try{if(navigator.storage?.estimate){const e=await navigator.storage.estimate();out.estimate={usage:Number.isFinite(e.usage)?e.usage:null,quota:Number.isFinite(e.quota)?e.quota:null};
      if(e.usageDetails&&typeof e.usageDetails==="object"){const d={};for(const [k,v] of Object.entries(e.usageDetails).slice(0,20))if(Number.isFinite(v))d[k.slice(0,60)]=v;out.estimate.usageDetails=d;}}}catch(_){}
    try{if(navigator.storage?.persisted)out.persisted=await navigator.storage.persisted();}catch(_){}
    return out;
  }
  async function captureCacheStorage(lim){
    if(typeof caches==="undefined"||!caches?.keys)return null;
    const L=lim||C.mode().cache;
    const allNames=await caches.keys();
    const names=allNames.slice(0,L.caches);
    const out={totalCaches:allNames.length,truncated:allNames.length>names.length,caches:[],entries:0};
    let entryLeft=L.entries,bodyLeft=L.totalChars;
    for(const name of names){
      const cache=await caches.open(name);
      const reqs=await cache.keys();
      const view={name:String(name).slice(0,200),totalRequests:reqs.length,truncated:reqs.length>L.perCache,entries:[]};
      for(const req of reqs){
        if(entryLeft<=0||view.entries.length>=L.perCache){view.truncated=true;break;}
        entryLeft--;out.entries++;
        const entry={url:String(req.url).slice(0,1200),method:req.method||"GET",requestHeaders:headersToObject(req.headers)};
        try{
          const res=await cache.match(req);
          if(!res){entry.response=null;}
          else{
            const rinfo={status:res.status,statusText:String(res.statusText||"").slice(0,80),type:res.type||"",redirected:!!res.redirected,headers:headersToObject(res.headers)};
            if(!res.status)rinfo.bodySkipped="opaque";
            else if(textLike(res.headers.get("content-type"),req.url)){
              if(bodyLeft<=0)rinfo.bodySkipped="limit";
              else{
                const text=await res.clone().text(),max=Math.min(L.entryChars,bodyLeft);
                rinfo.body=text.slice(0,max);rinfo.bodyLength=text.length;
                if(text.length>max){rinfo.bodyTruncated=true;bodyLeft=0;}else bodyLeft-=text.length;
              }
            }else rinfo.bodySkipped="binary";
            entry.response=rinfo;
          }
        }catch(e){entry.responseError=String(e?.name||"error").slice(0,60);}
        view.entries.push(entry);
      }
      out.caches.push(view);
    }
    return out;
  }
  async function captureOpfs(lim){
    let root;try{root=await navigator.storage?.getDirectory?.();}catch{return null;}
    if(!root||typeof root.entries!=="function")return null;
    const L=lim||C.mode().opfs;
    let left=L.entries,contentLeft=L.totalChars,total=0;
    const out={entries:[],truncated:false,totalEntries:0};
    async function walk(handle,prefix,depth){
      if(depth>L.depth){out.truncated=true;return;}
      try{
        for await(const [name,child] of handle.entries()){
          total++;
          if(left<=0){out.truncated=true;return;}
          left--;
          const path=(prefix?prefix+"/"+name:String(name)).slice(0,1000);
          if(child.kind==="directory"){
            out.entries.push({path,kind:"directory"});
            await walk(child,path,depth+1);
          }else{
            const file=await child.getFile();
            const e={path,kind:"file",size:file.size,type:String(file.type||"").slice(0,120),lastModified:file.lastModified||null};
            if(textLike(e.type,path)){
              if(contentLeft<=0)e.contentSkipped="limit";
              else if(file.size>L.maxFile)e.contentOmitted="too-large";
              else{
                const max=Math.min(L.fileChars,contentLeft),probe=file.slice(0,Math.min(file.size,max+1));
                const text=await probe.text();
                e.content=text.slice(0,max);e.contentLength=file.size;
                if(file.size>max||text.length>max)e.contentTruncated=true;
                contentLeft-=Math.min(text.length,max);
              }
            }else e.contentSkipped="binary";
            out.entries.push(e);
          }
          if(left<=0){out.truncated=true;return;}
        }
      }catch(_){out.truncated=true;}
    }
    await walk(root,"",0);
    out.totalEntries=total;
    return out;
  }
  async function captureServiceWorkers(){
    const sw=navigator.serviceWorker;if(!sw?.getRegistrations)return null;
    const view=w=>w?{scriptURL:String(w.scriptURL||"").slice(0,1000),state:w.state||null}:null;
    const regs=(await sw.getRegistrations()).slice(0,20).map(r=>({scope:String(r.scope||"").slice(0,500),updateViaCache:r.updateViaCache||null,active:view(r.active),waiting:view(r.waiting),installing:view(r.installing)}));
    return {registrations:regs,controller:view(sw.controller)};
  }
  async function captureWebLocks(){
    if(!navigator.locks?.query)return null;
    const view=list=>Array.isArray(list)?list.slice(0,100).map(l=>({name:String(l.name??"").slice(0,200),mode:l.mode||null,clientId:String(l.clientId||"").slice(0,100)})):[];
    const res=await navigator.locks.query();
    return {held:view(res?.held),pending:view(res?.pending)};
  }
  async function collectStorage(s){
    const full=!!s.options.storageValues;
    const cap=s.capture||C.mode(s.options.captureMode);
    const idb=cap.idb;
    const info={};
    for(const k of ["local","session"])try{info[k]=storageInfo(window[k+"Storage"],full);}catch{info[k]={unavailable:true};}
    try{if(indexedDB.databases){const dbs=await indexedDB.databases();
      const versionList=JSON.stringify(dbs);
      if(s.versionList!==versionList){
        const candidates=dbs.filter(d=>d.name?.startsWith('bbtr.debug.')).slice(0,idb.debugDbs);
        const result=await Promise.all(candidates.map(d=>BBTRSchema(indexedDB,d,C.safeKey,idb)));
        s.schemas=result.filter(Boolean);s.versionList=versionList;
      }
      if(full&&typeof BBTRSchemaDump==="function"){
        const candidates=dbs.filter(d=>d.name?.startsWith('bbtr.debug.')).slice(0,idb.debugDbs);
        const dumps=await mapLimit(candidates,4,d=>BBTRSchemaDump(indexedDB,d,C.safeKey,undefined,undefined,undefined,undefined,idb).catch(()=>null));
        const data=dumps.filter(Boolean);if(data.length)info.debugData=data;
      }
      if(s.options.indexedDb===true&&typeof BBTRSchemaDumpAny==="function"){
        const allCandidates=dbs.filter(d=>typeof d.name==="string"&&d.name).slice(0,idb.dbs);
        const allDumps=await mapLimit(allCandidates,6,d=>BBTRSchemaDumpAny(indexedDB,d,C.safeKey,undefined,undefined,undefined,undefined,idb).catch(()=>null));
        const allData=allDumps.filter(Boolean);info.indexedDbData=allData;
        info.indexedDbInfo={totalDatabases:dbs.length,attempted:allCandidates.length,captured:allData.length,limited:dbs.length>idb.dbs};
      }
      info.debugSchemas=s.schemas;info.indexedDBTotal=dbs.length;info.indexedDB=dbs.slice(0,200).map(d=>({name:C.safeKey(d.name||""),version:d.version}));}}catch(_){}
    try{if(globalThis.caches){const names=await caches.keys();info.cacheNames=names.slice(0,60).map(C.safeKey);}}catch(_){}
    try{info.cookiesEnabled=navigator.cookieEnabled;}catch(_){}
    info.storageApi=await withTimeout(captureStorageMeta(),1500,{});
    if(s.options.extendedStorage===true){
      const [cs,op,sw,lk]=await Promise.all([
        withTimeout(captureCacheStorage(cap.cache),cap.extTimeoutMs),withTimeout(captureOpfs(cap.opfs),cap.extTimeoutMs),
        withTimeout(captureServiceWorkers(),2000),withTimeout(captureWebLocks(),1500)
      ]);
      const ext={};if(cs)ext.cacheStorage=cs;if(op)ext.opfs=op;if(sw)ext.serviceWorkers=sw;if(lk)ext.webLocks=lk;
      if(Object.keys(ext).length)info.extended=ext;
    }
    if(current!==s)return;
    const serial=JSON.stringify(info);
    if(serial===s.lastStorage)return;
    const prev=s.lastStorage?JSON.parse(s.lastStorage):null;
    if(prev){for(const area of ["local","session"]){
      if(full){
        const a=prev[area]?.values||{},b=info[area]?.values||{},changes=[];
        for(const k of new Set([...Object.keys(a),...Object.keys(b)]))if(a[k]!==b[k])changes.push({key:k,old:a[k]??null,new:b[k]??null});
        const added=Object.keys(b).filter(x=>!(x in a)),removed=Object.keys(a).filter(x=>!(x in b));
        emit("storage","changes",{area,changes,added,removed});
      }else{
        const changes=BBTRObserve.delta(prev[area]?.diagnostic,info[area]?.diagnostic);
        const a=prev[area]?.keys||[],b=info[area]?.keys||[];
        emit("storage","changes",{area,changes,added:b.filter(x=>!a.includes(x)),removed:a.filter(x=>!b.includes(x))});
      }
    }}
    const prevExt=prev?.extended,nextExt=info.extended;
    if(s.options.extendedStorage===true&&prev&&JSON.stringify(prevExt)!==JSON.stringify(nextExt)){
      const cur=nextExt||{},old=prevExt||{};
      for(const [key,kind] of EXTENDED_KINDS)if(JSON.stringify(cur[key])!==JSON.stringify(old[key]))emit("storage",kind,cur[key]??{removed:true});
    }
    if(prev&&full&&JSON.stringify(prev.debugData)!==JSON.stringify(info.debugData))emit("storage","indexeddb-data",{scope:"debug",databases:info.debugData||[]});
    if(prev&&s.options.indexedDb===true&&JSON.stringify(prev.indexedDbData)!==JSON.stringify(info.indexedDbData)){
      const oldMap=new Map((prev.indexedDbData||[]).map(d=>[d.name,d]));
      const changed=[],changedNames=[];
      for(const d of info.indexedDbData||[]){if(JSON.stringify(oldMap.get(d.name))!==JSON.stringify(d)){changed.push(d);changedNames.push(d.name);}oldMap.delete(d.name);}
      emit("storage","indexeddb-data",{scope:"all",databases:changed,changed:changedNames,removed:[...oldMap.keys()],totalDatabases:info.indexedDBTotal??null,limited:!!info.indexedDbInfo?.limited});
    }
    let inventory=info;
    if(prev){
      inventory={...info};delete inventory.indexedDbData;delete inventory.debugData;delete inventory.extended;
      if(info.indexedDbData)inventory.indexedDbSummary={captured:info.indexedDbData.length,totalDatabases:info.indexedDBTotal??null,limited:!!info.indexedDbInfo?.limited,
        databases:info.indexedDbData.map(d=>({name:d.name,version:d.version,stores:d.stats?.stores??d.stores?.length??0,rows:d.stats?.rows??0,chars:d.stats?.chars??0,truncated:!!d.truncated}))};
      if(info.extended)inventory.extendedSummary=Object.keys(info.extended);
    }
    s.lastStorage=serial;emit("storage","inventory",inventory);
  }
  async function takeStorage(){
    const s=current;if(!s)return;
    if(s.storageJob){s.storageAgain=true;return s.storageJob;}
    const job=(async()=>{do{s.storageAgain=false;await collectStorage(s);}while(s.storageAgain&&current===s&&s.alive);})();
    s.storageJob=job;
    try{await job;}finally{if(s.storageJob===job)s.storageJob=null;}
  }
  function resource(entry){
    const s=current;if(!s)return;
    const kind=entry.initiatorType,url=C.safeUrl(entry.name,s.origin);
    const data={url,initiator:kind,durationMs:Math.round(entry.duration),transferBytes:entry.transferSize||0,decodedBytes:entry.decodedBodySize||0};
    const same=(()=>{try{return new URL(entry.name).origin===s.origin;}catch(_){return false;}})();
    if(same){
      if(s.options.performance){
        const ms=(a,b)=>a>0&&b>=a?Math.round((b-a)*100)/100:null;
        emit("performance","resource-timing",{...data,protocol:entry.nextHopProtocol||null,
          startMs:Math.round(entry.startTime),dnsMs:ms(entry.domainLookupStart,entry.domainLookupEnd),
          connectMs:ms(entry.connectStart,entry.connectEnd),tlsMs:ms(entry.secureConnectionStart,entry.connectEnd),
          ttfbMs:ms(entry.requestStart,entry.responseStart),downloadMs:ms(entry.responseStart,entry.responseEnd),
          status:entry.responseStatus||null,encodedBytes:entry.encodedBodySize||0});
      }
      let ext="";try{ext=new URL(entry.name).pathname.split(".").pop().toLowerCase();}catch(_){}
      if(kind==="script"||["js","mjs","wasm"].includes(ext))emit("scripts","resource",data);
      if(ext==="css"||kind==="css")emit("styles","resource",data);
      if(kind==="img"||["png","jpg","jpeg","svg","gif","ico","webp","avif","woff","woff2","ttf"].includes(ext))emit("images","resource",data);
    }
    if(s.options.performance){
      s.resourceTotals.count++;s.resourceTotals.durationMs+=Math.round(entry.duration);s.resourceTotals.transferBytes+=entry.transferSize||0;
    }
  }
  function perfInfo(){
    const s=current;if(!s)return;
    const nav=performance.getEntriesByType("navigation")[0];
    emit("performance","metrics",{elapsedMs:Math.round(performance.now()),resources:{...s.resourceTotals},longTasks:{...s.longTasks},navigation:nav?{domContentLoaded:Math.round(nav.domContentLoadedEventEnd),load:Math.round(nav.loadEventEnd),responseStart:Math.round(nav.responseStart),type:nav.type}:null});
  }
  function visualSample(){
    const s=current;if(!s)return;
    if(s.options.styles){
      const samples=[];
      for(const e of document.querySelectorAll("main,header,footer,nav,section,article,button,h1,h2,input")){
        if(samples.length>=70)break;
        const st=getComputedStyle(e);
        samples.push({tag:cleanTag(e),id:safeLabel(e.id),display:st.display,position:st.position,visibility:st.visibility,fontSize:st.fontSize,fontWeight:st.fontWeight,color:st.color,backgroundColor:st.backgroundColor,width:st.width,height:st.height});
      }
      emit("styles","computed-sample",{samples});
    }
    if(s.options.images){
      const items=[...document.images].slice(0,100).map(e=>({url:C.safeUrl(e.currentSrc||e.src,s.origin),width:e.naturalWidth,height:e.naturalHeight,loaded:e.complete}));
      emit("images","inventory",{items});
    }
    if(s.options.animations){
      let animations=[];try{animations=document.getAnimations().slice(0,100).map(a=>({state:a.playState,currentTime:typeof a.currentTime==="number"?Math.round(a.currentTime):null,playbackRate:a.playbackRate,type:a.constructor?.name}));}catch(_){}
      emit("animations","sample",{animations});
    }
  }
  function emitHtml(s,force=false){
    if(!s.options.dom||!s.options.htmlSnapshot)return;
    const t=now();if(!force&&s.lastHtmlAt&&t-s.lastHtmlAt<3000)return;
    let html="";try{html=String(document.documentElement?.outerHTML||"");}catch(_){}
    let h=2166136261;for(let i=0;i<html.length;i++){h^=html.charCodeAt(i);h=Math.imul(h,16777619);}
    const finger=(h>>>0).toString(36)+":"+html.length;
    if(finger===s.lastHtmlHash)return;
    s.lastHtmlHash=finger;s.lastHtmlAt=t;
    const max=Number.isFinite(s.capture?.dom?.htmlMax)?s.capture.dom.htmlMax:500000;
    emit("dom","html",{url:C.safeUrl(location.href,s.origin),html:html.slice(0,max),length:html.length,truncated:html.length>max});
  }
  function sample(force=false){
    const s=current;if(!s)return;
    if(s.options.dom&&(force||s.mutations.total>0)){
      emit("dom","snapshot",skeleton(s.capture?.dom?.nodes||2000));
      emit("dom","mutation-summary",{...s.mutations});s.mutations={total:0,children:0,attributes:0,text:0};
    }
    emitHtml(s,false);
    if(s.options.performance)perfInfo();
    if(storageActive(s.options))void takeStorage();
    visualSample();
    if(s.options.navigation){
      const url=C.safeUrl(location.href,s.origin);
      if(url!==s.lastUrl){emit("navigation","route-change",{from:s.lastUrl,to:url});s.lastUrl=url;}
    }
  }
  async function start(m){
    if(location.origin!==m.origin)return {ok:false};
    if(current?.id===m.sessionId)return {ok:true};
    if(current)await stop(current.id);
    const opts=C.options(m.options);
    const s=current={alive:true,id:m.sessionId,origin:m.origin,options:opts,capture:C.mode(opts.captureMode),queue:[],cleanup:[],flushing:false,dropped:0,mutations:{total:0,children:0,attributes:0,text:0},lastUrl:C.safeUrl(location.href,m.origin),lastStorage:null,resourceTotals:{count:0,durationMs:0,transferBytes:0},longTasks:{count:0,durationMs:0}};
    emit("navigation","page",{url:s.lastUrl,visibility:document.visibilityState});
    try{
      const nav=navigator,scr=globalThis.screen||{};
      let timezone=null;try{timezone=Intl.DateTimeFormat().resolvedOptions().timeZone||null;}catch(_){}
      let colorScheme=null,reducedMotion=null;try{colorScheme=globalThis.matchMedia?.("(prefers-color-scheme: dark)")?.matches?"dark":"light";reducedMotion=!!globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;}catch(_){}
      emit("navigation","environment",{
        url:s.lastUrl,userAgent:nav.userAgent||null,language:nav.language||null,languages:(nav.languages||[]).slice(0,10),
        platform:nav.platform||null,timezone,timezoneOffset:new Date().getTimezoneOffset(),
        title:String(document.title||"").slice(0,200),referrer:document.referrer?C.safeUrl(document.referrer,s.origin):null,
        readyState:document.readyState||null,visibility:document.visibilityState||null,
        colorScheme,reducedMotion,crossOriginIsolated:globalThis.crossOriginIsolated===true,webdriver:nav.webdriver===true,
        cookieEnabled:nav.cookieEnabled!==false,
        screen:{width:scr.width??null,height:scr.height??null,availWidth:scr.availWidth??null,availHeight:scr.availHeight??null,colorDepth:scr.colorDepth??null},
        viewport:{width:innerWidth,height:innerHeight,devicePixelRatio:globalThis.devicePixelRatio??1},
        hardwareConcurrency:nav.hardwareConcurrency??null,deviceMemory:nav.deviceMemory??null,
        online:nav.onLine!==false,touch:(nav.maxTouchPoints||0)>0
      });
    }catch(_){}
    try{window.dispatchEvent(new CustomEvent("bbtr:page-config",{detail:JSON.stringify({httpBodies:s.options.httpBodies===true,storageValues:s.options.storageValues===true,console:s.options.console===true,frameworkState:s.options.frameworkState===true,framework:s.capture.framework})}));}catch(_){}
    on(s,window,"bbtr:page-hook",e=>{
      const st=current;if(!st||!st.alive)return;
      let d;try{d=JSON.parse(e.detail);}catch(_){return;}
      if(!d||typeof d!=="object")return;
      if(d.type==="http"){
        if(!st.options.httpBodies)return;
        const {type,...data}=d;emit("network","exchange",data);
      }else if(d.type==="ws"||d.type==="sse"){
        if(!st.options.httpBodies)return;
        const {type,...data}=d;emit("network",type==="ws"?"websocket":"sse",data);
      }else if(d.type==="storage-change"){
        if(!st.options.storageValues)return;
        const {type,...data}=d;emit("storage","value-change",{...data,old:data.old??null,new:data.new??null});
      }else if(d.type==="console"){
        if(!st.options.console)return;
        const {type,...data}=d;
        emit("console",/^(log|info|warn|error|debug)$/.test(data.level||"")?data.level:"log",{text:String(data.text??"").slice(0,2000)});
      }else if(d.type==="framework"){
        if(!st.options.frameworkState)return;
        const {type,...data}=d;
        const kind=/^(react|vue2?|vue3|angular|svelte|next)$/.test(data.framework||"")?data.framework:"unknown";
        emit("framework",kind,data);
      }
    });
    if(s.options.navigation){
      on(s,document,"click",e=>{const t=e.target instanceof Element?e.target.closest("a,button,input,select,textarea,[role=button]")||e.target:null;if(!t)return;const data={x:Math.round(e.clientX),y:Math.round(e.clientY),tag:cleanTag(t),id:safeLabel(t.id),role:safeLabel(t.getAttribute("role"))};if(t.tagName==="A")data.destination=C.safeUrl(t.href,s.origin);emit("user","click",data);},true);
      let lastScroll=0;on(s,window,"scroll",()=>{if(now()-lastScroll<1200)return;lastScroll=now();emit("user","scroll",{x:Math.round(scrollX),y:Math.round(scrollY)});},{passive:true});
      on(s,document,"visibilitychange",()=>emit("navigation","visibility",{state:document.visibilityState}));
      on(s,window,"popstate",()=>sample());on(s,window,"hashchange",()=>sample());
      on(s,document,"submit",()=>emit("user","submit",{}),true);
    }
    if(s.options.dom){
      const mo=new MutationObserver(list=>{for(const m of list){s.mutations.total++;if(m.type==="childList")s.mutations.children++;else if(m.type==="attributes")s.mutations.attributes++;else s.mutations.text++;}});
      mo.observe(document.documentElement,{subtree:true,childList:true,attributes:true,characterData:true});s.cleanup.push(()=>mo.disconnect());
    }
    if(s.options.errors){
      on(s,window,"error",e=>emit("errors","window-error",{type:e.error?.name||"resource-error",message:String(e.message||e.error?.message||"").slice(0,1000),stack:String(e.error?.stack||"").slice(0,4000),source:e.filename?C.safeUrl(e.filename,s.origin):null,line:e.lineno||null,column:e.colno||null}),true);
      on(s,window,"unhandledrejection",e=>{const r=e?.reason;emit("errors","unhandled-rejection",{name:String(r?.name||typeof r||"").slice(0,80),message:String(r?.message??r??"").slice(0,1000),stack:String(r?.stack||"").slice(0,4000)});});
    }
    if(s.options.appState)on(s,document,"bbtr:diagnostic",e=>{
      if(!e.detail||typeof e.detail!=="object")return;
      const kind=safeLabel(e.detail.kind)||"app";
      const data=C.safeDiagnostic(e.detail.data);
      if(kind==="policy"&&data?.name){
        s.policies??=new Map();const before=s.policies.get(data.name);
        if(before)data.changes=BBTRObserve.delta(before,data);
        s.policies.set(data.name,{...data,changes:undefined});
      }
      if(kind==="state"&&data?.name&&data?.values){
        s.states??=new Map();const prior=s.states.get(data.name);if(prior)data.changes=BBTRObserve.delta(prior,data.values);
        if(s.states.size<100||prior)s.states.set(data.name,data.values);
      }
      emit("appState",kind,data);
    });
    if(storageActive(s.options))on(s,window,"storage",()=>void takeStorage());
    if(s.options.performance||s.options.scripts||s.options.styles||s.options.images){
      performance.getEntriesByType("resource").forEach(resource);
      try{const p=new PerformanceObserver(list=>list.getEntries().forEach(resource));p.observe({entryTypes:["resource"]});s.cleanup.push(()=>p.disconnect());}catch(_){}
    }
    if(s.options.performance)try{const p=new PerformanceObserver(list=>{for(const e of list.getEntries()){s.longTasks.count++;s.longTasks.durationMs+=Math.round(e.duration);}});p.observe({entryTypes:["longtask"]});s.cleanup.push(()=>p.disconnect());}catch(_){}
    BBTRObserve.observe(s,(...args)=>{if(s===current)emit(...args);},on,C);
    const heartbeat=setInterval(()=>{if(current===s&&s.options.navigation){const u=C.safeUrl(location.href,s.origin);if(u!==s.lastUrl){emit("navigation","route-change",{from:s.lastUrl,to:u});s.lastUrl=u;}}},500);
    const sampleTimer=setInterval(()=>sample(),5000);
    const flushTimer=setInterval(()=>void flush(s),1500);
    s.cleanup.push(()=>clearInterval(heartbeat),()=>clearInterval(sampleTimer),()=>clearInterval(flushTimer));
    let dirty=false;
    if(s.options.dom){
      for(const event of ["scroll","resize","click","toggle","popstate"])on(s,window,event,()=>{dirty=true;},true);
      const t=setInterval(()=>{if(!document.hidden&&(dirty||s.mutations.total)){dirty=false;sample(true);}},1250);
      s.cleanup.push(()=>clearInterval(t));
    }
    on(s,document,"visibilitychange",()=>{if(document.hidden)void flush(s);});
    on(s,window,"pagehide",()=>{sample();void flush(s);});
    sample(true);void flush(s);return {ok:true};
  }
  async function stop(id){
    const s=current;if(!s||s.id!==id)return;
    sample(true);
    emitHtml(s,true);
    if(storageActive(s.options))await takeStorage();
    try{window.dispatchEvent(new CustomEvent("bbtr:page-config",{detail:JSON.stringify({httpBodies:false,storageValues:false,console:false,frameworkState:false})}));}catch(_){}
    s.cleanup.forEach(f=>f());
    // Existing in-flight flush can finish before this final flush.
    if(s.flushing)await s.pending;
    s.alive=false;
    for(let tries=0;tries<3&&s.queue.length;tries++)await flush(s);
    current=null;return {dropped:s.dropped+s.queue.length};
  }
  chrome.runtime.onMessage.addListener((m,sender,respond)=>{
    if(sender.id!==chrome.runtime.id)return;
    if(m.type==="AGENT_START"){start(m).then(respond,e=>respond({ok:false,error:String(e?.message||e)}));return true;}
    if(m.type==="AGENT_STOP"){stop(m.sessionId).then(result=>respond({ok:true,...result}),e=>respond({ok:false,error:String(e?.message||e)}));return true;}
  });
})();
