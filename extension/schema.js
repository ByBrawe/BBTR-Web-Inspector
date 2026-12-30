(function(g){
 "use strict";
 // Bounded read-only IndexedDB helpers. Never upgrade a database.
 const FALLBACK_LIMITS={
   dbs:60,debugDbs:20,stores:60,indexes:40,timeoutMs:4000,anyTimeoutMs:5000,rowChars:16000,
   debug:{rows:200,bytes:160000},any:{rows:800,bytes:320000},
   ser:{nodes:5000,string:12000,array:500,keys:300}
 };
 const LIMITS=(()=>{
   const src=g.BBTR?.CAPTURE_MODES?.klon?.idb;
   return src?JSON.parse(JSON.stringify(src)):JSON.parse(JSON.stringify(FALLBACK_LIMITS));
 })();
 function resolveLimits(lim){
   const src=lim&&typeof lim==="object"?lim:{};
   return {
     dbs:Number.isFinite(src.dbs)?src.dbs:LIMITS.dbs,
     debugDbs:Number.isFinite(src.debugDbs)?src.debugDbs:LIMITS.debugDbs,
     stores:Number.isFinite(src.stores)?src.stores:LIMITS.stores,
     indexes:Number.isFinite(src.indexes)?src.indexes:LIMITS.indexes,
     timeoutMs:Number.isFinite(src.timeoutMs)?src.timeoutMs:LIMITS.timeoutMs,
     anyTimeoutMs:Number.isFinite(src.anyTimeoutMs)?src.anyTimeoutMs:LIMITS.anyTimeoutMs,
     rowChars:Number.isFinite(src.rowChars)?src.rowChars:LIMITS.rowChars,
     debug:{rows:Number.isFinite(src.debug?.rows)?src.debug.rows:LIMITS.debug.rows,bytes:Number.isFinite(src.debug?.bytes)?src.debug.bytes:LIMITS.debug.bytes},
     any:{rows:Number.isFinite(src.any?.rows)?src.any.rows:LIMITS.any.rows,bytes:Number.isFinite(src.any?.bytes)?src.any.bytes:LIMITS.any.bytes},
     ser:{nodes:Number.isFinite(src.ser?.nodes)?src.ser.nodes:LIMITS.ser.nodes,string:Number.isFinite(src.ser?.string)?src.ser.string:LIMITS.ser.string,array:Number.isFinite(src.ser?.array)?src.ser.array:LIMITS.ser.array,keys:Number.isFinite(src.ser?.keys)?src.ser.keys:LIMITS.ser.keys}
   };
 }
 const ELLIPSIS="…[kısaltıldı]";
 // Convert structured-clone values (Blob, File, Date, Map, Set, typed arrays, BigInt, cycles) to JSON-safe text.
 function serializeValue(v,depth=0,seen=new WeakSet(),state={nodes:0}){
   const cfg=state.cfg||LIMITS.ser;
   if(state.nodes++>cfg.nodes)return "[düğüm sınırı]";
   if(v===null)return null;
   const t=typeof v;
   if(t==="string")return v.length>cfg.string?v.slice(0,cfg.string)+ELLIPSIS:v;
   if(t==="number")return Number.isFinite(v)?v:String(v);
   if(t==="boolean")return v;
   if(t==="bigint")return {__type:"BigInt",value:String(v)};
   if(t==="undefined")return {__type:"Undefined"};
   if(t==="function")return {__type:"Function",name:v.name||""};
   if(t==="symbol")return {__type:"Symbol",value:String(v.description||"")};
   if(depth>8)return "[derinlik sınırı]";
   if(seen.has(v))return "[döngü]";
   seen.add(v);
   try{
     if(v instanceof Date)return isNaN(v.getTime())?{__type:"Date",invalid:true}:{__type:"Date",iso:v.toISOString()};
     if(v instanceof RegExp)return {__type:"RegExp",source:v.source,flags:v.flags};
     if(typeof Blob!=="undefined"&&v instanceof Blob){
       const isFile=typeof File!=="undefined"&&v instanceof File;
       const out={__type:isFile?"File":"Blob",size:v.size,type:v.type||""};
       if(isFile){out.name=v.name;out.lastModified=v.lastModified;}
       return out;
     }
     if(v instanceof ArrayBuffer)return {__type:"ArrayBuffer",bytes:v.byteLength};
     if(ArrayBuffer.isView(v))return {__type:v.constructor?.name||"TypedArray",bytes:v.byteLength};
     if(v instanceof Map){
       const entries=[];let n=0;
       for(const [k,val] of v){if(n++>=100){entries.push(["…","…"]);break;}entries.push([serializeValue(k,depth+1,seen,state),serializeValue(val,depth+1,seen,state)]);}
       return {__type:"Map",entries};
     }
     if(v instanceof Set){
       const values=[];let n=0;
       for(const val of v){if(n++>=100){values.push("…");break;}values.push(serializeValue(val,depth+1,seen,state));}
       return {__type:"Set",values};
     }
     if(v instanceof Error)return {__type:v.name||"Error",message:String(v.message||"").slice(0,1000)};
     if(typeof Node!=="undefined"&&v instanceof Node)return {__type:"Node",name:v.nodeName};
     if(Array.isArray(v)){
       const arr=v.slice(0,cfg.array).map(x=>serializeValue(x,depth+1,seen,state));
       if(v.length>cfg.array)arr.push("…[+"+(v.length-cfg.array)+" öğe]");
       return arr;
     }
     const out={};
     const keys=Object.keys(v);
     for(const k of keys.slice(0,cfg.keys)){
       let val;try{val=v[k];}catch{val="[okunamadı]";}
       out[k.slice(0,200)]=serializeValue(val,depth+1,seen,state);
     }
     if(keys.length>cfg.keys)out.__truncatedKeys=keys.length-cfg.keys;
     return out;
   }catch{return "[serileştirilemedi]";}
   finally{seen.delete(v);}
 }
 function keyPathView(k){
   if(k==null)return null;
   if(typeof k==="string")return k;
   if(Array.isArray(k))return k.map(String);
   try{return Array.from(k).map(String);}catch{return String(k);}
 }
 function indexView(ix,clean){
   const keyPath=keyPathView(ix.keyPath);
   return {name:clean(ix.name),keyPath:typeof keyPath==="string"||Array.isArray(keyPath)?keyPath:null,unique:!!ix.unique,multiEntry:!!ix.multiEntry};
 }
 // Read only the schema of explicitly named debug databases. Never upgrade a database.
 function schema(factory,info,clean,lim){
   const L=resolveLimits(lim);
   if(!info?.name?.startsWith('bbtr.debug.')||!Number.isInteger(info.version)||info.version<1)return Promise.resolve(null);
   return new Promise(resolve=>{
     let request,closed=false;
     const finish=result=>{if(closed)return;closed=true;clearTimeout(timer);resolve(result);};
     const timer=setTimeout(()=>finish(null),L.timeoutMs);
     try{request=factory.open(info.name,info.version);}catch{finish(null);return;}
     request.onupgradeneeded=()=>{request.transaction.abort();finish(null);};
     request.onblocked=request.onerror=()=>finish(null);
     request.onsuccess=()=>{
       const db=request.result;
       try{
         if(closed)return;
         const stores=[];
         for(const name of Array.from(db.objectStoreNames).slice(0,L.stores)){
           const store=db.transaction(name,'readonly').objectStore(name);
           const indexes=[];
           try{for(const ixName of Array.from(store.indexNames).slice(0,L.indexes)){const ix=store.index(ixName);const kp=keyPathView(ix.keyPath);indexes.push({name:clean(ixName),keyPath:typeof kp==='string'||Array.isArray(kp)?kp:null,unique:!!ix.unique,multiEntry:!!ix.multiEntry});}}catch(_){}
           stores.push({name:clean(name),keyPath:keyPathView(store.keyPath),autoIncrement:!!store.autoIncrement,indices:Array.from(store.indexNames).slice(0,L.indexes).map(clean),indexes});
         }
         finish({name:clean(info.name),version:db.version,stores});
       }catch{finish(null);}finally{db.close();}
     };
   });
 }
 // Optional record dump. Debug-only mode is used by storageValues; any-name mode is used by indexedDb.
 function dumpRecords(factory,info,clean,limit,maxBytes,allowAny,rowChars,timeoutMs,lim){
   const L=resolveLimits(lim);
   const validName=typeof info?.name==='string'&&info.name.length>0&&(allowAny||info.name.startsWith('bbtr.debug.'));
   if(!validName||!Number.isInteger(info.version)||info.version<1)return Promise.resolve(null);
   const clip=Math.max(200,Number.isFinite(rowChars)?rowChars:L.rowChars);
   const timeout=Math.max(200,Number.isFinite(timeoutMs)?timeoutMs:(allowAny?L.anyTimeoutMs:L.timeoutMs));
   const maxRows=Number.isFinite(limit)?limit:(allowAny?L.any.rows:L.debug.rows);
   const maxTotalBytes=Number.isFinite(maxBytes)?maxBytes:(allowAny?L.any.bytes:L.debug.bytes);
   return new Promise(resolve=>{
     let request,db,closed=false;
     const finish=result=>{if(closed)return;closed=true;clearTimeout(timer);try{db?.close();}catch{}resolve(result);};
     const timer=setTimeout(()=>finish(null),timeout);
     try{request=factory.open(info.name,info.version);}catch{finish(null);return;}
     request.onupgradeneeded=()=>{request.transaction.abort();finish(null);};
     request.onblocked=request.onerror=()=>finish(null);
     request.onsuccess=()=>{
       db=request.result;
       try{
         if(closed)return;
         const allNames=Array.from(db.objectStoreNames);
         const names=allNames.slice(0,L.stores);
         if(!names.length){finish({name:clean(info.name),version:db.version,stores:[],stats:{stores:0,storesTotal:allNames.length,rows:0,chars:0,truncated:false}});return;}
         const tx=db.transaction(names,'readonly');
         const out=[];let left=maxRows,bytes=0,rows=0,rowClipped=false;
         tx.oncomplete=()=>{
           const truncated=left<=0||bytes>=maxTotalBytes||rowClipped||allNames.length>names.length;
           finish({name:clean(info.name),version:db.version,stores:out,truncated,stats:{stores:names.length,storesTotal:allNames.length,rows,chars:bytes,truncated}});
         };
         tx.onerror=tx.onabort=()=>finish(null);
         for(const storeName of names){
           const store=tx.objectStore(storeName),storeOut={name:clean(storeName),rows:[],truncated:false};
           try{
             storeOut.keyPath=keyPathView(store.keyPath);storeOut.autoIncrement=!!store.autoIncrement;
             const indexes=[];
             for(const ixName of Array.from(store.indexNames).slice(0,L.indexes)){try{indexes.push(indexView(store.index(ixName),clean));}catch(_){}}
             storeOut.indexes=indexes;storeOut.indexesTotal=store.indexNames.length;
           }catch(_){storeOut.metaUnavailable=true;}
           out.push(storeOut);
           let req;
           try{req=store.openCursor();}catch{storeOut.truncated=true;continue;}
           req.onsuccess=()=>{
             const c=req.result;
             if(!c)return;
             if(left<=0||bytes>=maxTotalBytes){storeOut.truncated=true;return;}
             try{
               const rowObj=serializeValue({key:c.key,value:c.value},0,new WeakSet(),{nodes:0,cfg:L.ser});
               const raw=JSON.stringify(rowObj);
               if(raw.length>clip){
                 storeOut.rows.push({key:rowObj?.key??null,clipped:true,preview:raw.slice(0,clip)});
                 storeOut.truncated=true;rowClipped=true;bytes+=clip;left--;rows++;
               }else{
                 storeOut.rows.push(rowObj);bytes+=raw.length;left--;rows++;
               }
             }catch{storeOut.rows.push({key:serializeValue(c.key,0,new WeakSet(),{nodes:0,cfg:L.ser}),clipped:true,error:"serialize"});storeOut.truncated=true;left--;rows++;}
             try{c.continue();}catch{storeOut.truncated=true;}
           };
           req.onerror=()=>{storeOut.truncated=true;};
         }
       }catch{finish(null);}
     };
   });
 }
 const dump=(factory,info,clean,limit,maxBytes,rowChars,timeoutMs,lim)=>{
   const L=resolveLimits(lim);
   return dumpRecords(factory,info,clean,Number.isFinite(limit)?limit:L.debug.rows,Number.isFinite(maxBytes)?maxBytes:L.debug.bytes,false,Number.isFinite(rowChars)?rowChars:L.rowChars,Number.isFinite(timeoutMs)?timeoutMs:L.timeoutMs,lim);
 };
 const dumpAny=(factory,info,clean,limit,maxBytes,rowChars,timeoutMs,lim)=>{
   const L=resolveLimits(lim);
   return dumpRecords(factory,info,clean,Number.isFinite(limit)?limit:L.any.rows,Number.isFinite(maxBytes)?maxBytes:L.any.bytes,true,Number.isFinite(rowChars)?rowChars:L.rowChars,Number.isFinite(timeoutMs)?timeoutMs:L.anyTimeoutMs,lim);
 };
 g.BBTRSchema=schema;
 g.BBTRSchemaDump=dump;
 g.BBTRSchemaDumpAny=dumpAny;
 g.BBTRSchemaLimits=LIMITS;
})(globalThis);
