(function(g){
  "use strict";
  const pretty=x=>JSON.stringify(x,null,2);
  const compact=x=>JSON.stringify(x);
  const esc=BBTR.escapeHtml;
  const scopeLabel=s=>(s.origins&&s.origins.length?s.origins:s.origin?[s.origin]:[]).join(" · ")||"Tüm sayfalar";
  const EXTRACT_MIN=1024;

  function utf8(str){
    if(typeof TextEncoder!=="undefined")return new TextEncoder().encode(str);
    const out=[];
    for(let i=0;i<str.length;i++){
      let c=str.charCodeAt(i);
      if(c<0x80)out.push(c);
      else if(c<0x800)out.push(0xC0|(c>>6),0x80|(c&63));
      else if(c>=0xD800&&c<=0xDBFF&&i+1<str.length){
        const c2=str.charCodeAt(i+1);
        if(c2>=0xDC00&&c2<=0xDFFF){c=0x10000+((c-0xD800)<<10)+(c2-0xDC00);i++;out.push(0xF0|(c>>18),0x80|((c>>12)&63),0x80|((c>>6)&63),0x80|(c&63));}
        else out.push(0xE0|(c>>12),0x80|((c>>6)&63),0x80|(c&63));
      }else out.push(0xE0|(c>>12),0x80|((c>>6)&63),0x80|(c&63));
    }
    return Uint8Array.from(out);
  }
  const SHA_K=[
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];
  function sha256Bytes(bytes){
    const rotr=(x,n)=>(x>>>n)|(x<<(32-n));
    let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
    const bitLen=bytes.length*8,total=Math.ceil((bytes.length+9)/64)*64;
    const buf=new Uint8Array(total);buf.set(bytes);buf[bytes.length]=0x80;
    const high=Math.floor(bitLen/4294967296)>>>0,low=bitLen>>>0;
    for(let i=0;i<4;i++){buf[total-8+i]=(high>>>(24-i*8))&255;buf[total-4+i]=(low>>>(24-i*8))&255;}
    const w=new Array(64);
    for(let off=0;off<total;off+=64){
      for(let i=0;i<16;i++){const j=off+i*4;w[i]=((buf[j]<<24)|(buf[j+1]<<16)|(buf[j+2]<<8)|buf[j+3])>>>0;}
      for(let i=16;i<64;i++){
        const x=w[i-15],y=w[i-2];
        const s0=((rotr(x,7)^rotr(x,18)^(x>>>3))>>>0),s1=((rotr(y,17)^rotr(y,19)^(y>>>10))>>>0);
        w[i]=(w[i-16]+s0+w[i-7]+s1)>>>0;
      }
      let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,h=h6,k=h7;
      for(let i=0;i<64;i++){
        const S1=((rotr(e,6)^rotr(e,11)^rotr(e,25))>>>0),ch=((e&f)^(~e&h))>>>0;
        const t1=(k+S1+ch+SHA_K[i]+w[i])>>>0;
        const S0=((rotr(a,2)^rotr(a,13)^rotr(a,22))>>>0),maj=((a&b)^(a&c)^(b&c))>>>0;
        const t2=(S0+maj)>>>0;
        k=h;h=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;
      }
      h0=(h0+a)>>>0;h1=(h1+b)>>>0;h2=(h2+c)>>>0;h3=(h3+d)>>>0;h4=(h4+e)>>>0;h5=(h5+f)>>>0;h6=(h6+h)>>>0;h7=(h7+k)>>>0;
    }
    return [h0,h1,h2,h3,h4,h5,h6,h7].map(x=>x.toString(16).padStart(8,"0")).join("");
  }
  const cloneValue=v=>{
    if(Array.isArray(v))return v.map(cloneValue);
    if(v&&typeof v==="object"){
      const o={};for(const k of Object.keys(v))o[k]=cloneValue(v[k]);return o;
    }
    return v;
  };
  const normEvent=e=>({...e,data:e.data&&typeof e.data==="object"&&!Array.isArray(e.data)?cloneValue(e.data):{value:cloneValue(e.data)}});

  function summary(session,events){
    const map=new Map();
    for(const e of events){if(e.category==="network"){const key=e.tabId+":"+e.data.requestId;if(e.kind==="start")map.set(key,e);else if(map.has(key)){const start=map.get(key);e.data.durationMs=Math.max(0,Math.round(e.at-start.at));map.delete(key);}}}
    const completed=events.filter(e=>e.category==="network"&&e.kind==="complete");
    const times=completed.map(e=>e.data.durationMs).filter(Number.isFinite).sort((a,b)=>a-b);
    const byCategory={};for(const e of events)byCategory[e.category]=(byCategory[e.category]||0)+1;
    return {events:events.length,byCategory,requests:completed.length,networkErrors:events.filter(e=>e.category==="network"&&e.kind==="failed").length,httpErrors:completed.filter(e=>e.data.status>=400).length,medianMs:times.length?times[Math.floor((times.length-1)*0.5)]:null,p95Ms:times.length?times[Math.ceil(times.length*0.95)-1]:null};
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
  const isContentRef=v=>v&&typeof v==="object"&&typeof v.file==="string"&&typeof v.sha256==="string";
  const harBody=v=>{
    if(v==null)return null;
    if(isContentRef(v))return {ref:v.file,size:typeof v.bytes==="number"?v.bytes:(v.length??-1),text:null};
    const text=String(v);return {ref:null,size:text.length,text};
  };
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
      const reqBody=exd?harBody(exd.requestBody):null,resBody=exd?harBody(exd.responseBody):null;
      const entry={
        startedDateTime:new Date(startAt).toISOString(),time,
        request:{method,url,httpVersion:"",cookies:exd?cookieList(exd.requestHeaders):[],headers:exd?headerList(exd.requestHeaders):[],queryString:queryList(url),headersSize:-1,bodySize:reqBody!=null?reqBody.size:-1},
        response:{status,statusText:"",httpVersion:"",cookies:exd?setCookieList(exd.responseHeaders):[],headers:exd?headerList(exd.responseHeaders):[],content:{size:resBody!=null?resBody.size:-1,mimeType:exd?.responseType||"",...(resBody!=null?(resBody.ref?{_bbtrFile:resBody.ref}:{text:resBody.text}):{})},redirectURL:"",headersSize:-1,bodySize:resBody!=null?resBody.size:-1},
        cache:{},timings:{send:0,wait:time,receive:0},
        comment:(exd?"Captured by page hook (httpBodies)":"Sanitized metadata only")+"; tab "+meta.tabId+(end.error?" / "+end.error:"")+(!meta.end?" / pending":"")
      };
      if(reqBody!=null)entry.request.postData={mimeType:headerValue(exd.requestHeaders,"content-type"),...(reqBody.ref?{_bbtrFile:reqBody.ref}:{text:reqBody.text})};
      if(exd){
        entry._bbtrTransport=exd.transport;entry._bbtrSensitive=true;
        if(exd.requestBodyTruncated||exd.responseBodyTruncated||exd.responseBodySkipped)entry._bbtrBodyNote={requestTruncated:!!exd.requestBodyTruncated,responseTruncated:!!exd.responseBodyTruncated,responseSkipped:exd.responseBodySkipped||null,responseLength:exd.responseBodyLength??null};
      }
      entries.push(entry);
    }
    for(let i=0;i<exchanges.length;i++){
      if(used.has(i))continue;
      const ex=exchanges[i],d=ex.data||{},method=String(d.method||"GET").toUpperCase();
      const reqBody=harBody(d.requestBody),resBody=harBody(d.responseBody);
      const time=Math.max(0,Math.round(d.durationMs||0));
      const entry={
        startedDateTime:new Date(ex.at-time).toISOString(),time,
        request:{method,url:d.url||"",httpVersion:"",cookies:cookieList(d.requestHeaders),headers:headerList(d.requestHeaders),queryString:queryList(d.url||""),headersSize:-1,bodySize:reqBody!=null?reqBody.size:-1},
        response:{status:d.status??0,statusText:"",httpVersion:"",cookies:setCookieList(d.responseHeaders),headers:headerList(d.responseHeaders),content:{size:resBody!=null?resBody.size:-1,mimeType:d.responseType||"",...(resBody!=null?(resBody.ref?{_bbtrFile:resBody.ref}:{text:resBody.text}):{})},redirectURL:"",headersSize:-1,bodySize:resBody!=null?resBody.size:-1},
        cache:{},timings:{send:0,wait:time,receive:0},_bbtrTransport:d.transport||"unknown",_bbtrSensitive:true,
        comment:"Captured by page hook (httpBodies); no matching webRequest metadata; tab "+ex.tabId+(d.error?" / "+d.error:"")
      };
      if(reqBody!=null)entry.request.postData={mimeType:headerValue(d.requestHeaders,"content-type"),...(reqBody.ref?{_bbtrFile:reqBody.ref}:{text:reqBody.text})};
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

  function trimValue(v,key,limit,stats,skipPng){
    if(typeof v==="string"){
      if(skipPng&&key==="png")return v;
      if(v.length>limit){const cut=v.length-limit;stats.trimmedFields++;stats.trimmedChars+=cut;return v.slice(0,limit)+"…[BBTR: "+cut+" karakter kısaltıldı]";}
      return v;
    }
    if(Array.isArray(v)){for(let i=0;i<v.length;i++)v[i]=trimValue(v[i],key,limit,stats,skipPng);return v;}
    if(v&&typeof v==="object"){for(const k of Object.keys(v))v[k]=trimValue(v[k],k,limit,stats,skipPng);return v;}
    return v;
  }
  function filter(raw,options){
    const opts=options||{};
    const cats=Array.isArray(opts.categories)?new Set(opts.categories):null;
    const textLimit=Math.max(0,Math.floor(Number(opts.textLimit)||0));
    const maxEventBytes=Math.max(0,Math.floor(Number(opts.maxEventBytes)||0));
    const events=[];
    const stats={scanned:(raw||[]).length,categoryExcluded:0,skippedLarge:0,exported:0,trimmedFields:0,trimmedChars:0,originalBytes:0,exportedBytes:0,extractedFields:0,contentFiles:0,contentReused:0,contentBytes:0};
    for(const src of raw||[]){
      const e=normEvent(src);
      const rawSize=utf8(compact(e)).length;
      stats.originalBytes+=rawSize;
      if(cats&&!cats.has(src.category)){stats.categoryExcluded++;continue;}
      const trimHtml=e.category==="dom"&&e.data&&typeof e.data.html==="string"&&textLimit>0&&e.data.html.length>textLimit;
      if(textLimit>0)trimValue(e.data,"data",textLimit,stats,e.category==="screenshots");
      if(trimHtml)e.data.truncated=true;
      if(maxEventBytes>0){
        const size=textLimit>0?utf8(compact(e)).length:rawSize;
        if(size>maxEventBytes){stats.skippedLarge++;continue;}
      }
      events.push(e);
    }
    stats.exported=events.length;
    return {events,stats};
  }
  function detectExt(str,key,e){
    const d=e.data||{};
    const hint=String([key,d.url||"",d.mimeType||"",d.responseType||"",d.contentType||""].join(" ")).toLowerCase();
    if(/\.mjs(?=[?#\s]|$)|\.js(?=[?#\s]|$)|javascript|ecmascript/.test(hint))return "js";
    if(/\.css(?=[?#\s]|$)|text\/css/.test(hint))return "css";
    if(/\.json(?=[?#\s]|$)|\.map(?=[?#\s]|$)|application\/json/.test(hint))return "json";
    if(/\.html?(?=[?#\s]|$)|text\/html/.test(hint))return "html";
    const t=str.trimStart();
    if(key==="html"||t.startsWith("<"))return "html";
    if(t.startsWith("{")||t.startsWith("[")){try{JSON.parse(str);return "json";}catch(_){}}
    if(key==="css")return "css";
    if(key==="js"||key==="source"||key==="script")return "js";
    return "txt";
  }
  function extractContent(events,stats){
    const byHash=new Map(),entries=[];
    const add=(str,folder,ext,extra)=>{
      const bytes=utf8(str),sha=sha256Bytes(bytes);
      let ref=byHash.get(sha);
      if(ref){stats.contentReused++;stats.extractedFields++;return ref;}
      const file=folder+sha+"."+ext;
      ref={file,bytes:bytes.length,sha256:sha,...(extra||{})};
      byHash.set(sha,ref);entries.push([file,bytes]);
      stats.contentFiles++;stats.extractedFields++;stats.contentBytes+=bytes.length;
      return ref;
    };
    for(const e of events){
      if(e.category==="dom"&&e.data&&typeof e.data.html==="string"&&e.data.html.length){
        e.data.html=add(e.data.html,"dom/","html",{length:e.data.html.length,truncated:!!e.data.truncated});
      }
    }
    const skipKeys=new Set(["url","file","sha256","mimeType"]);
    for(const e of events){
      const skipPng=e.category==="screenshots";
      const visit=(v,key)=>{
        if(typeof v==="string"){
          if((skipPng&&key==="png")||skipKeys.has(key))return v;
          if(v.length>=EXTRACT_MIN)return add(v,"sources/",detectExt(v,key,e));
          return v;
        }
        if(Array.isArray(v)){for(let i=0;i<v.length;i++)v[i]=visit(v[i],key);return v;}
        if(v&&typeof v==="object"){
          if(typeof v.file==="string"&&typeof v.sha256==="string")return v;
          for(const k of Object.keys(v))v[k]=visit(v[k],k);
          return v;
        }
        return v;
      };
      visit(e.data,"data");
    }
    return entries;
  }
  function exportMeta(opts,stats){
    return {
      categories:Array.isArray(opts.categories)?opts.categories.slice():null,
      maxEventBytes:Math.max(0,Math.floor(Number(opts.maxEventBytes)||0)),
      textLimit:Math.max(0,Math.floor(Number(opts.textLimit)||0)),
      report:opts.report!==false,
      extract:opts.extract!==false,
      scanned:stats.scanned||0,
      categoryExcluded:stats.categoryExcluded||0,
      skippedLarge:stats.skippedLarge||0,
      exported:stats.exported||0,
      trimmedFields:stats.trimmedFields||0,
      trimmedChars:stats.trimmedChars||0,
      originalBytes:stats.originalBytes||0,
      exportedBytes:stats.exportedBytes||0,
      extractedFields:stats.extractedFields||0,
      contentFiles:stats.contentFiles||0,
      contentReused:stats.contentReused||0,
      contentBytes:stats.contentBytes||0
    };
  }
  function build(s,raw,options){
    const legacy=options===undefined;
    const opts=options||{};
    let events,stats;
    if(legacy){
      events=raw.slice().sort((a,b)=>a.at-b.at||a.id-b.id).map(normEvent);
      stats=null;
    }else if(opts.prepared){
      events=(raw||[]).slice().sort((a,b)=>a.at-b.at||a.id-b.id);
      stats=opts.stats||{};
      for(const k of ["scanned","categoryExcluded","skippedLarge","trimmedFields","trimmedChars","originalBytes","exportedBytes","extractedFields","contentFiles","contentReused","contentBytes"])if(typeof stats[k]!=="number")stats[k]=0;
      stats.exported=events.length;
    }else{
      const filtered=filter(raw,opts);
      events=filtered.events.slice().sort((a,b)=>a.at-b.at||a.id-b.id);
      stats=filtered.stats;
    }
    const entries=[];
    for(const e of events)if(e.category==="screenshots"&&typeof e.data.png==="string"){
      const name="screenshots/"+e.id+".png";
      const b=atob(e.data.png.split(",")[1]);const a=Uint8Array.from(b,c=>c.charCodeAt(0));entries.push([name,a]);e.data={file:name};
    }
    let contentEntries=[];
    if(!legacy&&opts.extract!==false)contentEntries=extractContent(events,stats);
    const eventsJson=compact(events);
    let outSession=s,outStats=summary(s,events);
    if(!legacy){
      const bytes=utf8(eventsJson).length;
      stats.exportedBytes=bytes;
      const meta=exportMeta(opts,stats);
      outStats={...outStats,byCategory:outStats.byCategory,export:meta};
      outSession={...s,count:events.length,bytes,categories:outStats.byCategory,export:meta};
    }
    entries.push(["session.json",pretty(outSession)],["summary.json",pretty(outStats)],["events.json",eventsJson]);
    if(legacy||opts.report!==false){
      entries.push(["report.html",typeof BBTRViewer==="undefined"?report(outSession,outStats,events):BBTRViewer.html(outSession,outStats,events)]);
      entries.push(["ANALYSIS.md",markdown(outSession,outStats,events)]);
    }
    entries.push(["network.har",compact(har(events))]);
    const by={};for(const e of events)(by[e.category]??=[]).push(e);
    for(const [key,rows] of Object.entries(by))entries.push(["categories/"+key+".json",compact(rows)]);
    for(const [name,bytes] of contentEntries)entries.push([name,bytes]);
    return BBTRZIP.create(entries);
  }
  g.BBTREXPORT={build,summary,har,filter};
})(globalThis);
