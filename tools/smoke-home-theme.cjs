const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const base='https://danialmor.github.io/V-Home/';
const settings=[{width:1366,height:922},{width:1180,height:760},{width:1024,height:700},{width:390,height:844}];
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
(async()=>{
 for(const [label,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch();
  try{
   for(const viewport of settings){
    const p=await browser.newPage({viewport,reducedMotion:'reduce'});
    await p.route('**/*',async r=>{
     const u=new URL(r.request().url());
     if(!u.href.startsWith(base))return r.abort();
     let f=decodeURIComponent(u.pathname.slice('/V-Home/'.length));if(!f||f.endsWith('/'))f+='index.html';
     const absolute=path.resolve(f),root=path.resolve('.')+path.sep;
     if(!absolute.startsWith(root)||!fs.existsSync(absolute)||!fs.statSync(absolute).isFile())return r.fulfill({status:404,body:''});
     return r.fulfill({status:200,contentType:types[path.extname(absolute)]||'application/octet-stream',path:absolute});
    });
    await p.addInitScript(()=>{try{if(!localStorage.getItem('vx.theme'))localStorage.setItem('vx.theme','light')}catch(e){}});
    await p.goto(base+'home/?preview=cinematic',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>document.querySelectorAll('#platformGrid .project-tile').length===17);
    await p.waitForFunction(()=>document.documentElement.getAttribute('data-theme')==='light');
    await p.waitForFunction(()=>Number(getComputedStyle(document.body).opacity)>=0.99&&!document.documentElement.classList.contains('vxt-wait'));
    const snapshot=()=>p.evaluate(()=>({theme:document.documentElement.dataset.theme, ink:getComputedStyle(document.body).color, bg:getComputedStyle(document.body).backgroundImage, logo:document.querySelector('.brand img').src, cards:[...document.querySelectorAll('.project-tile .pc')].map(el=>({id:el.querySelector('i')?.textContent,color:el.style.getPropertyValue('--c'),href:el.getAttribute('href')})),pageWidth:document.documentElement.scrollWidth,innerWidth:innerWidth,pageHeight:document.documentElement.scrollHeight,innerHeight:innerHeight,site:document.querySelector('.vertex-site-link').href}));
    const light=await snapshot();assert.equal(light.theme,'light');assert.equal(light.ink,'rgb(23, 52, 75)');assert.match(light.bg,/107, 195, 218/);assert.match(light.logo,/vertex-master-c1-c-light\.png$/);assert.equal(light.site,base+'?home=1');assert.equal(light.cards.length,17);assert.ok(light.pageWidth<=light.innerWidth+1);if(viewport.width>=900)assert.ok(light.pageHeight<=light.innerHeight+1);
    await p.waitForFunction(()=>document.querySelector('.brand img').naturalWidth>0);
    if(viewport.width===1180){fs.mkdirSync('test-artifacts',{recursive:true});await p.screenshot({path:'test-artifacts/home-'+label+'-light.png'});}
    await p.locator('#homeThemeToggle').click();
    await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark'&&localStorage.getItem('vx.theme')==='dark');
    await p.mouse.move(0,0);await p.waitForFunction(()=>Number(getComputedStyle(document.body).opacity)>=0.99&&!document.documentElement.classList.contains('vxt-wait'));
    const dark=await snapshot();assert.equal(dark.ink,'rgb(244, 247, 255)');assert.match(dark.logo,/vertex-master-c1-c-dark\.png$/);assert.deepEqual(dark.cards,light.cards);assert.ok(dark.pageWidth<=dark.innerWidth+1);if(viewport.width>=900)assert.ok(dark.pageHeight<=dark.innerHeight+1);
    if(viewport.width===1180)await p.screenshot({path:'test-artifacts/home-'+label+'-dark.png'});
    await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark'&&document.querySelectorAll('#platformGrid .project-tile').length===17);assert.match((await snapshot()).logo,/vertex-master-c1-c-dark\.png$/);
    await p.locator('#homeThemeToggle').click();await p.waitForFunction(()=>document.documentElement.dataset.theme==='light'&&localStorage.getItem('vx.theme')==='light');
    console.log(label,viewport.width,viewport.height,'PASS: palette, master and 17 identities, navigation, theme persistence');
    await p.close();
   }
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
