(function(g){
"use strict";
function delta(before={},after={}){
  return [...new Set([...Object.keys(before),...Object.keys(after)])]
    .filter(k=>JSON.stringify(before[k])!==JSON.stringify(after[k]))
    .map(k=>({key:k,old:before[k],new:after[k]})).slice(0,60);
}
function percentile(a,p){return a.length?a.slice().sort((a,b)=>a-b)[Math.ceil(a.length*p)-1]:null;}
function observe(s,emit,on,C){
 const opt=s.options, clean=x=>C.safeUrl(x,s.origin), stops=s.cleanup;
 const timers=(fn,ms)=>{const t=setInterval(fn,ms);stops.push(()=>clearInterval(t));};
 const watch=(type,fn,extra={})=>{
   if(!globalThis.PerformanceObserver?.supportedEntryTypes?.includes(type))return;
   const p=new PerformanceObserver(l=>l.getEntries().forEach(fn));
   try{p.observe({type,buffered:true,...extra});stops.push(()=>p.disconnect());}catch{p.disconnect();}
 };
 const target=e=>({tag:e.target?.localName?.slice(0,32),type:['checkbox','radio','button','submit','select-one'].includes(e.target?.type)?e.target.type:undefined});
 if(opt.navigation){
   let hover=0,last=0;
   on(s,document,'pointerover',e=>{if(Date.now()-hover>1500){hover=Date.now();emit('user','hover',target(e));}},true);
   on(s,document,'pointermove',e=>{if(Date.now()-last>=500){last=Date.now();emit('user','pointer',{x:Math.round(e.clientX/16)*16,y:Math.round(e.clientY/16)*16});}},{passive:true});
   for(const name of ['change','focusin','invalid','reset','toggle','close','copy','cut','paste'])on(s,document,name,e=>emit('user',name,target(e)),true);
   // Only non-printing keys or modifier shortcuts; plain character keys are never recorded.
   const namedKey=/^(Enter|Escape|Tab|Backspace|Delete|Insert|Home|End|PageUp|PageDown|Arrow(Up|Down|Left|Right)|F\d{1,2})$/;
   on(s,document,'keydown',e=>{
     const key=String(e.key||'');
     if(e.ctrlKey||e.metaKey||e.altKey){
       if(key.length===1)emit('user','shortcut',{key:key.toLowerCase(),ctrl:!!e.ctrlKey,meta:!!e.metaKey,alt:!!e.altKey,shift:!!e.shiftKey});
       else if(namedKey.test(key))emit('user','shortcut',{key,ctrl:!!e.ctrlKey,meta:!!e.metaKey,alt:!!e.altKey,shift:!!e.shiftKey});
     }else if(namedKey.test(key))emit('user','key',{key});
   },true);
   const open=new WeakMap();
   function dialogs(){
     for(const el of document.querySelectorAll('dialog,[role=dialog],[role=alertdialog],[popover]')){
       const visible=el.getClientRects().length>0&&el.getAttribute('aria-hidden')!=='true';
       if(open.get(el)!==visible){open.set(el,visible);emit('user','dialog',{tag:el.localName,visible});}
     }
   }
   dialogs();timers(dialogs,1200);
 }
 if(opt.appState){
   const flags={React:!!document.querySelector('[data-reactroot],#__next')||[...document.scripts].some(x=>/react(-dom)?[.\-]/i.test(x.src)),Next:!!document.querySelector('#__next,#__NEXT_DATA__,script[src*="/_next/"]'),Vue:!!document.querySelector('[data-v-app],#__nuxt'),Angular:!!document.querySelector('[ng-version]'),Svelte:!!document.querySelector('[data-sveltekit-preload-data],[class*="svelte-"]')};
   emit('appState','framework-hints',{detected:Object.keys(flags).filter(k=>flags[k]),method:'DOM markers'});
 }
 if(opt.storage){
   let previous='';
   async function inspect(){
     const info={};
     try{const sw=await navigator.serviceWorker.getRegistration();info.worker=sw?{scope:clean(sw.scope),state:sw.active?.state,waiting:!!sw.waiting,controlled:!!navigator.serviceWorker.controller}:null;}catch{}
     try{const est=await navigator.storage.estimate();info.usageKiB=Math.round(est.usage/1024);info.quotaMiB=Math.round(est.quota/1048576);}catch{}
     try{info.caches=[];for(const name of (await caches.keys()).filter(n=>n.startsWith('bbtr.debug.')).slice(0,8)){
       const c=await caches.open(name);info.caches.push({name:C.safeKey(name),entries:(await c.keys()).length});
     }}catch{}
     const j=JSON.stringify(info);if(j!==previous){previous=j;emit('storage','environment',info);}
   }
   void inspect();timers(inspect,30000);
 }
 if(opt.formValues){
   const formSelector=el=>{
     if(!el)return null;
     if(el.id)return el.localName+'#'+String(el.id).slice(0,80);
     const name=el.getAttribute('name');
     if(name)return el.localName+'[name="'+String(name).replace(/["\\]/g,'\\$&').slice(0,80)+'"]';
     const parent=el.parentElement;if(!parent)return el.localName;
     const same=[...parent.children].filter(x=>x.localName===el.localName);
     return el.localName+':nth-of-type('+(same.indexOf(el)+1)+')';
   };
   const fieldValue=el=>{
     const tag=el.localName;
     if(el.isContentEditable){const text=String(el.innerText||'');return {value:text.slice(0,3000),...(text.length>3000?{valueTruncated:true}:{}),editable:true};}
     if(tag==='select'){
       const opts=[...el.options].filter(o=>o.selected).slice(0,80).map(o=>({value:o.value,text:String(o.textContent||'').trim().slice(0,120)}));
       return {value:el.multiple?opts.map(o=>o.value):String(el.value??''),selected:opts};
     }
     if(tag==='input'){
       const type=String(el.type||'text').toLowerCase();
       if(type==='checkbox'||type==='radio')return {checked:!!el.checked,value:String(el.value??'')};
       if(type==='file')return {files:[...(el.files||[])].slice(0,20).map(f=>({name:f.name,size:f.size,type:f.type||''}))};
       const v=String(el.value??'');return {value:v.slice(0,5000),...(v.length>5000?{valueTruncated:true}:{}),...(type==='password'?{password:true}:{})};
     }
     const v=String(el.value??'');return {value:v.slice(0,5000),...(v.length>5000?{valueTruncated:true}:{})};
   };
   const fieldInfo=el=>{
     const tag=el.localName,type=tag==='input'?String(el.type||'text').toLowerCase():tag==='select'?(el.multiple?'select-multiple':'select-one'):tag==='textarea'?'textarea':'contenteditable';
     const info={selector:formSelector(el),tag,type};
     if(el.name)info.name=String(el.name).slice(0,100);
     if(el.id)info.id=String(el.id).slice(0,100);
     const ph=el.getAttribute('placeholder');if(ph)info.placeholder=String(ph).slice(0,150);
     const ac=el.getAttribute('autocomplete');if(ac)info.autocomplete=String(ac).slice(0,60);
     if(el.form)info.form=formSelector(el.form);
     if(el.disabled)info.disabled=true;
     if(el.readOnly)info.readOnly=true;
     return info;
   };
   const collect=root=>{
     const nodes=root?[...root.querySelectorAll('input,textarea,select,[contenteditable=""],[contenteditable="true"]')]:[...document.querySelectorAll('input,textarea,select,[contenteditable=""],[contenteditable="true"]')];
     const fields=[];let truncated=false;
     for(const el of nodes){
       if(fields.length>=200){truncated=true;break;}
       if(el.localName==='input'&&String(el.type||'').toLowerCase()==='hidden')continue;
       fields.push({...fieldInfo(el),...fieldValue(el)});
     }
     return {fields,...(truncated?{truncated:true}:{})};
   };
   const isField=el=>el&&el.matches&&el.matches('input,textarea,select,[contenteditable=""],[contenteditable="true"]');
   let lastForm='';
   const snapshotForm=force=>{
     const data={url:clean(location.href),...collect(null)};
     const j=JSON.stringify(data);
     if(force||j!==lastForm){lastForm=j;emit('forms','snapshot',data);}
   };
   const pending=new Map();
   const emitField=(el,event)=>{if(isField(el)&&!(el.localName==='input'&&String(el.type||'').toLowerCase()==='hidden'))emit('forms','field-change',{event,...fieldInfo(el),...fieldValue(el)});snapshotForm(false);};
   on(s,document,'input',e=>{
     const el=e.target;if(!isField(el))return;
     const prev=pending.get(el);if(prev)clearTimeout(prev);
     pending.set(el,setTimeout(()=>{pending.delete(el);emitField(el,'input');},600));
   },true);
   on(s,document,'change',e=>{
     const el=e.target;if(!isField(el))return;
     const prev=pending.get(el);if(prev){clearTimeout(prev);pending.delete(el);}
     emitField(el,'change');
   },true);
   on(s,document,'submit',e=>{
     const form=e.target instanceof HTMLFormElement?e.target:null;if(!form)return;
     const data={form:{selector:formSelector(form),action:clean(form.action||location.href),method:String(form.method||'get').toUpperCase()},url:clean(location.href),...collect(form)};
     if(e.submitter&&isField(e.submitter))data.submitter={...fieldInfo(e.submitter),...fieldValue(e.submitter)};
     emit('forms','submit',data);
   },true);
   const poll=setInterval(()=>snapshotForm(false),3000);
   stops.push(()=>clearInterval(poll),()=>{for(const t of pending.values())clearTimeout(t);pending.clear();});
   snapshotForm(true);
 }
 if(!opt.performance)return;
 const m={};let start=0,prev=0,score=0,frames=0,raf=0,begin=performance.now(),busy=0;
 const interactions=new Map(), heaps=[];
 watch('paint',e=>{if(e.name==='first-contentful-paint')m.fcpMs=Math.round(e.startTime);});
 watch('largest-contentful-paint',e=>m.lcpMs=Math.round(e.startTime));
 watch('layout-shift',e=>{if(e.hadRecentInput)return;if(e.startTime-prev>1000||e.startTime-start>5000){start=e.startTime;score=0;}prev=e.startTime;score+=e.value;m.cls=Math.max(m.cls||0,+score.toFixed(4));});
 watch('event',e=>{if(!e.interactionId)return;interactions.set(e.interactionId,Math.max(e.duration,interactions.get(e.interactionId)||0));if(interactions.size>1000)interactions.delete(interactions.keys().next().value);},{durationThreshold:16});
 watch('longtask',e=>{if(e.startTime>=begin)busy+=e.duration;});
 watch('long-animation-frame',e=>{for(const x of e.scripts||[])if(x.duration>=30)emit('performance','slow-script',{url:clean(x.sourceURL),fn:C.safeKey(x.sourceFunctionName||'anonymous'),durationMs:Math.round(x.duration),position:x.sourceCharPosition});});
 watch('measure',e=>{if(e.name.startsWith('bbtr.')&&e.duration>=30)emit('performance','slow-measure',{name:C.safeKey(e.name),durationMs:Math.round(e.duration)});});
 function frame(){frames++;raf=requestAnimationFrame(frame);}
 raf=requestAnimationFrame(frame);stops.push(()=>cancelAnimationFrame(raf));
 function tick(){
   const now=performance.now(),span=now-begin;
   const row={...m,inpEstimateMs:percentile([...interactions.values()],.98),longTaskMs:Math.round(busy),sampleMs:Math.round(span),visible:!document.hidden};
   if(!document.hidden&&span>500)row.fps=Math.round(frames*1000/span);
   if(performance.memory){row.heapMiB=+(performance.memory.usedJSHeapSize/1048576).toFixed(2);heaps.push(row.heapMiB);if(heaps.length>6)heaps.shift();row.heapGrowthHint=heaps.length===6&&heaps.every((v,i)=>!i||v>heaps[i-1])&&heaps[5]-heaps[0]>8;}
   emit('performance','vitals',row);frames=0;busy=0;begin=now;
 }
 timers(tick,5000);stops.push(tick);
}
g.BBTRObserve={observe,delta,percentile};
})(globalThis);
