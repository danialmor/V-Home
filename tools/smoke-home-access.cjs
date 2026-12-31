const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const base='https://danialmor.github.io/V-Home/';
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml'};
const fixture={users:[
 {id:1,code:'QA Admin',name:'QA Ecosystem Admin',role:'admin',tenant_id:null,active:true,grants:{'msp-bi':'admin'},pin:'NEVER_RENDER_SYNTHETIC_1'},
 {id:2,code:'qa-head',name:'QA Head Office',role:'member',tenant_id:null,active:true,grants:{aide:'viewer','msp-bi':'member'},profile:{email:'never-render-example@example.invalid'}},
 {id:3,code:'qa-owner',name:'QA Subscription Owner',role:'owner',tenant_id:10,active:true,mods:[]},
 {id:4,code:'qa-pm',name:'QA Assigned PM',role:'member',tenant_id:10,active:true,mods:['project-control','mail','ai'],msp_title:'pm',msp_projects:['1005']},
 {id:5,code:'qa-no-role',name:'QA Missing Title',role:'member',tenant_id:10,active:true,mods:['project-control'],msp_title:'',msp_projects:['1005']},
 {id:6,code:'qa-disabled',name:'QA Disabled',role:'member',tenant_id:10,active:false,mods:['mail']},
 {id:7,code:'qa-expired',name:'QA Expired Owner',role:'owner',tenant_id:11,active:true}
],tenants:[{id:10,code:'T010',name:'QA Active Subscription',status:'active',msp:true},{id:11,code:'T011',name:'QA Expired Subscription',status:'active'}],subs:[{id:1,tenant_id:10,created:1,ends:0,modules:['project-control','mail','file-manager']},{id:2,tenant_id:11,created:1,ends:1,modules:['project-control','mail']}]};
async function setup(browser,theme,language,actor,token,viewport={width:1280,height:680}){
 const p=await browser.newPage({viewport,reducedMotion:'reduce'}),requests=[];
 await p.route('**/*',async r=>{const u=new URL(r.request().url());requests.push([r.request().method(),u.pathname]);if(!u.href.startsWith(base))return r.abort();let f=decodeURIComponent(u.pathname.slice('/V-Home/'.length));if(!f||f.endsWith('/'))f+='index.html';const absolute=path.resolve(f),root=path.resolve('.')+path.sep;if(!absolute.startsWith(root)||!fs.existsSync(absolute)||!fs.statSync(absolute).isFile())return r.fulfill({status:404,body:''});return r.fulfill({status:200,contentType:mime[path.extname(absolute)]||'application/octet-stream',path:absolute})});
 await p.addInitScript(({theme,language,actor,token,fixture})=>{localStorage.setItem('vx.theme',theme);localStorage.setItem('vx.lang',language);if(actor)localStorage.setItem('vxSess',JSON.stringify({u:actor,role:'admin',sites:[],t:Date.now()}));if(token)localStorage.setItem('hub.token',token);localStorage.setItem('tsuba.demo.v1',JSON.stringify(fixture));},{theme,language,actor,token,fixture});
 await p.goto(base+'home/?preview=cinematic&lang='+language,{waitUntil:'domcontentloaded'});
 await p.waitForFunction(()=>document.querySelectorAll('#platformGrid .project-tile').length===17);
 await p.waitForFunction(()=>Number(getComputedStyle(document.body).opacity)>=.99);
 return {p,requests};
}
const card=(p,slug)=>p.locator('.pc[data-preview-slug="'+slug+'"]');
const expected=async(p,slug,state)=>assert.equal(await card(p,slug).getAttribute('data-preview-status'),state,slug);
const readStore=p=>p.evaluate(()=>[localStorage.getItem('vxSess'),localStorage.getItem('hub.token'),localStorage.getItem('tsuba.demo.v1')]);
async function choose(p,group,user){await p.locator('#homeAccessGroup').selectOption(group);await p.waitForFunction(key=>[...document.getElementById('homeAccessPerson').options].some(o=>o.value===key),user);await p.locator('#homeAccessPerson').selectOption(user);await p.waitForFunction(()=>document.body.hasAttribute('data-home-access-preview'))}
async function assertBar(p,mobile=false){
 const rect=await p.locator('#homeAccessBar').evaluate(e=>{
  const b=e.getBoundingClientRect(),s=getComputedStyle(e);
  const fit=[...e.querySelectorAll('select,button,.access-ops a,.access-label,.access-role,.access-result,.access-source')].every(n=>{const r=n.getBoundingClientRect();return r.left>=b.left-1&&r.right<=b.right+1&&r.top>=b.top-1&&r.bottom<=b.bottom+1});
  return {width:b.width,inner:innerWidth,left:b.left,right:b.right,background:s.backgroundColor,fit,scroll:document.documentElement.scrollWidth};
 });
 assert.equal(rect.background,'rgb(240, 169, 27)','Reference swatch 4 is identical in both themes');
 assert.equal(rect.fit,true,'All controls fit within the access bar');
 assert.ok(Math.abs(rect.left-(rect.inner-rect.right))<=2,'Centered in LTR and RTL');
 if(mobile)assert.ok(rect.width>=rect.inner*.8&&rect.width<rect.inner,'Phone uses available width with safe margins');
 else assert.ok(Math.abs(rect.width/rect.inner-1/3)<.008,'Desktop access strip occupies one third of width');
 assert.ok(rect.scroll<=rect.inner+1,'No horizontal document overflow');
}
(async()=>{
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const b=await engine.launch();
  try{
   for(const [theme,language] of [['light','en'],['dark','fa']]){
    const {p,requests}=await setup(b,theme,language,'QA Admin','demo-1');
    await p.locator('#homeAccessBar').waitFor({state:'visible'});
    const orig=await readStore(p),originalHref=await card(p,'project-control').getAttribute('href');
    assert.equal(await p.locator('#homeAccessGroup option').count(),4);
    await choose(p,'10','4');
    await expected(p,'project-control','allowed');await expected(p,'mail','allowed');await expected(p,'ai','denied');await expected(p,'file-manager','denied');await expected(p,'users-panel','account');
    assert.equal(await p.locator('.pc[data-preview-kind="public"][data-preview-status="public"]').count(),9);
    assert.equal(await p.locator('#homeAccessCodes').textContent(),'1005');
    assert.equal(await p.locator('#platformGrid a[href]').count(),0,'Preview links must not navigate as real admin');
    assert.equal(await p.locator('#homeAccessDashboardTitle').textContent(),'Project manager');
    assert.equal(await p.locator('#homeAccessCounts').textContent(),'3 / 8');
    await assertBar(p);
    assert.equal(await p.locator('#homeAccessBar').evaluate(e=>e.getBoundingClientRect().top>=0),true);
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
    if(language==='fa')assert.equal(await p.locator('html').getAttribute('dir'),'rtl');
    fs.mkdirSync('test-artifacts',{recursive:true});await p.screenshot({path:'test-artifacts/access-'+name+'-'+theme+'-'+language+'.png'});
    await p.locator('#homeAccessPerson').selectOption('5');await expected(p,'project-control','denied');
    await p.locator('#homeAccessPerson').selectOption('3');await expected(p,'project-control','allowed');await expected(p,'file-manager','allowed');await expected(p,'ai','denied');
    await p.locator('#homeAccessPerson').selectOption('6');await expected(p,'mail','denied');
    await choose(p,'11','7');await expected(p,'project-control','denied');await expected(p,'users-panel','account');
    await choose(p,'staff','2');await expected(p,'executive-desk','allowed');await expected(p,'project-control','denied');
    await p.locator('#homeAccessReset').click();assert.equal(await card(p,'project-control').getAttribute('href'),originalHref);assert.equal(await p.locator('.preview-badge').count(),0);
    assert.deepEqual(await readStore(p),orig,'No session or cached data mutation');
    assert.equal(requests.filter(([m,u])=>u.includes('/api/v1/admin')||u.includes('/doc/vertex')).length,0,'No raw user database requests');
    assert.equal((await p.locator('body').innerText()).includes('NEVER_RENDER_SYNTHETIC_1'),false);
    assert.equal((await p.locator('body').innerText()).includes('never-render-example@example.invalid'),false);
    await p.close();console.log(name,theme,language,'PASS read-only users, role, access, reset, no credential disclosure');
   }
   for(const viewport of [{width:1024,height:700},{width:390,height:844}]){
    const mobile=viewport.width<900,{p}=await setup(b,'light','fa','QA Admin','demo-1',viewport);
    await p.locator('#homeAccessBar').waitFor({state:'visible'});await choose(p,'10','4');await assertBar(p,mobile);
    await expected(p,'project-control','allowed');await expected(p,'ai','denied');
    await p.screenshot({path:'test-artifacts/access-'+name+'-'+viewport.width+'-fa.png'});
    await p.locator('#homeAccessReset').click();assert.equal(await p.locator('.preview-badge').count(),0);
    await p.close();console.log(name,viewport.width,'PASS compact swatch 4 layout');
   }
   for(const [actor,token] of [[null,null],['QA Admin','demo-2'],['QA Admin',null]]){
    const {p}=await setup(b,'light','en',actor,token);
    assert.equal(await p.locator('#homeAccessBar').isVisible(),false);assert.equal(await p.locator('#homeAccessPerson option').count(),1);await p.close();
   }
   console.log(name,'PASS anonymous and invalid local admin token cannot view users');
  }finally{await b.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
