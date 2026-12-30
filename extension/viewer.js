(function(g){
"use strict";
function viewer(){
 const $=id=>document.getElementById(id), {session,stats,events}=JSON.parse($('payload').textContent);
 const tr=(parent,...values)=>{const row=parent.insertRow();for(const value of values)row.insertCell().textContent=value??'—';return row;};
 const time=e=>new Date(e.at).toLocaleTimeString('tr-TR',{hour12:false})+' · '+(e.tabId??'—');
 const fields={events:'Olay',requests:'HTTP',httpErrors:'HTTP hatası',networkErrors:'Ağ hatası',medianMs:'Medyan ms',p95Ms:'P95 ms'};
 function cards(base){
   $('stats').replaceChildren();
   for(const [k,v] of Object.entries(fields)){
     const div=document.createElement('div'),strong=document.createElement('strong'),small=document.createElement('small');
     strong.textContent=stats[k]??'—';small.textContent=base&&Number.isFinite(base[k])&&Number.isFinite(stats[k])?'Fark '+(stats[k]-base[k]):'';
     div.append(v,strong,small);$('stats').append(div);
   }
 }
 const health=session.health||{};
 if(health.unreachable||session.dropped||health.writeError)$('note').textContent='Eksik kayıt olası. Kayıp: '+session.dropped+' • Yanıtsız sekmeler: '+(health.unreachable||0);
 cards();$('compare').onchange=async e=>{try{const j=JSON.parse(await e.target.files[0].text());if(!Number.isFinite(j.events))throw Error();cards(j);$('note').textContent='Fark = bu oturum − seçilen oturum';}catch{$('note').textContent='Diğer ZIP içindeki summary.json dosyasını seç.';}};
 for(const [id,key] of [['cat','category'],['tab','tabId']])for(const v of new Set(events.map(e=>e[key]).filter(x=>x!=null)))$(id).add(new Option(v,v));
 let rows=[],index=0,timer,offset=0;
 const frames=new Map();
 for(const e of events)if(e.category==='dom'&&e.kind==='snapshot'){if(!frames.has(e.tabId))frames.set(e.tabId,[]);frames.get(e.tabId).push(e);}
 function sketch(f,e){
   const canvas=$('preview'),c=canvas.getContext('2d'),v=f?.data.viewport;
   canvas.hidden=!v?.width||!v?.height;
   if(canvas.hidden)return;
   const scale=Math.min(1,1000/v.width,700/v.height);
   canvas.width=Math.ceil(v.width*scale);canvas.height=Math.ceil(v.height*scale);c.scale(scale,scale);
   c.fillStyle='#fbfcff';c.fillRect(0,0,v.width,v.height);
   let left=2000;
   function drawNode(n){
     if(!n||left--<=0)return;
     if(n.rect){
       const [x,y,w,h]=n.rect;
       c.strokeStyle='#bbcadc';c.strokeRect(x,y,w,h);
       if(['input','button','select','img','video','canvas','textarea','a','dialog','iframe','nav','header'].includes(n.tag)){
         c.fillStyle=['button','a'].includes(n.tag)?'#c1defd':'#e4ebf3';c.fillRect(x,y,w,h);
         if(w>40&&h>14){c.fillStyle='#214466';c.font='12px system-ui';c.fillText(n.tag,x+4,y+14);}
       }
     }
     for(const child of [...(n.children||[]),...(n.shadow||[])])drawNode(child);
   }
   drawNode(f.data.tree);
   if(e.kind==='pointer'||e.kind==='click'){c.fillStyle='#e44e29';c.beginPath();c.arc(e.data.x,e.data.y,e.kind==='click'?11:6,0,Math.PI*2);c.fill();}
 }
 function draw(e){
   const a=frames.get(e.tabId)||[];let lo=0,hi=a.length;
   while(lo<hi){const mid=(lo+hi)>>1;if(a[mid].at<=e.at)lo=mid+1;else hi=mid;}
   const f=a[lo-1],root=$('tree');sketch(f,e);if(root.dataset.key===String(f?.id))return;
   root.dataset.key=String(f?.id);root.replaceChildren();
   if(!f?.data.tree){root.textContent='Bu anda DOM örneği yok.';return;}
   let n=0;
   function branch(node,depth){
     if(!node||n++>2000||depth>24)return;
     const box=document.createElement('details'),title=document.createElement('summary');
     title.textContent=node.tag+(node.id?' #'+node.id:'')+(node.classes?.length?' .'+node.classes.join('.'):'');
     box.open=depth<3;box.append(title);
     for(const c of [...(node.children||[]),...(node.shadow||[]),node.frame]){const child=branch(c,depth+1);if(child)box.append(child);}
     return box;
   }
   root.append('Son yapısal örnek · '+time(f),branch(f.data.tree,0));
 }
 function show(i){
   if(!rows.length){$('preview').hidden=true;$('tree').replaceChildren();delete $('tree').dataset.key;$('detail').textContent='Eşleşen olay yok.';$('pos').textContent='0 / 0';$('shot').hidden=true;return;}
   index=Math.max(0,Math.min(i,rows.length-1));const e=rows[index];draw(e);
   $('slider').value=index;$('pos').textContent=(index+1)+' / '+rows.length+' · '+time(e);
   $('detail').textContent=JSON.stringify(e,null,2);
   const file=e.data.file;$('shot').hidden=true;
   if(e.category==='screenshots'&&/^screenshots\/[0-9]+\.png$/.test(file)){$('shot').src=file;$('shot').hidden=false;}
   if(offset!==Math.floor(index/60)*60){offset=Math.floor(index/60)*60;list();}
   for(const row of $('rows').rows)row.classList.toggle('selected',row.rowIndex===index-offset+1);
 }
 function list(){
   $('rows').replaceChildren();
   rows.slice(offset,offset+60).forEach((e,i)=>{const row=tr($('rows'),time(e),e.category,e.kind,e.data.url||e.data.to||e.data.name||e.data.status||'');row.onclick=()=>show(i+offset);});
 }
 function pause(){clearTimeout(timer);timer=null;$('play').textContent='Oynat';}
 function filter(){
   pause();const q=$('q').value.trim().toLowerCase();
   rows=events.filter(e=>(!$('cat').value||$('cat').value===e.category)&&(!$('tab').value||$('tab').value===String(e.tabId))&&(!q||JSON.stringify(e).toLowerCase().includes(q)));
   offset=0;$('slider').max=Math.max(0,rows.length-1);list();show(0);
 }
 for(const id of ['cat','tab','q'])$(id).oninput=filter;
 $('slider').oninput=e=>show(+e.target.value);
 $('prev').onclick=()=>show(index-1);$('next').onclick=()=>show(index+1);
 $('play').onclick=()=>{if(timer)return pause();if(index>=rows.length-1)show(0);$('play').textContent='Duraklat';function advance(){
     if(index>=rows.length-1)return pause();
     const gap=rows[index+1].at-rows[index].at;
     timer=setTimeout(()=>{show(index+1);advance();},Math.max(10,Math.min($('skip').checked?2000:Infinity,gap)/Number($('speed').value)));
   }advance();};
 const timing=events.filter(e=>e.kind==='resource-timing').sort((a,b)=>b.data.durationMs-a.data.durationMs).slice(0,200);
 const maxMs=Math.max(1,...timing.map(e=>e.data.durationMs));
 for(const e of timing){
   const d=e.data,row=tr($('timing'),e.tabId,d.url,d.protocol,d.dnsMs,d.connectMs,d.tlsMs,d.ttfbMs,d.downloadMs,d.durationMs);
   row.cells[8].style.background='linear-gradient(90deg,#bddafa '+(100*d.durationMs/maxMs)+'%,transparent 0)';
 }
 if(!timing.length)tr($('timing'),'Ölçüm yok');
 const video=$('video'),note=$('videoStatus');
 let saving=false;
 video.onclick=async()=>{
   if(saving)return;
   if(!globalThis.MediaRecorder||!HTMLCanvasElement.prototype.captureStream||!MediaRecorder.isTypeSupported('video/webm')){
     note.textContent='Bu tarayıcı WebM oluşturamıyor.';return;
   }
   const chosen=$('tab').value||String(events.find(e=>e.kind==='snapshot')?.tabId??'');
   const sequence=events.filter(e=>String(e.tabId)===chosen&&['snapshot','click','pointer'].includes(e.kind));
   const first=sequence.findIndex(e=>e.kind==='snapshot');
   if(first<0){note.textContent='Sekmede DOM örneği yok.';return;}
   pause();saving=true;video.disabled=true;let stream,rec;
   try{
     const out=document.createElement('canvas');out.width=1280;out.height=720;
     const ctx=out.getContext('2d'),chunks=[];
     stream=out.captureStream(20);rec=new MediaRecorder(stream,{mimeType:'video/webm'});
     rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
     const finished=new Promise(resolve=>{rec.onstop=()=>resolve(true);rec.onerror=()=>resolve(false);});
     const speed=Number($('speed').value);
     let snap=sequence[first];rec.start(1000);
     for(let j=first;j<sequence.length;j++){
       const e=sequence[j];if(e.kind==='snapshot')snap=e;sketch(snap,e);
       const src=$('preview'),ratio=Math.min(1240/src.width,640/src.height);
       ctx.fillStyle='#162640';ctx.fillRect(0,0,1280,720);ctx.fillStyle='white';ctx.font='20px system-ui';
       ctx.fillText('BBTR   /   '+time(e)+'   /   '+e.kind,20,32);
       ctx.drawImage(src,(1280-src.width*ratio)/2,52,src.width*ratio,src.height*ratio);
       note.textContent='Şematik video · '+Math.round((j+1)*100/sequence.length)+'%';
       const gap=j===sequence.length-1?700:sequence[j+1].at-e.at;
       await new Promise(r=>setTimeout(r,Math.max(55,Math.min($('skip').checked?2000:Infinity,gap)/speed)));
       if(rec.state==='inactive')throw Error('Kodlayıcı erken durdu.');
     }
     rec.stop();if(!await finished||!chunks.length)throw Error('Video üretilemedi.');
     const blob=new Blob(chunks,{type:'video/webm'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='BBTR-layout-'+chosen+'.webm';link.style.display='none';(document.body||document.documentElement).append(link);link.click();setTimeout(()=>link.remove(),1500);setTimeout(()=>URL.revokeObjectURL(url),120000);
     note.textContent='Sekme '+chosen+' için video hazır.';
   }catch(err){note.textContent=err.message;}finally{
     if(rec?.state==='recording')rec.stop();stream?.getTracks().forEach(t=>t.stop());video.disabled=false;saving=false;show(index);
   }
 };
 const links=new Map(),components=new Map();
 function edge(a,b,kind){
   const key=JSON.stringify([a,b,kind]);const item=links.get(key)||{a,b,kind,n:0};item.n++;links.set(key,item);
 }
 for(const e of events){
   const d=e.data;
   if(e.kind==='component'||e.kind==='render'){
     const k=[e.tabId,d.parent,d.name].join('/');
     const v=components.get(k)||{name:d.name,parent:d.parent||'—',tab:e.tabId,n:0,same:0,ms:0};
     v.n++;if(d.unchangedSelection)v.same++;v.ms+=Number(d.actualDuration)||0;components.set(k,v);
     if(d.parent&&d.name)edge(d.parent,d.name,'Bileşen');
   }
   if(e.kind==='transport'&&d.direction!=='response'&&d.direction!=='failure')edge(d.caller||'Uygulama',d.operation,d.protocol);
 }
 for(const v of components.values())tr($('renders'),v.tab,v.parent,v.name,v.n,v.same,v.ms?Math.round(v.ms*100)/100:'—');
 const flow=new Map(),page=new Map(),metrics={};
 for(const e of events){
   const d=e.data;
   if(e.kind==='page'||e.kind==='route-change'){
     const from=d.from||page.get(e.tabId),to=d.to||d.url;
     if(from&&to&&from!==to){edge(from,to,'Gezinti');const key=from+' → '+to;flow.set(key,(flow.get(key)||0)+1);}
     if(to)page.set(e.tabId,to);
   }
   if(e.category==='network'&&e.kind==='complete'){
     edge(page.get(e.tabId)||'Sayfa bilinmiyor',d.url,d.method);const k=(page.get(e.tabId)||'Sayfa bilinmiyor')+' → '+d.method+' '+d.url;flow.set(k,(flow.get(k)||0)+1);
   }
   if(e.kind==='vitals')metrics[e.tabId]=d;
 }
 for(const item of [...links.values()].sort((a,b)=>b.n-a.n).slice(0,100)){
   const wrap=document.createElement('div');wrap.className='edge';
   for(const label of [item.a,item.kind+' → ×'+item.n,item.b]){
     const el=document.createElement('span');el.textContent=label;wrap.append(el);
   }
   $('graph').append(wrap);
 }
 if(!links.size)$('graph').textContent='Bağlantı verisi yok.';
 for(const [key,n] of [...flow].sort((a,b)=>b[1]-a[1]))tr($('flow'),key,n);
 for(const [tab,m] of Object.entries(metrics))tr($('vitals'),tab,m.lcpMs,m.fcpMs,m.cls,m.inpEstimateMs,m.fps,m.heapMiB,m.heapGrowthHint?'Artış':'—');
 filter();
}
function html(session,stats,events){
 const payload=JSON.stringify({session,stats,events}).replace(/</g,'\\u003c');
 const sensitive=BBTR.hasSensitive(session.options)?'<p style="background:#fef3c7;border:1px solid #f59e0b;padding:12px 14px;border-radius:10px"><b>Hassas veri:</b> Bu arşiv çerez, oturum tokenı, storage/IndexedDB kaydı, Cache Storage/OPFS/Service Worker verisi, form değeri, framework state, ham HTML veya HTTP başlık/gövdesi içerir. Paylaşmadan önce incele.</p>':'';
 return `<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src 'self' file:; script-src 'unsafe-inline'"><title>BBTR • Oturum analizi</title><style>
 *{box-sizing:border-box}body{font:14px system-ui;margin:auto;max-width:1450px;padding:3vw;background:#f1f4f8;color:#162640}h1{font-size:28px;margin:6px 0}h2{font-size:17px}p,small{color:#51647d}header,#stats,.bar,.split{display:flex;gap:10px;align-items:center;flex-wrap:wrap}header{justify-content:space-between}section,#stats div,details{padding:16px;background:white;border:1px solid #dde4ed;border-radius:12px;margin:8px 0}#stats div{flex:1;min-width:110px}strong{display:block;font-size:24px}input,select,button{border:1px solid #c5cfdf;border-radius:7px;padding:8px;background:white;max-width:100%}button,summary,tbody tr{cursor:pointer}button#play{background:#1352ca;color:white}#q,#slider{flex:1}table{font-size:12px;border-collapse:collapse;width:100%}td,th{text-align:left;border-bottom:1px solid #e3e8f0;padding:9px;overflow-wrap:anywhere}th{position:sticky;top:0;background:#f4f7fb}.selected,tr:hover{background:#e6efff}.split{align-items:stretch}.split>div{flex:1;min-width:min(360px,100%);height:440px;overflow:auto}pre{font:12px/1.55 monospace;white-space:pre-wrap;overflow-wrap:anywhere;padding:14px;border-radius:10px;background:#162640;color:#d7e8ff;margin:0}img{max-width:100%}details{overflow:auto;max-height:430px}summary{font-weight:650}.bar{margin:14px 0}
 .edge{display:grid;grid-template-columns:1fr minmax(80px,auto) 1fr;align-items:center;gap:10px;margin:7px 0;overflow-wrap:anywhere}.edge span{padding:8px;background:#eff5ff;border-radius:6px}.edge span:nth-child(2){text-align:center;background:white;color:#1858af}
 </style><header><div><b>BBTR / WEB INSPECTOR</b><h1>Oturum analizi</h1><p>${BBTR.escapeHtml((session.origins&&session.origins.length?session.origins:session.origin?[session.origin]:[]).join(" · ")||"Tüm sayfalar")} · ${new Date(session.startedAt).toISOString()} ${session.part?' · Parça '+session.part:''}</p></div><label>Önceki summary.json ile karşılaştır<br><input type="file" id="compare" accept=".json"><p id="note"></p></label></header>${sensitive}<div id="stats"></div>
 <details open><summary>Son performans örnekleri</summary><table><thead><tr><th>Sekme</th><th>LCP ms</th><th>FCP ms</th><th>CLS</th><th>INP tahmini ms</th><th>FPS</th><th>Heap MiB</th><th>Eğilim</th></tr></thead><tbody id="vitals"></tbody></table></details>
 <details><summary>Kaynak süreleri · en yavaş 200 kaynak, ms</summary><table><thead><tr><th>Sekme</th><th>Kaynak</th><th>Protokol</th><th>DNS</th><th>Bağlantı</th><th>TLS</th><th>İlk bayt</th><th>İndirme</th><th>Toplam</th></tr></thead><tbody id="timing"></tbody></table><p>TLS süresi bağlantı süresine dahildir. Önbellek ve bağlantı tekrarlarında bazı ölçümler bulunmayabilir.</p></details>
 <details><summary>Bağlantı şeması · en sık 100 ilişki</summary><div id="graph"></div></details>
 <details><summary>Bileşen ve render analizi</summary><table><thead><tr><th>Sekme</th><th>Üst</th><th>Bileşen</th><th>Olay</th><th>Aynı seçili değerler</th><th>Profiler ms</th></tr></thead><tbody id="renders"></tbody></table><p>Seçilen değerlerin aynı kalması tek başına gereksiz render kanıtı değildir.</p></details>
 <details><summary>Sayfa geçişleri ve sayfayla eşleşen API istekleri</summary><table><tbody id="flow"></tbody></table></details>
 <section><h2>Olayları adım adım incele</h2><div class="bar"><input id="q" placeholder="URL, olay veya değer ara"><select id="cat"><option value="">Tüm kategoriler</option></select><select id="tab"><option value="">Tüm sekmeler</option></select></div>
 <div class="bar"><button id="prev">Geri</button><button id="play">Oynat</button><button id="next">İleri</button><select id="speed"><option value="0.5">0.5×</option><option selected value="1">1×</option><option value="2">2×</option><option value="8">8×</option></select><label><input type="checkbox" id="skip" checked> Uzun beklemeleri kısalt</label><input type="range" id="slider" min="0" value="0"><span id="pos"></span></div>
 <div class="bar"><button id="video">Şematik WebM indir</button><small id="videoStatus">Seçili sekme veya ilk DOM örneği olan sekme. Oluştururken raporu ön planda tut.</small></div>
 <div class="split"><div><table><thead><tr><th>Saat · sekme</th><th>Kategori</th><th>Olay</th><th>Hedef</th></tr></thead><tbody id="rows"></tbody></table></div><div><canvas hidden id="preview" style="width:100%;border:1px solid #ccd5e3" title="Şematik görünüm"></canvas><img hidden id="shot" alt="Manuel görüntü"><details><summary>O andaki DOM ağacı</summary><div id="tree"></div></details><pre id="detail"></pre></div></div></section><script type="application/json" id="payload">${payload}</script><script>(${viewer.toString()})()</script></html>`;
}
g.BBTRViewer={html};
})(globalThis);
