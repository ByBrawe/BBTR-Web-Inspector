// Offline CLI for extracted archives, optional .map files and JSONL backend metrics.
import fs from 'node:fs';
import path from 'node:path';
import {SourceMap} from 'node:module';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
for(const file of ['core','zip','viewer','export'])require('../extension/'+file+'.js');
export function resolveLocation(event,build,cache){
 const d=event.data;if(!build||!d?.source||!(d.line>0))return;
 try{
  const key=decodeURIComponent(new URL(d.source).pathname).replace(/^\/+/, '');
  const candidate=path.resolve(build,key+'.map');
  if(!candidate.startsWith(build+path.sep)||!fs.existsSync(candidate)||!fs.realpathSync(candidate).startsWith(build+path.sep))return;
  if(!cache.has(candidate))cache.set(candidate,new SourceMap(JSON.parse(fs.readFileSync(candidate,'utf8'))));
  const mapped=cache.get(candidate).findEntry(d.line-1,Math.max(0,(d.column||1)-1));
  if(mapped.originalSource)d.original={source:mapped.originalSource,line:mapped.originalLine+1,column:mapped.originalColumn+1};
 }catch{d.mappingUnavailable=true;}
}
export function backendRows(raw,s){
 const rows=[];
 for(const line of raw.split(/\r?\n/)){
  if(!line.trim())continue;
  const {at,method,route,status,durationMs,cpuOneCorePercent,rssMiB,heapMiB}=JSON.parse(line);
  if(!Number.isFinite(at)||at<s.startedAt||at>s.endedAt)continue;
  let data,kind;
  if(Number.isFinite(cpuOneCorePercent)){kind='process';data={cpuOneCorePercent,rssMiB,heapMiB};}
  else if(Number.isFinite(durationMs)&&typeof route==='string'){kind='server-request';data={method,route:route.split(/[?#]/)[0],status,durationMs};}
  else continue;
  rows.push({at,category:'backend',kind,tabId:null,data});
 }
 return rows;
}
export async function analyze(root,out,dir,logs){
 const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
 const s=read('session.json'),events=read('events.json'),cache=new Map();
 const build=dir&&dir!=='-'?fs.realpathSync(dir):null;
 for(const e of events)resolveLocation(e,build,cache);
 if(logs)events.push(...backendRows(fs.readFileSync(logs,'utf8'),s));
 events.sort((a,b)=>a.at-b.at);s.categories={};s.count=events.length;
 for(const e of events)s.categories[e.category]=(s.categories[e.category]||0)+1;
 const stats=BBTREXPORT.summary(s,events);
 fs.writeFileSync(out,BBTRViewer.html(s,stats,events),{flag:'wx'});
 return stats;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [, ,root,out,dir,logs]=process.argv;
 if(!root||!out)throw Error('node integrations/analyze.mjs extracted-folder report-plus.html [dist|-] [backend.jsonl]');
 console.log(await analyze(root,out,dir,logs));
}
