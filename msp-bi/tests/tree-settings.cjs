const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(__dirname+'/../'+p,'utf8');
const html=read('index.html'),db=new Map(),storage=new Map();
const tick=()=>new Promise(setImmediate);
async function login(tc,u,cache=storage,demo=false){
 const localStorage={getItem:k=>cache.get(k),setItem:(k,v)=>cache.set(k,v)};
 localStorage.setItem('vxSess',JSON.stringify({tc,u,role:'user'}));
 const cloud={on:true,tenant:()=>tc,ready:Promise.resolve(),getDoc:async k=>db.get(k),
  putDocNow:async(k,v)=>{db.set(k,structuredClone(v));return {ok:true}}};
 const ctx=vm.createContext({localStorage,sessionStorage:localStorage,crypto:require('node:crypto').webcrypto,
  TextEncoder,S:[],open:{},fa:String,location:{search:''},toast:()=>{},console,setTimeout,clearTimeout,
  document:{querySelector:()=>null,getElementById:()=>null},VX_CLOUD:cloud,
  window:{VX_CLOUD:cloud,VXDEMO:demo,addEventListener(){}}});
 vm.runInContext(read('server-records.js'),ctx);
 ctx.VXRecords=ctx.window.VXRecords;
 vm.runInContext(html.slice(html.indexOf('var WCB='),html.indexOf('function gearHtml()')),ctx);
 await ctx.wcDoc;await tick();return ctx;
}
(async()=>{
 const a=await login('T002','one');
 assert.match(a.wcCols().join(','),/nm,wt,fp/);
 assert.equal(a.wcLabel('wt'),'Weight Factor');
 assert.equal(a.wcWeight({kids:[{wt:2},{wt:4}]}),6);
 assert.equal(a.wcWeight({kids:[{wt:2},{kids:[],d:5}]}),null);
 assert.equal(a.wcWeight({wt:0,kids:[],par:{hasWeights:true}}),0);
 assert.match(a.wcFactor({wt:0,kids:[]}),/—/);
 assert.match(a.wcFactor({wt:0.025}),/>0.025</);
 a.WC.show=['wt','nm','f_1'];a.WC.fields=[{id:'f_1',n:'Test',t:'n'}];a.WC.vals={f_1:{key:7}};
 a.WC.layouts=[{id:'l_1',n:'My layout',show:a.WC.show}];a.WC.cur='l_1';a.WC.lvl=3;
 a.wcSave();await a.wcFlush();assert.equal(a.wcPending,false);
 assert.equal(db.size,1);assert.equal([...db.values()][0].prefs.vals,undefined);
 const b=await login('T002','two');assert.ok(b.wcCols().includes('fp'));assert.equal(b.WC.fields.length,0);
 a.wcSave();assert.equal(a.wcPending,false);
 b.WC.show=['nm'];b.wcSave();await b.wcFlush();
 const c=await login('T001','one');assert.ok(c.wcCols().includes('du'));assert.equal(c.WC.cur,'');
 const d=await login('T002','one',new Map());
 assert.equal(d.wcCols().join(','),'wt,nm,f_1');assert.equal(d.WC.cur,'l_1');assert.equal(d.WC.lvl,3);
 assert.equal(d.wcLabel('f_1'),'Test');assert.equal(d.WC.vals.f_1,undefined);
 const e=await login('T002','one');assert.equal(e.WC.vals.f_1.key,7);
 e.VX_CLOUD.putDocNow=async()=>({ok:false});e.WC.show=['nm','wt'];e.wcSave();await e.wcFlush();
 assert.equal(e.wcPending,true);
 const f=await login('T002','one');await tick();assert.equal(f.wcPending,false);
 assert.equal((await login('T002','one',new Map())).wcCols().join(','),'nm,wt');
 const demo=await login('T002','one',new Map(),true);demo.wcSave();assert.equal(demo.wcOwner,'');
 assert.equal(db.size,2);
 console.log('Tree factors, layout isolation, server restore and retry passed');
})().catch(err=>{console.error(err);process.exitCode=1});
