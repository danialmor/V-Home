// Serialized, revision-checked changes. Always read the current server copy before modifying it.
(function(){
 'use strict';
 const queues=new Map();
 function scope(){
  const c=window.VX_CLOUD;
  if(!c||!c.on||window.VXDEMO)throw Error('Online storage is unavailable.');
  const s=JSON.parse(localStorage.getItem('vxSess')||sessionStorage.getItem('vxSess')||'null');
  if(!s||!s.u)throw Error('Sign in first.');
  return JSON.stringify([c.tenant(),s.u,s.tc||'',s.role])
 }
 async function read(name,owner=scope()){
  const c=window.VX_CLOUD;
  await c.ready;
  if(owner!==scope())throw Error('Account changed.');
  const d=await c.getDoc(name);
  if(owner!==scope())throw Error('Account changed.');
  return d
 }
 async function change(name,edit,owner=scope()){
  const key=owner+name;
  const job=(queues.get(key)||Promise.resolve()).catch(()=>{}).then(async()=>{
   for(let retry=0;retry<3;retry++){
    const d=await read(name,owner),t=d?.t||0;
    const next=await edit(d);
    if(!next||scope()!==owner)throw Error('Cannot apply this change.');
    next.t=Math.max(Date.now(),Number(t)+1);
    try{
     const ack=await VX_CLOUD.putDocNow(name,next,t);
     if(!ack?.ok)throw Error('No server confirmation.');
    }catch(e){if(e.conflict&&retry<2)continue;throw e}
    const saved=await read(name,owner);
    if(JSON.stringify(saved)!==JSON.stringify(next))throw Error('Server verification failed. Refresh to check the latest data.');
    return saved
   }
  });
  queues.set(key,job);
  try{return await job}finally{if(queues.get(key)===job)queues.delete(key)}
 }
 window.VXRecords={read,change,scope}
})();
