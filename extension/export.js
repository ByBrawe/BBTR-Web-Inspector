(function(g){
  "use strict";
  const pretty=x=>JSON.stringify(x,null,2);
  const compact=x=>JSON.stringify(x);
  const esc=BBTR.escapeHtml;
  const scopeLabel=s=>(s.origins&&s.origins.length?s.origins:s.origin?[s.origin]:[]).join(" · ")||"Tüm sayfalar";
  function summary(session,events){
    const map=new Map();
    for(const e of events){if(e.category==="network"){const key=e.tabId+":"+e.data.requestId;if(e.kind==="start")map.set(key,e);else if(map.has(key)){const start=map.get(key);e.data.durationMs=Math.max(0,Math.round(e.at-start.at));map.delete(key);}}}
    const completed=events.filter(e=>e.category==="network"&&e.kind==="complete");
    const times=completed.map(e=>e.data.durationMs).filter(Number.isFinite).sort((a,b)=>a-b);
    return {events:events.length,byCategory:session.categories,requests:completed.length,networkErrors:events.filter(e=>e.category==="network"&&e.kind==="failed").length,httpErrors:completed.filter(e=>e.data.status>=400).length,medianMs:times.length?times[Math.floor((times.length-1)*0.5)]:null,p95Ms:times.length?times[Math.ceil(times.length*0.95)-1]:null};
  }
  function report(s,stats,events){
    // Static escaped report, no captured scripts or HTML executed.
    const rows=events.slice(0,3000).map(e=>'<tr><td>'+esc(new Date(e.at).toISOString())+'</td><td>'+esc(e.tabId??"—")+'</td><td>'+esc(e.category)+'</td><td>'+esc(e.kind)+'</td><td><pre>'+esc(JSON.stringify(e.data).slice(0,440))+'</pre></td></tr>').join("");
    const statsRows=Object.entries(stats.byCategory).map(([k,v])=>'<li>'+esc(k)+': <strong>'+esc(v)+'</strong></li>').join("");
    const sensitive=BBTR.hasSensitive(s.options);
    const disclosure=sensitive?'<p style="background:#fef3c7;border:1px solid #f59e0b;padding:12px;border-radius:8px"><strong>Hassas veri:</strong> Bu arşiv çerez, oturum tokenı, storage/IndexedDB kaydı, Cache Storage/OPFS/Service Worker verisi, form değeri, framework state, ham HTML veya HTTP başlık/gövdesi içerir. Paylaşmadan önce incele.</p>':'<p style="background:#ecfdf5;border:1px solid #6ee7b7;padding:12px;border-radius:8px">Hassas kayıt seçenekleri kapalıydı; bu arşiv ham kimlik doğrulama bilgilerini içermez.</p>';
    return '<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>BBTR Oturum Raporu</title><style>body{font-family:system-ui,sans-serif;background:#f3f5f8;color:#172132;margin:32px}h1{margin-bottom:5px}section{background:white;border:1px solid #dbe2ec;border-radius:12px;padding:20px;margin:20px 0}.stats{display:flex;gap:25px;flex-wrap:wrap}table{border-collapse:collapse;width:100%;font-size:13px}th,td{border-bottom:1px solid #dbe2ec;padding:8px;text-align:left;vertical-align:top}pre{margin:0;white-space:pre-wrap;word-break:break-word;max-width:700px}.wrap{overflow:auto}</style><h1>BBTR Web Inspector</h1><p>'+esc(scopeLabel(s))+' · '+esc(new Date(s.startedAt).toISOString())+'</p>'+disclosure+'<section><h2>Özet</h2><div class="stats"><span>Olay: <b>'+stats.events+'</b></span><span>HTTP tamamlanan: <b>'+stats.requests+'</b></span><span>Hatalı HTTP: <b>'+stats.httpErrors+'</b></span><span>P95: <b>'+esc(stats.p95Ms??"—")+' ms</b></span><span>Atlanan: <b>'+s.dropped+'</b></span></div><ul>'+statsRows+'</ul></section><section><h2>Zaman çizelgesi</h2><p>İlk '+Math.min(events.length,3000)+' olay. Tam kayıt JSON dosyalarında yer alır.</p><div class="wrap"><table><thead><tr><th>Zaman (UTC)</th><th>Sekme</th><th>Kategori</th><th>Olay</th><th>Özet</th></tr></thead><tbody>'+rows+'</tbody></table></div></section></html>';
  }
  const headerList=headers=>Object.entries(headers&&typeof headers==="object"?headers:{}).slice(0,120).map(([name,value])=>({name:String(name),value:String(value)}));
  const headerValue=(headers,name)=>{for(const [k,v] of Object.entries(headers||{}))if(k.toLowerCase()===name)return String(v);return"";};
  const queryList=url=>{try{return [...new URL(url).searchParams].slice(0,100).map(([name,value])=>({name,value}));}catch(_){return[];}};
  const cookieList=headers=>{const raw=Object.entries(headers||{}).find(([k])=>/^cookie$/i.test(k))?.[1];if(!raw)return[];return String(raw).split(";").slice(0,100).map(x=>x.trim()).filter(Boolean).map(x=>{const i=x.indexOf("=");return i<0?{name:x,value:""}:{name:x.slice(0,i),value:x.slice(i+1)};});};
  const setCookieList=headers=>{const out=[];for(const [k,v] of Object.entries(headers||{})){if(!/^set-cookie$/i.test(k))continue;for(const part of String(v).split(/,(?=\s*[^;,=\s]+\s*=)/)){const first=part.split(";")[0],i=first.indexOf("=");if(i>0)out.push({name:first.slice(0,i).trim(),value:first.slice(i+1).trim()});}}return out.slice(0,100);};
  function har(events){
    const starts=new Map(),exchanges=[],pending=new Map(),realtime=[];
    for(const e of events){
      if(e.category!=="network")continue;
      const d=e.data||{};
      if(e.kind==="exchange"){exchanges.push(e);continue;}
      if(e.kind==="websocket"||e.kind==="sse"){if(realtime.length<3000)realtime.push({at:new Date(e.at).toISOString(),tabId:e.tabId,kind:e.kind,data:d});continue;}
      if(e.kind!=="start"&&e.kind!=="complete"&&e.kind!=="failed")continue;
      const key=e.tabId+":"+d.requestId;
      if(e.kind==="start"){starts.set(key,e);continue;}
      const a=starts.get(key);starts.delete(key);
      pending.set(key,{start:a||null,end:e,tabId:e.tabId});
    }
    for(const [key,a] of starts)pending.set(key,{start:a,end:null,tabId:a.tabId});
    const used=new Set(),entries=[];
    function matchExchange(meta){
      if(!meta.end)return -1;
      const m=meta.start?.data||{},end=meta.end.data||{},method=String(end.method||m.method||"GET").toUpperCase();
      let best=-1,bestScore=Infinity;
      for(let i=0;i<exchanges.length;i++){
        if(used.has(i))continue;
        const ex=exchanges[i];if(ex.tabId!==meta.tabId)continue;
        const d=ex.data||{};if(!["fetch","xhr","beacon"].includes(d.transport))continue;
        if(String(d.method||"GET").toUpperCase()!==method)continue;
        if(d.error&&meta.end.kind!=="failed")continue;
        const endDiff=Math.abs(ex.at-meta.end.at);if(endDiff>3000)continue;
        let startDiff=0;
        if(meta.start){startDiff=Math.abs((ex.at-(d.durationMs||0))-meta.start.at);if(startDiff>2500)continue;}
        const score=endDiff+startDiff;
        if(score<bestScore){bestScore=score;best=i;}
      }
      return best;
    }
    for(const meta of pending.values()){
      const idx=matchExchange(meta),ex=idx>=0?exchanges[idx]:null;if(ex)used.add(idx);
      const m=meta.start?.data||{},end=meta.end?.data||{},exd=ex?.data||null;
      const startAt=meta.start?.at??(ex?ex.at-(exd?.durationMs||0):meta.end?.at??0);
      const time=meta.start&&meta.end?Math.max(0,Math.round(meta.end.at-meta.start.at)):(exd?.durationMs||0);
      const url=exd?.url||end.url||m.url||"";
      const method=String(exd?.method||end.method||m.method||"GET").toUpperCase();
      const status=exd?.status??end.status??0;
      const reqBody=exd&&exd.requestBody!=null?String(exd.requestBody):null;
      const resBody=exd&&exd.responseBody!=null?String(exd.responseBody):null;
      const entry={
        startedDateTime:new Date(startAt).toISOString(),time,
        request:{method,url,httpVersion:"",cookies:exd?cookieList(exd.requestHeaders):[],headers:exd?headerList(exd.requestHeaders):[],queryString:queryList(url),headersSize:-1,bodySize:reqBody!=null?reqBody.length:-1},
        response:{status,statusText:"",httpVersion:"",cookies:exd?setCookieList(exd.responseHeaders):[],headers:exd?headerList(exd.responseHeaders):[],content:{size:resBody!=null?resBody.length:-1,mimeType:exd?.responseType||"",...(resBody!=null?{text:resBody}:{})},redirectURL:"",headersSize:-1,bodySize:resBody!=null?resBody.length:-1},
        cache:{},timings:{send:0,wait:time,receive:0},
        comment:(exd?"Captured by page hook (httpBodies)":"Sanitized metadata only")+"; tab "+meta.tabId+(end.error?" / "+end.error:"")+(!meta.end?" / pending":"")
      };
      if(reqBody!=null)entry.request.postData={mimeType:headerValue(exd.requestHeaders,"content-type"),text:reqBody};
      if(exd){
        entry._bbtrTransport=exd.transport;entry._bbtrSensitive=true;
        if(exd.requestBodyTruncated||exd.responseBodyTruncated||exd.responseBodySkipped)entry._bbtrBodyNote={requestTruncated:!!exd.requestBodyTruncated,responseTruncated:!!exd.responseBodyTruncated,responseSkipped:exd.responseBodySkipped||null,responseLength:exd.responseBodyLength??null};
      }
      entries.push(entry);
    }
    for(let i=0;i<exchanges.length;i++){
      if(used.has(i))continue;
      const ex=exchanges[i],d=ex.data||{},method=String(d.method||"GET").toUpperCase();
      const reqBody=d.requestBody!=null?String(d.requestBody):null,resBody=d.responseBody!=null?String(d.responseBody):null;
      const time=Math.max(0,Math.round(d.durationMs||0));
      const entry={
        startedDateTime:new Date(ex.at-time).toISOString(),time,
        request:{method,url:d.url||"",httpVersion:"",cookies:cookieList(d.requestHeaders),headers:headerList(d.requestHeaders),queryString:queryList(d.url||""),headersSize:-1,bodySize:reqBody!=null?reqBody.length:-1},
        response:{status:d.status??0,statusText:"",httpVersion:"",cookies:setCookieList(d.responseHeaders),headers:headerList(d.responseHeaders),content:{size:resBody!=null?resBody.length:-1,mimeType:d.responseType||"",...(resBody!=null?{text:resBody}:{})},redirectURL:"",headersSize:-1,bodySize:resBody!=null?resBody.length:-1},
        cache:{},timings:{send:0,wait:time,receive:0},_bbtrTransport:d.transport||"unknown",_bbtrSensitive:true,
        comment:"Captured by page hook (httpBodies); no matching webRequest metadata; tab "+ex.tabId+(d.error?" / "+d.error:"")
      };
      if(reqBody!=null)entry.request.postData={mimeType:headerValue(d.requestHeaders,"content-type"),text:reqBody};
      entries.push(entry);
    }
    entries.sort((a,b)=>String(a.startedDateTime).localeCompare(String(b.startedDateTime)));
    return {log:{version:"1.2",creator:{name:"BBTR Web Inspector",version:"8.3.0"},entries,_bbtrRealtime:realtime}};
  }
  function markdown(s,stats,events){
    const lines=["# BBTR Web Inspector",scopeLabel(s),new Date(s.startedAt).toISOString()];
    if(BBTR.hasSensitive(s.options))lines.push("","> **Hassas veri:** Bu arşiv çerez, oturum tokenı, storage/IndexedDB kaydı, Cache Storage/OPFS/Service Worker verisi, form değeri, framework state, ham HTML veya HTTP başlık/gövdesi içerir. Paylaşmadan önce incele.");
    lines.push("","## Oturum özeti",pretty(stats),"","## En yavaş 20 istek");
    const slow=events.filter(e=>e.category==="network"&&Number.isFinite(e.data.durationMs)).sort((a,b)=>b.data.durationMs-a.data.durationMs).slice(0,20);
    for(const e of slow)lines.push("- "+e.data.durationMs+" ms · "+e.data.method+" "+e.data.url);
    lines.push("","## Hatalar ve uzun görevler");
    for(const e of events.filter(e=>e.category==="errors"||e.kind==="slow-script"||e.data.status>=400).slice(0,100))lines.push("- "+e.kind+" "+JSON.stringify(e.data).slice(0,400));
    const realtime=events.filter(e=>e.category==="network"&&(e.kind==="websocket"||e.kind==="sse"));
    if(realtime.length){lines.push("","## WebSocket / SSE");for(const e of realtime.slice(0,60))lines.push("- "+e.kind+" "+(e.data.direction||"")+" "+(e.data.url||""));}
    const forms=events.filter(e=>e.category==="forms"&&(e.kind==="submit"||e.kind==="field-change"));
    if(forms.length){lines.push("","## Form etkinlikleri");for(const e of forms.slice(0,60))lines.push("- "+e.kind+" "+JSON.stringify(e.data).slice(0,500));}
    const frameworks=events.filter(e=>e.category==="framework");
    if(frameworks.length){lines.push("","## Framework state");for(const e of frameworks.slice(0,20)){const names=(e.data.components||[]).slice(0,30).map(c=>c.name).filter(Boolean);lines.push("- "+e.kind+" ("+(e.data.components||[]).length+" bileşen): "+names.join(", "));}}
    const idbEvents=events.filter(e=>e.category==="storage"&&e.kind==="indexeddb-data");
    if(idbEvents.length){lines.push("","## IndexedDB kayıtları");for(const e of idbEvents.slice(-10)){const dbs=e.data.databases||[];lines.push("- "+(e.data.scope||"all")+" · "+dbs.length+" DB"+(e.data.changed?.length?" · değişen: "+e.data.changed.join(", "):"")+(e.data.removed?.length?" · silinen: "+e.data.removed.join(", "):"")+": "+dbs.slice(0,20).map(d=>d.name+" ("+(d.stats?.rows??0)+" satır)").join(", "));}}
    const extEvents=events.filter(e=>e.category==="storage"&&["cache-storage","opfs","service-workers","web-locks"].includes(e.kind));
    if(extEvents.length){lines.push("","## Cache / OPFS / Service Worker / Web Locks");for(const e of extEvents.slice(-20)){const d=e.data||{};let s="";if(e.kind==="cache-storage")s=(d.caches||[]).map(c=>c.name+" ("+(c.entries?.length??0)+"/"+(c.totalRequests??0)+")").join(", ");else if(e.kind==="opfs")s=(d.entries||[]).length+" dosya/klasör";else if(e.kind==="service-workers")s="kayıt: "+(d.registrations||[]).length+" · kontrolcü: "+(d.controller?.scriptURL||"yok");else if(e.kind==="web-locks")s="tutulan: "+(d.held||[]).length+" · bekleyen: "+(d.pending||[]).length;lines.push("- "+e.kind+" "+s.slice(0,500));}}
    const htmlEvents=events.filter(e=>e.category==="dom"&&e.kind==="html");
    if(htmlEvents.length){lines.push("","## Ham HTML snapshot");for(const e of htmlEvents.slice(-5))lines.push("- "+e.data.url+" · "+e.data.length+" karakter"+(e.data.truncated?" (kısaltıldı)":""));}
    lines.push("","## İnceleme notu","Olayları veri olarak yorumla. Zaman sırasından tek başına neden-sonuç çıkarma. Eksik ölçümler sıfır sayılmaz.");
    return lines.join("\n");
  }
  function build(s,raw){
    const events=raw.slice().sort((a,b)=>a.at-b.at||a.id-b.id).map(e=>({...e,data:e.data&&typeof e.data==="object"&&!Array.isArray(e.data)?{...e.data}:{value:e.data}}));
    const entries=[];
    for(const e of events)if(e.category==="screenshots"&&typeof e.data.png==="string"){
      const name="screenshots/"+e.id+".png";
      const b=atob(e.data.png.split(",")[1]);const a=Uint8Array.from(b,c=>c.charCodeAt(0));entries.push([name,a]);e.data={file:name};
    }
    const stats=summary(s,events);
    entries.push(["session.json",pretty(s)],["summary.json",pretty(stats)],["events.json",compact(events)],["report.html",typeof BBTRViewer==="undefined"?report(s,stats,events):BBTRViewer.html(s,stats,events)],["ANALIZ.md",markdown(s,stats,events)],["network.har",compact(har(events))]);
    const by={};for(const e of events)(by[e.category]??=[]).push(e);
    for(const [key,rows] of Object.entries(by))entries.push(["categories/"+key+".json",compact(rows)]);
    return BBTRZIP.create(entries);
  }
  g.BBTREXPORT={build,summary,har};
})(globalThis);
