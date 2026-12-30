// Express middleware: store only method, route template, status, duration.
export function diagnosticTiming(write){
 return function timing(req,res,next){
  const start=performance.now();
  res.once('finish',()=>write({at:Date.now(),method:req.method,route:typeof req.route?.path==='string'?req.route.path:'unmatched',status:res.statusCode,durationMs:Math.round(performance.now()-start)}));
  next();
 };
}

export function sampleProcess(write,intervalMs=5000){
 let wall=performance.now(),usage=process.cpuUsage();
 const timer=setInterval(()=>{
  const now=performance.now(),cur=process.cpuUsage(),elapsed=now-wall;
  const cpu=(cur.user-usage.user+cur.system-usage.system)/1000;
  const mem=process.memoryUsage();
  write({at:Date.now(),cpuOneCorePercent:+(100*cpu/elapsed).toFixed(1),rssMiB:+(mem.rss/1048576).toFixed(2),heapMiB:+(mem.heapUsed/1048576).toFixed(2)});
  usage=cur;wall=now;
 },Math.max(100,intervalMs));
 timer.unref();return ()=>clearInterval(timer);
}
