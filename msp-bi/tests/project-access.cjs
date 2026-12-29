const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(require('path').join(__dirname,'../..',f),'utf8');
const src=read('shared/demo.js'),policy=read('shared/msp-access.js'),access=read('msp-bi/access.js');
const ctx={};ctx.window=ctx;
vm.runInNewContext(policy+src.slice(src.indexOf('  var MSP_PERMS ='),src.indexOf('  function home(u)')),ctx);
const deputies=['tmxbh46h9','tmxbh4gi5','tmxbh4zp9','tmxbh58ke'];
const tenant={code:'T002',msp_roles:deputies.map(id=>({id,name:'Custom deputy',perms:['answer']}))};
const user=(id,projects=[],role='member',t=tenant)=>ctx.mspAccess({role,msp_title:id,msp_projects:projects},t);
function open(acc,changes={}){
 const c={location:{search:'',replace(){c.redirect=true}},document:{documentElement:{style:{},classList:{add(){}}},head:{appendChild(){}},createElement:()=>({})},addEventListener(){},
 localStorage:{getItem:()=>JSON.stringify({tc:'t002',role:'user',msp:true,acc,...changes})},
 VX_CLOUD:{getDoc:async()=>({}),listFiles:async()=>[{name:'1002_a.xlsx'},{name:'1009_a.xlsx'},{name:'unknown.xlsx'}]}};
 c.window=c;vm.runInNewContext(policy+access,c);return c
}
(async()=>{
 for(const a of [null,{},user('sup'),user('control'),user('pm',[' ']),user('unknown',['1002']),user('',[1001]),{legacy:true,full:true},user('sup',[1001],'member',{...tenant,msp_removed:['sup']})]){
  const c=open(a);assert(c.redirect);assert(!c.VXACC.sees('1002'));assert(!c.VXACC.can('progress'));assert(!c.VXACC.can('upload'))
 }
 const restricted=open(user('sup',['۱۰۰۲']));
 assert(restricted.VXACC.sees(1002));assert(!restricted.VXACC.sees('1009'));
 assert.equal((await restricted.VX_CLOUD.listFiles('msp-bi')).length,1);
 await assert.rejects(restricted.VX_CLOUD.getDoc('msp-p-1009.json'));
 for(const title of ['director','deputy',...deputies]){
  const c=open(user(title));assert(!c.redirect);assert(!c.VXACC.full);
  assert(c.VXACC.sees('1002'));assert(c.VXACC.sees('99999'));assert(!c.VXACC.can('manage'));assert(!c.VXACC.can('upload'));
 }
 assert(user(deputies[0],[],'member',{...tenant,code:'T003'}).denied);
 assert(open(user('dadmin')).VXACC.full);assert(open(user('',[],'owner')).VXACC.full);
 assert(open(null,{tc:'',role:'admin'}).VXACC.full);
 assert(open(user('director'),{paid:false}).redirect);
 assert(open(user('director'),{msp:false}).redirect);
 console.log('PASS: no assignments, missing/removed roles, past sessions, project scoping, future projects, four custom deputies, tenants, admins')
})()
// The panel should tick future projects dynamically without permanently expanding a user's explicit list.
const panel=read('admin/index.html');
const checks=[{type:'checkbox',value:'1002',checked:true,dataset:{}},{type:'checkbox',value:'1009',checked:false,dataset:{}}];
const extra={value:''},tip={},box={dataset:{cc:'one'},querySelectorAll:()=>checks,querySelector:()=>extra,after(){},addEventListener(){}};
const title={value:'sup',addEventListener(k,f){this.refresh=f}};
const preview={document:{createElement:()=>tip,querySelector:()=>box},S:{tenant},VXProjectAccess:ctx.VXProjectAccess};
vm.runInNewContext(panel.slice(panel.indexOf('function vxBindScope'),panel.indexOf('function vxAccFill'))+panel.slice(panel.indexOf('function vxCodesOf'),panel.indexOf('function vxAccessPage')),preview);
preview.vxBindScope(box,title,ctx.mspRoles(tenant));
assert(!checks[1].checked);
for (let id of ['director','deputy',...deputies]){
 title.value=id;title.refresh();
 assert(checks.every(c=>c.checked&&c.disabled));assert.deepEqual(Array.from(preview.vxCodesOf('one')),['1002'])
}
title.value='sup';title.refresh();assert(!checks[1].checked&&!checks[1].disabled);
