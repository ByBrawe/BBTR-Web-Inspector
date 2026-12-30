(function(g){
  "use strict";
  let dbPromise;
  const db=()=>dbPromise ||= new Promise((resolve,reject)=>{
    const req=indexedDB.open("bbtr-inspector-v1",1);
    req.onupgradeneeded=()=>{
      const d=req.result;
      d.createObjectStore("sessions",{keyPath:"id"});
      const e=d.createObjectStore("events",{keyPath:"id",autoIncrement:true}); e.createIndex("session","sessionId");
    };
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  async function transaction(names,mode,fn){
    const d=await db();
    return new Promise((resolve,reject)=>{
      const tx=d.transaction(names,mode); let out;
      tx.oncomplete=()=>resolve(out); tx.onabort=tx.onerror=()=>reject(tx.error||new Error("IndexedDB işlemi başarısız."));
      try{fn(tx,v=>out=v);}catch(e){tx.abort();reject(e);}
    });
  }
  const putSession=s=>transaction(["sessions"],"readwrite",t=>t.objectStore("sessions").put(s));
  const getSession=id=>transaction(["sessions"],"readonly",(t,done)=>{const r=t.objectStore("sessions").get(id);r.onsuccess=()=>done(r.result);});
  const listSessions=()=>transaction(["sessions"],"readonly",(t,done)=>{const r=t.objectStore("sessions").getAll();r.onsuccess=()=>done(r.result.sort((a,b)=>b.startedAt-a.startedAt));});
  const getEvents=id=>transaction(["events"],"readonly",(t,done)=>{const r=t.objectStore("events").index("session").getAll(id);r.onsuccess=()=>done(r.result);});
  // Read one bounded page at a time using the index and primary key.
  function page(id,last=0){
    return transaction(["events"],"readonly",(t,done)=>{
      const r=t.objectStore("events").index("session").openCursor(IDBKeyRange.only(id));
      const rows=[];let bytes=0;
      r.onsuccess=()=>{
        const c=r.result;
        if(!c){done(rows);return;}
        if(c.primaryKey<last){c.continuePrimaryKey(id,last);return;}
        if(c.primaryKey===last){c.continue();return;}
        rows.push(c.value);bytes+=JSON.stringify(c.value).length;
        if(rows.length>=2000||bytes>=8000000){done(rows);return;}
        c.continue();
      };
    });
  }
  function append(id,events){
    return transaction(["sessions","events"],"readwrite",(t,done)=>{
      const s=t.objectStore("sessions"),es=t.objectStore("events"),r=s.get(id);
      r.onsuccess=()=>{
        const session=r.result;
        if(!session||session.endedAt){done(false);return;}
        for(const event of events){
          const row={...event,sessionId:id};
          const size=new TextEncoder().encode(JSON.stringify(row)).length;

          es.add(row);session.count++;session.bytes+=size;
          session.categories[row.category]=(session.categories[row.category]||0)+1;
        }
        s.put(session);done(true);
      };
    });
  }
  const endSession=(id,reason,health={})=>transaction(["sessions"],"readwrite",t=>{const s=t.objectStore("sessions"),r=s.get(id);r.onsuccess=()=>{if(r.result){r.result.endedAt=Date.now();r.result.endReason=reason;r.result.dropped+=(health.lost||0);r.result.health=health;s.put(r.result);}};});
  function deleteSession(id){return transaction(["sessions","events"],"readwrite",t=>{
    t.objectStore("sessions").delete(id);const r=t.objectStore("events").index("session").openCursor(IDBKeyRange.only(id));
    r.onsuccess=()=>{const c=r.result;if(c){c.delete();c.continue();}};
  });}
  g.BBTRDB={page,putSession,getSession,listSessions,getEvents,append,endSession,deleteSession};
})(globalThis);
