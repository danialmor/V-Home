const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/../ai-plan.js','utf8');
const plans={t:1,hid:{one:true},plans:{1002:[
 {code:'1002',id:'one',title:'A',html:'<table>Example</table>',at:2},
 {code:'1002',id:'two',title:'B',rows:[['1.1','Task'],['1.1','Second'],['','Blank A'],['','Blank B']],at:1}
]}};
const store=new Map(),tick=()=>new Promise(setImmediate);
async function boot(user='u',fail=false){
 let loaded;const ready=new Promise(r=>loaded=r);const listeners=[],owner=JSON.stringify(['tenant',user,'T002','member']);
 const c={console,Event,TextEncoder,crypto:require('node:crypto').webcrypto,
 document:{createElement:()=>({}),getElementById:()=>null,head:{appendChild(){}},querySelectorAll:()=>{loaded();return []},
 dispatchEvent(){},addEventListener:(type,f)=>{if(type==='click')listeners.push(f)}},
 VXRecords:{scope:()=>owner,read:async k=>k==='msp-aiplans'?structuredClone(plans):store.get(k),
 change:async(k,edit,scope)=>{assert.match(k,/^msp-plan-view-/);assert.equal(scope,owner);
 if(fail)throw Error('offline');store.set(k,edit(store.get(k)))}}};
 c.window=c;vm.runInNewContext(source,c);await ready;await tick();
 function card(id,hidden){
  const body={hidden},card={querySelector:()=>body};
  const b={dataset:{apo:JSON.stringify(['1002',id])},hasAttribute:k=>k==='data-apo',
   closest:k=>k==='[data-plan-card]'?card:k==='[data-apo],[data-apx]'?b:null,
   'aria-expanded':String(!hidden),getAttribute:k=>b[k],setAttribute:(k,v)=>b[k]=v};
  return {body,b,click:()=>listeners.forEach(f=>f({target:b}))};
 }
 return {card,click:target=>listeners.forEach(f=>f({target})),html:()=>c.VXAIPLAN.saved({uid:1002,n:'Test'})};
}
(async()=>{
 const a=await boot(),one=a.card('one',true),two=a.card('two',false);
 assert.match(a.html(),/data-plan-activities hidden/);
 assert.match(a.html(),/sptree/);
 for(const name of ['Task','Second','Blank A','Blank B'])assert.ok(a.html().includes('>'+name+'<'));
 checkLevels(a);checkFilters();
 one.click();assert.equal(one.body.hidden,false);assert.equal(one.b.textContent,'Hide activities');
 two.click();assert.equal(two.body.hidden,true);assert.equal(one.body.hidden,false);
 two.click();two.click();await tick();
 assert.equal(store.size,1);assert.deepEqual([...a.html().matchAll(/data-plan-activities( hidden)?>/g)].map(m=>!!m[1]),[false,true]);
 assert.equal((await boot()).html(),a.html());
 assert.notEqual((await boot('another')).html(),a.html());
 const offline=await boot('offline',true),b=offline.card('one',true);
 b.click();await tick();assert.equal(b.body.hidden,false);assert.ok(!b.b.disabled);
 b.click();assert.equal(b.body.hidden,true);assert.equal(b.b.textContent,'Show activities');
 assert.deepEqual(plans.hid,{one:true});
 console.log('PASS saved plan toggles, separate cards, re-open, account isolation and offline display');
})().catch(err=>{console.error(err);process.exitCode=1});

function checkLevels(a){
 const rows=['1','1.2','1.2.3','1.2.3.4','2'].map(w=>{
  const button={setAttribute(k,v){this[k]=v}};
  return {dataset:{gp:w,anc:w.split('.').slice(0,-1).map((_,i)=>w.split('.').slice(0,i+1).join('.')).join(' ')},
   querySelector:()=>button,classList:{toggle(k,v){this[k]=v},contains(k){return this[k]}}};
 });
 const root={querySelectorAll:s=>s.includes('vcol')?rows.filter(r=>r.classList.vcol):rows};
 for(const [vlv,n] of [[1,2],[2,3],[3,4],[0,5]]){
  a.click({closest:s=>s==='.aipv'?root:s==='[data-vlv]'?{dataset:{vlv}}:null});
  assert.equal(rows.filter(r=>!r.hidden).length,n);
  assert.equal(rows[0].querySelector()['aria-expanded'],String(vlv!==1));
 }
}
function checkFilters(){
 const html=fs.readFileSync(__dirname+'/../index.html','utf8'),TF={},ctx={TF};
 vm.runInNewContext(html.slice(html.indexOf('function tfKey('),html.indexOf('function tfInit(')),ctx);
 const rows=['1','1.1','1.2','2','2.1'].map((w,i)=>({dataset:{gp:w.length===1?w:null,anc:w.length===1?'':w[0]},
  style:{},cells:[{textContent:['A','C','B','Z','D'][i],querySelector:()=>null}]}));
 const body={rows,append(...r){this.rows=r}};
 function table(id){return {tHead:{rows:[{cells:[]}]},tBodies:[body],matches:()=>true,querySelector:s=>s==='tr[data-gp]',
  closest:s=>s==='[data-plan-card]'?{querySelector:()=>({dataset:{apo:id}})}:null}}
 const tb=table('a');tb.__tfk=ctx.tfKey(tb);
 assert.notEqual(tb.__tfk,ctx.tfKey(table('b')));
 const state=TF[tb.__tfk]={sort:{c:0,d:-1},q:{0:'D'}};
 ctx.tfApply(tb);assert.deepEqual(body.rows,[rows[3],rows[4],...rows.slice(0,3)]);
 assert.deepEqual(rows.map(r=>r.style.display),['none','none','none','','']);
 state.sort=null;state.q={};ctx.tfApply(tb);assert.deepEqual(body.rows,rows);
}
