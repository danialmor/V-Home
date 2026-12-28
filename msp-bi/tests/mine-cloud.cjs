const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const source=file=>fs.readFileSync(require('path').join(__dirname,'..',file),'utf8');
const db=new Map(),storage={getItem:k=>k==='vxSess'?JSON.stringify({tc:'org',u:user}):null};
let user='tester',fail=false,conflict=false,badRead=false;
function client(){
 const c={TextEncoder,TextDecoder,crypto:require('node:crypto').webcrypto,atob,btoa,Event,console,
  document:{readyState:'loading',addEventListener(){},dispatchEvent(){}},addEventListener(){},setInterval(){},
  sessionStorage:storage,localStorage:storage,VX_CLOUD:{tenant:()=> 'org',on:true,ready:true,
   getDoc:async k=>{if(fail)throw Error('offline');return structuredClone(db.get(k)??null)},
   putDocNow:async(k,v,t)=>{
    if(conflict||t!==(db.get(k)?.t||0)){conflict=false;throw Object.assign(Error('conflict'),{conflict:true})}
    if(!badRead)db.set(k,structuredClone(v));return {ok:true}
   }}};
 c.window=c;
 for(const f of ['server-records.js','mine.js','work.js']){
  vm.runInNewContext(source(f).replace('window.VXNotebook={','window.helpers={notebook,links,format};window.VXNotebook={'),c)
 }
 return c
}
(async()=>{
 const a=client(),b=client(),{links,format,notebook}=a.helpers;
 const projects=[{uid:'1001',n:'هزار جریب'},{uid:'1002',n:'بهار'},{uid:'1003',n:'بهار آزادی'},{uid:'1004',n:'سجاد'}];
 assert.deepEqual([...links('پروژه هزار‌جريب، بهار آزادی و ۱۰۰۴',projects)],['1001','1003','1004']);
 assert.deepEqual([...links('۱۰۰۴۰ بهاری',projects)],[]);
 assert.deepEqual([...links('بهار آزادی',projects,'1001','1003')],['1001','1003']);
 assert.deepEqual([...links('سجاد',projects.concat({uid:'1005',n:'سجاد'}))],[]);
 assert.match(format(Date.UTC(2026,11,28,8,2,3)),/11:32:03/);
 const id=a.VXRecords.scope(),n=await notebook(id),pass='only for tests 123';
 await n.unlock(pass,true);
 const item={id:'a',ts:Date.now(),a:'test-private',codes:['1001','1003']};
 conflict=true;await n.write(list=>list.push(item));
 assert(!JSON.stringify([...db]).includes('test-private'));
 const two=await b.helpers.notebook(id);
 await assert.rejects(two.unlock('wrong secret',false));await two.unlock(pass,false);
 assert.equal((await two.list())[0].ts,item.ts);
 await two.write(list=>list.unshift({...item,id:'b'}));assert.equal((await n.list()).length,2);
 user='other';await assert.rejects(n.list(),/Account changed/);
 assert.equal(await (await notebook(a.VXRecords.scope())).exists(),false);user='tester';
 fail=true;await assert.rejects(n.write(x=>x.pop()),/offline/);fail=false;
 badRead=true;await assert.rejects(n.write(x=>x.pop()),/verification/);badRead=false;
 assert.equal((await n.list()).length,2);
 await n.write(x=>x.pop());assert.equal((await two.list()).length,1);
 a.VXWORK.rec('1001','permits',{name:'permit'});assert(await a.VXWORK.confirmed());
 assert(await a.VXWORK.put('1002','1.1',24));
 await b.VXWORK.load();assert.equal(b.VXWORK.last('1002','1.1').pc,24);
 assert.equal(b.VXWORK.recs('1001','permits')[0].name,'permit');
 const html=source('index.html'),start=html.indexOf('async function ghRead(');
 vm.runInNewContext(html.slice(start,html.indexOf('async function ghPut',start)),a);
 a.CLOUDF=true;a.GHS={};a.ghApi=()=>assert.fail('Public data fallback');
 assert.equal(await a.ghRead('index.json'),null);fail=true;
 await assert.rejects(a.ghRead('index.json'),/offline/);
 console.log('PASS: Persian project links, Tehran time, encrypted notebook, second client, conflict, failed writes, work records and server-only reads')
})();
