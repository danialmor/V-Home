/* Home: read-only permission preview. No sign-in as another user, no permission writes.
 * Static Pages: use only the already-synchronized Control Panel browser snapshot.
 * This is not a new server security boundary. Never download the raw cloud panel document here.
 * Server-hosted Home: same-origin authenticated admin GET endpoints only. */
(function(){
'use strict';
const bar=document.getElementById('homeAccessBar'),grid=document.getElementById('platformGrid');
if(!bar||!grid)return;
const group=bar.querySelector('#homeAccessGroup'),person=bar.querySelector('#homeAccessPerson'),reset=bar.querySelector('#homeAccessReset'),refresh=bar.querySelector('#homeAccessRefresh'),summary=bar.querySelector('#homeAccessSummary'),scope=bar.querySelector('#homeAccessScope'),source=bar.querySelector('#homeAccessSource'),role=bar.querySelector('#homeAccessRole'),codes=bar.querySelector('#homeAccessCodes'),counts=bar.querySelector('#homeAccessCounts'),dashboardTitle=bar.querySelector('#homeAccessDashboardTitle');
const AU=window.VX_AUTH,staticPage=!!(AU&&AU.STATIC);
const asArray=v=>Array.isArray(v)?v:[];
const same=(a,b)=>String(a??'').toLowerCase()===String(b??'').toLowerCase();
const validUser=u=>!!(u&&(u.active===true||u.active===1));
const roleNames={admin:'Ecosystem administrator',owner:'Subscription owner',manager:'Manager',member:'Member',viewer:'View only',service:'Service'};
const rights=['upload','files','aiplan','progress','delays','answer','manage','map','all'];
// Same standard title definitions as shared/demo.js. Evaluation is the shared project access policy.
const defaults=[
{id:'dadmin',name:'Dashboard admin',perms:rights},{id:'director',name:'Director',perms:['answer','aiplan','all']},
{id:'control',name:'Project control',perms:['upload','files','aiplan','progress','answer','manage','map','all']},
{id:'pm',name:'Project manager',perms:['files','aiplan','progress','delays','answer']},{id:'sup',name:'Site supervisor',perms:['progress','delays']},{id:'eng',name:'Site engineer',perms:['progress','delays']},
{id:'viewer',name:'Viewer',perms:[]},{id:'deputy',name:'Deputy of execution',perms:['aiplan','answer','progress','all']},
{id:'expert',name:'Executive affairs expert',perms:['progress','delays','answer','files','all']},{id:'secretary',name:'Secretary',perms:['files','all']},{id:'dmgr',name:'Design manager',perms:['files','all']},{id:'designer',name:'Designer',perms:['files']}];
let authToken='',actorId=null,adapter=null,selected=null,ticket=0,rows=[],groups=[],savedLinks=[];
const safeGet=k=>{try{return localStorage.getItem(k)||''}catch(e){return ''}};
const status=(text)=>{summary.textContent=text;};
const setScope=(text='',extra='')=>{scope.textContent=text;codes.textContent=extra;codes.title=extra;};
function fill(select,placeholder,items,keep){
 select.replaceChildren(new Option(placeholder,''));
 items.forEach(item=>{const o=new Option(item.label,item.key);o.setAttribute('translate','no');select.add(o)});
 select.disabled=!items.length;
 if(keep&&items.some(item=>item.key===keep))select.value=keep;
}
function currentStatic(){
 const s=AU&&AU.session(),token=safeGet('hub.token');
 if(!s||s.role!=='admin'||!s.u||!/^demo-\d+$/.test(token))return null;
 let snapshot;try{snapshot=JSON.parse(safeGet('tsuba.demo.v1'))}catch(e){return null}
 if(!snapshot||!Array.isArray(snapshot.users))return null;
 const me=snapshot.users.find(u=>'demo-'+u.id===token);
 if(!me||!validUser(me)||me.role!=='admin'||me.tenant_id!=null||!same(me.code,s.u))return null;
 return {snapshot,me,token};
}
function projectRole(t,u){
 let rr=asArray(t.msp_roles).length?asArray(t.msp_roles).filter(r=>r.id!=='dadmin'):defaults.slice(1);
 const removed=asArray(t.msp_removed),builtins=defaults.slice(1);
 rr=rr.concat(builtins.filter(r=>!removed.includes(r.id)&&!rr.some(q=>q.id===r.id)));
 return [defaults[0]].concat(rr).find(r=>r.id===u.msp_title)||null;
}
function summarizeUser(u,t,sub,active,mode){
 const live=!!validUser(u),owner=!!t&&u.role==='owner',admin=!t&&u.role==='admin';
 const grants=u.grants&&typeof u.grants==='object'?u.grants:{},map={'msp-bi':['project-control','messenger'],aide:['executive-desk']};
 const subscribed=asArray(sub&&sub.modules);
 let sites=admin?[]:t?owner?subscribed.slice():asArray(u.mods).filter(m=>subscribed.includes(m)):Object.keys(grants).filter(k=>!!grants[k]).flatMap(k=>map[k]||[k]);
 let dashboard=null;
 if(mode==='snapshot'&&window.VXProjectAccess){
  const r=admin||owner?{id:u.role,name:admin?'Ecosystem administrator':'Subscription owner',perms:rights}:t?projectRole(t,u):null;
  dashboard=VXProjectAccess.evaluate(t&&t.code,r,u.msp_projects,admin||owner);
  if(dashboard.denied||t&&t.msp===false)sites=sites.filter(s=>s!=='project-control');
 }else if(admin||owner){dashboard={all:true,denied:false,projects:[],name:roleNames[u.role]};if(t&&t.msp===false)sites=sites.filter(s=>s!=='project-control')}
 const msp=admin||sites.includes('project-control');
 return {key:String(u.id),label:String(u.name||u.code||u.id)+' · '+String(u.ucode||u.code||u.id),role:String(u.role||''),active:live,paid:t?!!active:true,admin,sites:[...new Set(sites)],msp,dashboard,tenant:!!t};
}
function staticAdapter(){
 return {
  mode:'snapshot',
  async groups(){const c=currentStatic();if(!c||c.token!==authToken)throw Error('unauthorized');
    return [{key:'staff',label:'Head office'}].concat(asArray(c.snapshot.tenants).map(t=>({key:String(t.id),label:String(t.name||t.code)+' · '+String(t.code||'')})))},
  async users(key){const c=currentStatic();if(!c||c.token!==authToken)throw Error('unauthorized');
    const d=c.snapshot;
    if(key==='staff')return d.users.filter(u=>u.tenant_id==null).map(u=>summarizeUser(u,null,null,true,'snapshot'));
    const t=asArray(d.tenants).find(t=>String(t.id)===key);if(!t)return [];
    const sub=asArray(d.subs).filter(x=>String(x.tenant_id)===key).sort((a,b)=>Number(b.created||0)-Number(a.created||0))[0];
    const active=t.status==='active'&&!!sub&&(!sub.ends||Number(sub.ends)>Date.now()/1000);
    return d.users.filter(u=>String(u.tenant_id)===key).map(u=>summarizeUser(u,t,sub,active,'snapshot'))
  }
 }
}
async function api(path){const u=new URL('/api/v1'+path,location.origin);if(u.origin!==location.origin)throw Error('origin');const r=await fetch(u.href,{method:'GET',headers:{Authorization:'Bearer '+authToken},cache:'no-store',credentials:'same-origin'});if(!r.ok)throw Error('authorization');return r.json()}
function serverAdapter(){return {mode:'server',async groups(){const r=await api('/admin/tenants');return [{key:'staff',label:'Head office'}].concat(asArray(r.tenants).map(t=>({key:String(t.id),label:String(t.name||t.code)+' · '+String(t.code||'')})))},async users(key){if(key==='staff'){const r=await api('/admin/users');return asArray(r.users).map(u=>summarizeUser(u,null,null,true,'server'))}const r=await api('/admin/tenants/'+encodeURIComponent(key));if(!r.tenant||String(r.tenant.id)!==key)return [];return asArray(r.users).map(u=>summarizeUser(u,r.tenant,asArray(r.subs)[0],r.active,'server'))}}}
function canShow(){return !!adapter&&safeGet('hub.token')===authToken&&(!staticPage||!!currentStatic())}
function restore(){
 document.body.removeAttribute('data-home-access-preview');
 savedLinks.forEach(({el,href,tab,aria})=>{if(href!==null)el.setAttribute('href',href);else el.removeAttribute('href');if(tab===null)el.removeAttribute('tabindex');else el.setAttribute('tabindex',tab);if(aria===null)el.removeAttribute('aria-disabled');else el.setAttribute('aria-disabled',aria)});savedLinks=[];
 grid.querySelectorAll('[data-preview-status]').forEach(el=>{el.removeAttribute('data-preview-status');el.querySelector('.preview-badge')?.remove()});
 selected=null;role.textContent='Administrator';dashboardTitle.textContent='';counts.textContent='';setScope();reset.disabled=true;
}
function lockAll(){
 document.body.setAttribute('data-home-access-preview','');
 grid.querySelectorAll('a').forEach(el=>{savedLinks.push({el,href:el.getAttribute('href'),tab:el.getAttribute('tabindex'),aria:el.getAttribute('aria-disabled')});el.removeAttribute('href');el.setAttribute('tabindex','-1');el.setAttribute('aria-disabled','true')})
}
function access(u,card){
 const kind=card.dataset.previewKind,slug=card.dataset.previewSlug;
 if(kind==='public')return ['public','Public'];
 if(kind==='reserved')return ['unknown','Not listed'];
 if(!u.active)return ['denied','Denied'];
 if(!u.paid){return slug==='users-panel'?['account','Billing only']:['denied','Denied']}
 if(u.admin)return ['allowed','Allowed'];
 if(slug==='users-panel')return ['account','Account only'];
 if(slug==='project-control'&&u.msp&&u.dashboard===null)return ['unknown','Scope unknown'];
 return u.sites.includes(slug)?['allowed','Allowed']:['denied','Denied']
}
function render(u){
 restore();if(!u||!canShow()){status('Select a user');return}
 selected=u;role.textContent=u.tenant&&u.role==='admin'?'Subscription administrator':roleNames[u.role]||'User';dashboardTitle.textContent=u.active&&u.paid&&u.dashboard?.name?u.dashboard.name:'';lockAll();let allowed=0,total=0;
 grid.querySelectorAll('.pc').forEach(card=>{const pair=access(u,card);card.dataset.previewStatus=pair[0];if(card.dataset.previewKind==='platform'){total++;if(pair[0]==='allowed'||pair[0]==='account')allowed++}const e=document.createElement('span');e.className='preview-badge';e.textContent=pair[1];card.querySelector('.pc-meta')?.prepend(e)});
 status('Read-only preview');reset.disabled=false;
 if(!u.active)setScope('Inactive user');
 else if(!u.paid)setScope('Inactive subscription');
 else if(!u.msp)setScope('No dashboard access');
 else if(!u.dashboard)setScope('Dashboard scope unknown');
 else if(u.dashboard.denied)setScope('No dashboard access');
 else if(u.dashboard.all)setScope('All projects');
 else {const assigned=asArray(u.dashboard.projects);setScope('Assigned projects',assigned.join(', '))}
 bar.dataset.active='true';bar.dataset.allowed=String(allowed);bar.dataset.total=String(total);counts.textContent=allowed+' / '+total;
}
function deselect(){restore();delete bar.dataset.active;delete bar.dataset.allowed;delete bar.dataset.total;person.value='';status('Administrator view')}
async function loadGroup(keep=''){
 const seq=++ticket;deselect();rows=[];fill(person,'—',[]);
 if(!group.value||!canShow())return;
 status('Loading access…');
 try{const users=await adapter.users(group.value);if(seq!==ticket||!canShow())return;rows=users;fill(person,'—',rows,keep);if(keep&&rows.find(r=>r.key===keep))render(rows.find(r=>r.key===keep));else status(rows.length?'Select a user':'No users')}
 catch(e){if(seq===ticket)status('Access data unavailable')}
}
async function load(){
 const seq=++ticket,oldgroup=group.value,oldperson=person.value;deselect();rows=[];fill(group,'—',[]);fill(person,'—',[]);
 if(!canShow())return;
 status('Loading access…');
 try{groups=await adapter.groups();if(seq!==ticket||!canShow())return;fill(group,'—',groups,oldgroup);if(!group.value&&groups.length)group.value=groups[0].key;if(group.value)await loadGroup(oldperson);else status('No subscriptions')}
 catch(e){if(seq===ticket)status('Access data unavailable')}
}
function close(){ticket++;restore();rows=[];groups=[];fill(group,'—',[]);fill(person,'—',[]);bar.hidden=true;document.body.style.removeProperty('--home-access-height')}
async function init(){
 if(staticPage){const c=currentStatic();if(!c)return;authToken=c.token;actorId=c.me.id;adapter=staticAdapter();source.textContent='Browser snapshot — sync in Control Panel';bar.dataset.source='snapshot'}
 else {authToken=safeGet('hub.token');if(!authToken)return;try{const me=await api('/me');if(!me.user||me.user.role!=='admin'||me.tenant)return;actorId=me.user.id;adapter=serverAdapter();source.textContent='Server access data';bar.dataset.source='server'}catch(e){return}}
 if(!canShow())return;
 bar.hidden=false;const size=()=>document.body.style.setProperty('--home-access-height',bar.offsetHeight+'px');size();if(window.ResizeObserver)new ResizeObserver(size).observe(bar);
 group.addEventListener('change',()=>loadGroup());person.addEventListener('change',()=>render(rows.find(u=>u.key===person.value)));reset.addEventListener('click',deselect);refresh.addEventListener('click',load);
 for(const event of ['click','auxclick','keydown'])grid.addEventListener(event,e=>{if(selected){e.preventDefault();e.stopImmediatePropagation()}},true);
 window.addEventListener('storage',e=>{if(['hub.token','vxSess','tsuba.demo.v1'].includes(e.key)){if(!canShow())close();else if(e.key==='tsuba.demo.v1')load()}});
 window.addEventListener('focus',()=>{if(!canShow())close();else if(staticPage)load()});await load()
}
init();
})();
