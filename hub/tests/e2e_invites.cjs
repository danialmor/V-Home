const {chromium,webkit}=require('playwright');
const {spawn,spawnSync}=require('child_process');
const fs=require('fs');const os=require('os');const path=require('path');const net=require('net');const assert=require('assert/strict');
const root=path.resolve(__dirname,'../..');
async function run(engine) {
 const data=fs.mkdtempSync(path.join(os.tmpdir(),'invite-browser-'));
 const port=await new Promise(resolve=>{const s=net.createServer();s.listen(0,'127.0.0.1',()=>{let p=s.address().port;s.close(()=>resolve(p))})});
 const base='http://127.0.0.1:'+port;
 const env={...process.env,HUB_DATA_DIR:data,HUB_TEST_MODE:'0',HUB_ENABLE_INVITES:'1',HUB_PORT:String(port),HUB_STATIC_DIR:root};delete env.HUB_CONFIG;
 assert.equal(spawnSync('python3',[path.join(root,'hub/server.py'),'init'],{env}).status,0);
 const server=spawn('python3',[path.join(root,'hub/server.py')],{env,stdio:'ignore'});let browser;
 async function call(p,m,b,token){const res=await fetch(base+'/api/v1'+p,{method:m,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:b?JSON.stringify(b):undefined});assert.ok(res.ok,'HTTP '+res.status+' '+p);return res.json()}
 try {
   for(let i=0;i<60;i++){try{await call('/health','GET');break}catch(e){await new Promise(r=>setTimeout(r,50))}}
   const initial=await call('/auth/login','POST',{code:'Admin',pin:'Admin123'});
   const adm=await call('/auth/change-pin','POST',{old:'Admin123',new:'SyntheticAdminStrong2026!'},initial.token);
   await call('/admin/tenants','POST',{name:'Synthetic company',modules:['ai'],seats:3,max_levels:3,owner:{name:'Synthetic owner',username:'ownerSynthetic',password:'OwnerPassword2026!'}},adm.token);
   browser=await engine.launch({headless:true});
   const context=await browser.newContext({viewport:{width:1180,height:760},hasTouch:true,locale:'en'});
   await context.route('**/*',route=>route.request().url().startsWith(base) ? route.continue() : route.abort());
   const page=await context.newPage();let errors=[];page.on('pageerror',e=>errors.push(String(e).slice(0,160)));
   await page.goto(base+'/admin/');
   await page.locator('#inviteOpen').waitFor({state:'visible',timeout:15000});
   await page.locator('#lf input[name=code]').fill('ownerSynthetic');
   await page.locator('#lf input[name=pin]').fill('OwnerPassword2026!');
   await page.locator('#lf button[type=submit]').click();
   await page.waitForSelector('#app:not([hidden])');
   await page.evaluate(()=>window.TSP.go('users'));
   await page.locator('#inviteOwner').waitFor({state:'visible'});
   await page.locator('#inviteOwner').click();
   await page.locator('#inviteManage input[name=module]').check();
   await page.locator('#inviteManage button[type=submit]').click();
   const secret=await page.locator('#inviteSecret').inputValue();
   assert.equal(secret.length,43);
   await page.locator('#dlg').getByRole('button',{name:'Done'}).click();
   assert.equal(await page.locator('#inviteSecret').count(),0);
   await context.close();
   const viewer=await browser.newContext({viewport:{width:1180,height:760},hasTouch:true,locale:'en'});
   await viewer.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
   const user=await viewer.newPage();user.on('pageerror',e=>errors.push(String(e).slice(0,160)));
   await user.goto(base+'/admin/');
   await user.locator('#inviteOpen').click();
   if(process.env.CI)await user.screenshot({path:'invite-'+engine.name()+'-join.png'});
   await user.locator('input[name=invite]').fill(secret);
   await user.locator('#inviteRedeem input[name=name]').fill('Synthetic invitee');
   await user.locator('#inviteRedeem input[name=username]').fill('syntheticInvitee');
   await user.locator('#inviteRedeem input[name=password]').fill('SyntheticPassword2026!');
   await user.locator('#inviteRedeem input[name=confirm]').fill('SyntheticPassword2026!');
   await user.locator('#inviteRedeem button[type=submit]').click();
   await user.waitForSelector('#app:not([hidden])');
   const session=await user.evaluate(()=>({tenant:TSP.S.tenant.name,role:TSP.S.user.role,modules:TSP.S.modules}));
   assert.deepEqual(session,{tenant:'Synthetic company',role:'viewer',modules:['ai']});
   if(process.env.CI)await user.screenshot({path:'invite-'+engine.name()+'-joined.png'});
   assert.equal(await user.evaluate(code=>Object.values(localStorage).some(x=>String(x).includes(code)),secret),false);
   assert.equal(await user.locator('#inviteRedeem input[name=invite]').inputValue(),'');
   await user.evaluate(()=>TSP.logout());
   await user.locator('#lf input[name=code]').fill('syntheticInvitee');
   await user.locator('#lf input[name=pin]').fill('SyntheticPassword2026!');
   await user.locator('#lf button[type=submit]').click();
   await user.waitForSelector('#app:not([hidden])');
   await user.evaluate(()=>TSP.go('profile'));
   await user.waitForSelector('#pwf');
   await user.locator('#pwf input[name=old]').fill('SyntheticPassword2026!');
   await user.locator('#pwf input[name=new]').fill('ChangedPassword2026!');
   await user.locator('#pwf button').click();
   await user.waitForFunction(()=>document.querySelector('#pwf input[name=new]').value==='');
   const signed=await call('/auth/login','POST',{code:'syntheticInvitee',pin:'ChangedPassword2026!'});
   assert.equal(signed.user.role,'viewer');
   // Feature is never mounted on the existing simulated route.
   await user.goto(base+'/admin/?demo=1');
   await user.waitForTimeout(100);
   assert.equal(await user.locator('#inviteOpen').count(),0);
   console.log(engine.name()+': actual entry point invite issue, redeem, password login, password change, demo guard passed.');
   if(errors.length)console.log(engine.name()+': page errors (unrelated unless noted): '+JSON.stringify([...new Set(errors)].slice(0,12)));
 } finally {if(browser)await browser.close();server.kill();fs.rmSync(data,{recursive:true,force:true})}
}
(async()=>{for(const e of [chromium,webkit])await run(e)})().catch(e=>{console.error(e);process.exit(1)});
