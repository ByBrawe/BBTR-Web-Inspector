// Import in your own development build. Only pass non-sensitive test values.
const send=(kind,data)=>document.dispatchEvent(new CustomEvent('bbtr:diagnostic',{detail:{kind,data}}));
export const state=(name,values)=>send('state',{name,values});
export function subscribe(name,store,select){
 const read=()=>state(name,select(store.getState()));
 read();return store.subscribe(read);
}
export function observable(name,source,select){
 const sub=source.subscribe(v=>state(name,select(v)));
 return typeof sub==='function'?sub:()=>sub.unsubscribe();
}
export function vue(name,watch,getSelected){
 return watch(getSelected,values=>state(name,values),{immediate:true,deep:true});
}
export function pinia(name,store,select){
 state(name,select(store.$state));return store.$subscribe((mutation,s)=>state(name,select(s)));
}
export function reactProfiler(name,phase,actualDuration,baseDuration,startTime,commitTime){
 send('render',{name,phase,actualDuration,baseDuration,startTime,commitTime});
}
export function component(name,parent,props,hooks){
 state(name,{parent,props,hooks});
}
export function log(level,code,fields={}){
 if(['log','warn','error'].includes(level))send('console',{level,code,fields});
}
export function transport(protocol,operation,direction,fields,caller){
 if(['graphql','websocket','sse','http'].includes(protocol))send('transport',{protocol,operation,direction,fields,caller});
}
export async function measured(name,fn){
 const start=performance.now();try{return await fn();}finally{send('function',{name,durationMs:performance.now()-start});}
}
export function schema(db){
 const stores=[];
 for(const name of db.objectStoreNames){
  const store=db.transaction(name,'readonly').objectStore(name);
  stores.push({name,keyPath:store.keyPath,indices:Array.from(store.indexNames)});
 }
 send('schema',{name:db.name,version:db.version,stores});
}
export function cookiePolicy(name,{secure,sameSite,httpOnly,maxAge}){
 send('policy',{name,secure,sameSite,httpOnly,maxAge});
}
export function hydration(phase,durationMs){send('hydration',{phase,durationMs});}
export function wasm(module,name){
 send('wasm',{name,exports:WebAssembly.Module.exports(module),imports:WebAssembly.Module.imports(module)});
}

// Explicit opt-in adapters for application-owned operations. No global interception.
function project(obj,fields=[]){
 const result=Object.create(null);
 for(const k of fields){
  if(!/^[a-z][a-z0-9_]{0,45}$/i.test(k)||/password|secret|cookie|session|token|key|auth|mail|address|phone|name|card|pin|code/i.test(k))continue;
  const v=obj?.[k];
  if(typeof v==='boolean'||Number.isFinite(v))result[k]=v;
  else if(Array.isArray(v))result[k+'Count']=v.length;
  else if(typeof v==='string')result[k+'Length']=v.length;
 }
 return result;
}
export function operation({name,caller,protocol='http',input=[],output=[]},execute){
 return async function run(value,...args){
  const start=performance.now(),id=crypto.randomUUID();
  transport(protocol,name,'request',{id,...project(value,input)},caller);
  try{
   const response=await execute.call(this,value,...args);
   transport(protocol,name,'response',{id,...project(response,output),elapsedMs:Math.round(performance.now()-start)},caller);
   return response;
  }catch(error){
   transport(protocol,name,'failure',{id,elapsedMs:Math.round(performance.now()-start)},caller);
   throw error;
  }
 };
}
export function channel(stream,protocol,operationName,fields=[]){
 if(!['websocket','sse'].includes(protocol))throw TypeError('websocket / sse');
 function event(e){
  const obj={type:e.type};
  if(typeof e.data==='string'){
   obj.characters=e.data.length;
   if(e.data.length<=64000)try{obj.metrics=project(JSON.parse(e.data),fields);}catch{}
  }else if(e.data)obj.bytes=e.data.byteLength??e.data.size;
  transport(protocol,operationName,'receive',obj);
 }
 const types=['open','message','error','close'];
 types.forEach(k=>stream.addEventListener(k,event));
 return {send(data){stream.send(data);transport(protocol,operationName,'send',{size:typeof data==='string'?data.length:data?.byteLength??data?.size});},
  dispose(){types.forEach(k=>stream.removeEventListener(k,event));}};
}
export function consoleCounts(logger=console){
 const undo=[];
 for(const level of ['log','info','warn','error','debug']){
  const original=logger[level];if(typeof original!=='function')continue;
  function wrapped(...args){try{send('console',{level,argumentTypes:args.map(v=>typeof v)});}catch{}return original.apply(this,args);}
  logger[level]=wrapped;
  undo.push(()=>{if(logger[level]===wrapped)logger[level]=original;});
 }
 return ()=>undo.forEach(fn=>fn());
}
export function reactBindings(React){
 function useTrace(name,props,hooks,parent='root'){
  const prev=React.useRef(null);
  React.useEffect(()=>{
   const sig=JSON.stringify([props,hooks]);
   send('component',{name,parent,props,hooks,unchangedSelection:prev.current===sig});
   prev.current=sig;
  });
 }
 function Boundary({id,children}){return React.createElement(React.Profiler,{id,onRender:reactProfiler},children);}
 return {useTrace,Boundary};
}
export function vueRenders(app){
 let enabled=true;
 function record(phase){return function(){
  if(enabled)send('component',{name:this.$options?.name||'anonymous',parent:this.$parent?.$options?.name||'root',phase});
 };}
 app.mixin({mounted:record('mount'),updated:record('update'),unmounted:record('unmount')});
 return ()=>{enabled=false;};
}
export function hydrationTimer(){
 const begin=performance.now();return ()=>hydration('ready',Math.round(performance.now()-begin));
}
