const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const c={Option:function(text,value){this.text=text;this.value=value}};c.window=c;
for(const path of ['../../shared/msp-access.js','../access-bar.js'])vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,path),'utf8'),c);
const sels=Array.from({length:3},()=>({value:'',replaceChildren(o){this.value='';this.items=[o]},add(o){this.items.push(o)}}));
const [t,u,p]=sels,status={dataset:{}},button={},bar={style:{},previousElementSibling:{getBoundingClientRect:()=>({height:72})},querySelectorAll:()=>sels,querySelector:k=>k==='output'?status:button};
const tenants=[1,2].map(id=>({id,name:'Sample '+id,code:'T00'+id}));
let resolve,disabled=false;
const users=['sup','director','sup'].map((msp_title,id)=>({id:id+1,msp_title,active:true,mods:['project-control'],name:'User',code:String(id),msp_projects:id===0?['1002']:[]}));
const detail=i=>({tenant:tenants[i],active:!disabled,users,dashboardRoles:['sup','director'].map(id=>({name:id,id,perms:[]}))});
const api=async(method,url)=>{assert.equal(method,'GET');if(url.endsWith('/1'))return new Promise(r=>resolve=r);return url.endsWith('/2')?detail(1):{tenants}};
const cloud={on:true,getDocGlobal:async key=>{assert(key.startsWith('msp-t002-'));return key.endsWith('archive')?{codes:{1010:1},deleted:{1011:1}}:{rows:{1002:{name:'A'},1009:{name:'B'},1010:{},1011:{}}}}};
(async()=>{
 const close=c.VXAccessBar.mount(bar,api,cloud,()=>true);await new Promise(setImmediate);
 assert.equal(t.items.length,3);assert(u.disabled&&p.disabled);
 t.value='1';const first=t.onchange();t.value='2';await t.onchange();resolve(detail(0));await first;
 assert.equal(p.items.length,3);assert.equal(u.items.length,4);
 u.value='1';p.value='1002';p.onchange();assert.equal(status.dataset.state,'yes');
 p.value='1009';p.onchange();assert.equal(status.dataset.state,'no');
 u.value='2';u.onchange();assert.equal(status.dataset.state,'yes');
 u.value='3';u.onchange();assert.equal(status.dataset.state,'no');
 disabled=true;await button.onclick();assert.equal(status.textContent,'Denied · Inactive subscription');
 close();assert(bar.hidden&&u.disabled&&t.items.length===1);
 console.log('PASS: subscription race, active projects, assigned, unassigned, executive, refresh, cleanup')
})()
