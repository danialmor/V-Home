const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const c={Option:function(text,value){this.text=text;this.value=value}};c.window=c;
for(const path of ['../../shared/msp-access.js','../access-bar.js'])vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,path),'utf8'),c);
const sels=Array.from({length:3},()=>({value:'',replaceChildren(o){this.value='';this.items=o?[o]:[]},add(o){this.items.push(o)}}));
const [t,u,p]=sels,status={dataset:{}},button={},bar={toggleAttribute(k,v){this[k]=v},style:{},previousElementSibling:{getBoundingClientRect:()=>({height:72})},querySelectorAll:()=>sels,querySelector:k=>k==='output'?status:button};
const tenants=[1,2].map(id=>({id,name:'Sample '+id,code:'T00'+id}));
let resolve,disabled=false;
const users=['sup','director','sup'].map((msp_title,id)=>({id:id+1,msp_title,active:true,mods:['project-control'],name:'User',code:String(id),msp_projects:id===0?['1002']:[]}));
const titles=['sup','director','deputy','tmxbh46h9','dadmin','pm'];
for(const id of ['deputy','tmxbh46h9','dadmin','missing','pm','sup'])users.push({...users[0],id,msp_title:id});
users.push({id:'owner',role:'owner',active:true});
users.find(u=>u.id==='pm').msp_projects=['1009','1002',1001,'1003','1004','1010','1011','9999'];
users.find(u=>u.id==='sup').msp_projects=['1010'];
const detail=i=>({subs:[{modules:['project-control']}],tenant:tenants[i],active:!disabled,users,dashboardRoles:titles.map(id=>({name:id,id,perms:[]}))});
const api=async(method,url)=>{assert.equal(method,'GET');if(url.endsWith('/1'))return new Promise(r=>resolve=r);return url.endsWith('/2')?detail(1):{tenants}};
let requests=0;const cloud={on:true,getDocGlobal:async key=>{requests++;assert(key.startsWith('msp-t002-'));return key.endsWith('archive')?{codes:{1010:1},deleted:{1011:1}}:{rows:{1001:{},1003:{},1004:{},1002:{name:'A'},1009:{name:'B'},1010:{},1011:{}}}}};
(async()=>{
 const close=c.VXAccessBar.mount(bar,api,cloud,()=>true);await new Promise(setImmediate);
 assert.equal(t.items.length,3);assert(u.disabled&&p.disabled);
 t.value='1';const first=t.onchange();t.value='2';await t.onchange();resolve(detail(0));await first;
 const select=async id=>{u.value=id;await u.onchange()};
 const hidden=()=>assert(p.hidden&&p.disabled&&!p.value&&!bar['data-scoped']);
 hidden();
 for(const id of ['owner','2','deputy','tmxbh46h9','dadmin']){
   await select(id);hidden();assert.equal(status.textContent,'Allowed · All projects')
 }
 for(const id of ['3','missing']){await select(id);hidden();assert.equal(status.dataset.state,'no')}
 assert.equal(requests,0);
 const pending=select('pm');await select('owner');await pending;hidden();
 await select('1');assert.equal(p.value,'1002');assert(p.disabled&&!p.hidden);assert.equal(p.items.length,1);
 await select('pm');assert.deepEqual(p.items.map(o=>o.value),['1001','1002','1003','1004','1009']);
 assert(!p.disabled&&!p.hidden);assert.equal(p.value,'1001');
 p.value='1009';p.onchange();assert.equal(status.dataset.state,'yes');
 await button.onclick();assert.equal(p.value,'1009');
 p.value='1011';p.onchange();assert.equal(status.dataset.state,'no');
 await select('sup');hidden();assert.equal(status.dataset.state,'no');
 await select('pm');await select('deputy');hidden();
 disabled=true;await button.onclick();assert.equal(status.textContent,'Denied · Inactive subscription');
 close();assert(bar.hidden&&u.disabled&&t.items.length===1);
 console.log('PASS: subscription race, one and five active projects, assigned, unassigned, executive, refresh, cleanup')
})()
