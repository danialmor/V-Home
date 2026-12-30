const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/../ai-plan.js','utf8');
const plans={t:1,hid:{one:true},plans:{1002:[
 {code:'1002',id:'one',title:'A',html:'<table>Example</table>',at:2},
 {code:'1002',id:'two',title:'B',rows:[['1.1','Task']],at:1}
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
 return {card,html:()=>c.VXAIPLAN.saved({uid:1002,n:'Test'})};
}
(async()=>{
 const a=await boot(),one=a.card('one',true),two=a.card('two',false);
 assert.match(a.html(),/data-plan-activities hidden/);
 assert.match(a.html(),/sptree/);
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
