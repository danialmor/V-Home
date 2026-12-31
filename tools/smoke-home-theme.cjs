const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {chromium,webkit}=require('playwright');
const base='https://danialmor.github.io/V-Home/';
const settings=[{width:1366,height:922},{width:1180,height:760},{width:1024,height:700},{width:390,height:844},{width:1280,height:680},{width:1920,height:1080}];
const plan=JSON.parse(fs.readFileSync('brand-studio/identity-plan.json','utf8')).projects;
const hexToRgb=h=>'rgb('+[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(', ')+')';
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg'};
(async()=>{
 for(const [label,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch();
  try{
   for(const language of ['en','fa'])for(const viewport of settings){
    const p=await browser.newPage({viewport,reducedMotion:'reduce'});
    await p.route('**/*',async r=>{
     const u=new URL(r.request().url());
     if(!u.href.startsWith(base))return r.abort();
     let f=decodeURIComponent(u.pathname.slice('/V-Home/'.length));if(!f||f.endsWith('/'))f+='index.html';
     const absolute=path.resolve(f),root=path.resolve('.')+path.sep;
     if(!absolute.startsWith(root)||!fs.existsSync(absolute)||!fs.statSync(absolute).isFile())return r.fulfill({status:404,body:''});
     return r.fulfill({status:200,contentType:types[path.extname(absolute)]||'application/octet-stream',path:absolute});
    });
    await p.addInitScript(({language})=>{try{
      if(!localStorage.getItem('vx.theme'))localStorage.setItem('vx.theme','light');
      localStorage.setItem('vx.lang',language);
      if(language==='fa'){
        localStorage.setItem('vxSess',JSON.stringify({u:'QA Admin',role:'admin',sites:[],t:Date.now()}));
        const fixture={'Project Control':'کنترل پروژه','CEO & Secretary Desk':'مدیرعامل و میز منشی','AI':'AI','User Control Panel':'کنترل پنل کاربران','File Manager':'مدیریت فایل‌ها','Trading':'تجارت','Messenger':'پیام‌رسان','Letters & Email':'نامه‌ها و ایمیل','VERTEX Construction':'ساخت‌وساز VERTEX','VERTEX Design Studio':'استودیوی طراحی VERTEX','Dash Project 006':'داشبورد پروژه 006','V-Galaxy':'V-Galaxy','NEXA Material System':'سامانه مصالح NEXA','Theme':'تم','VERTEX Intelligence':'هوشمندسازی VERTEX','NEXA Mini App':'NEXA Mini App','Dash':'داش','Scheduling and project management':'برنامه‌ریزی و مدیریت پروژه','Management and decisions':'مدیریت و تصمیم‌گیری','Accounts and permissions':'حساب‌ها و مجوزها'};
        const mem={};for(const [s,t] of Object.entries(fixture)){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;mem[(h>>>0).toString(36)+':'+s.length]=t}localStorage.setItem('vxTr:fa',JSON.stringify(mem));
      }
    }catch(e){}},{language});
    await p.goto(base+'home/?preview=cinematic&lang='+language,{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>document.querySelectorAll('#platformGrid .project-tile').length===17);
    await p.waitForFunction(()=>document.documentElement.getAttribute('data-theme')==='light');
    await p.waitForFunction(()=>Number(getComputedStyle(document.body).opacity)>=0.99&&!document.documentElement.classList.contains('vxt-wait'));
    if(language==='fa'){await p.waitForFunction(()=>document.documentElement.dir==='rtl'&&document.getElementById('universeTitle').textContent==='جهان VERTEX'&&[...document.querySelectorAll('.project-copy small')].every(e=>/[\u0600-\u06ff]/.test(e.textContent)));assert.equal(await p.locator('#universeTitle').textContent(),'جهان VERTEX');assert.equal(await p.locator('.signin bdi').textContent(),'QA Admin');}
    const audit=async tone=>{const results=await p.evaluate(tone=>[...document.querySelectorAll('.project-tile .pc')].map(card=>{
      const mark=card.querySelector('.mark'),meta=card.querySelector('.pc-meta'),title=card.querySelector('.project-copy');
      const svg=mark.querySelector('svg.numbered-'+tone),other=mark.querySelector('svg.numbered-'+(tone==='light'?'dark':'light'));
      const r=el=>el.getBoundingClientRect(), overlap=(a,b)=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1;
      const stops=[...svg.querySelectorAll('linearGradient:last-child stop')].map(s=>s.getAttribute('stop-color'));
      return {id:card.dataset.identityId,color:card.dataset.identityColor,number:card.querySelector('i').textContent,svgNumber:svg.querySelector('text').textContent,stops,visible:getComputedStyle(svg).display!=='none'&&getComputedStyle(other).display==='none',border:getComputedStyle(card).borderTopColor,markBorder:getComputedStyle(mark).borderTopColor,overlap:overlap(r(meta),r(mark))||overlap(r(meta),r(title)),numberSide:card.querySelector('i').getBoundingClientRect().left,nameSide:card.querySelector('.project-name').getBoundingClientRect().left};
    }),tone);
      assert.equal(results.length,17);
      for(const row of results){const expected=plan.find(p=>p.id===row.id);assert.ok(expected);assert.equal(row.color,expected.color);assert.equal(row.number,expected.id);assert.equal(row.svgNumber,expected.id);assert.deepEqual(row.stops,[expected.highlight,expected.color]);assert.equal(row.border,hexToRgb(expected.color));assert.equal(row.markBorder,hexToRgb(expected.color));assert.ok(row.visible);assert.ok(!row.overlap,'Overlap on '+row.id+' '+language+' '+viewport.width);if(language==='fa')assert.ok(row.numberSide>=row.nameSide,'RTL ID order '+row.id);}
    };
    const snapshot=()=>p.evaluate(()=>({theme:document.documentElement.dataset.theme, ink:getComputedStyle(document.body).color, bg:getComputedStyle(document.body).backgroundImage, logo:document.querySelector('.brand img').src, cards:[...document.querySelectorAll('.project-tile .pc')].map(el=>({id:el.querySelector('i')?.textContent,color:el.style.getPropertyValue('--c'),href:el.getAttribute('href')})),pageWidth:document.documentElement.scrollWidth,innerWidth:innerWidth,pageHeight:document.documentElement.scrollHeight,innerHeight:innerHeight,site:document.querySelector('.vertex-site-link').href}));
    const galaxy=p.locator('.pc[data-identity-id="12"]');assert.equal(await galaxy.locator('.project-name').textContent(),'V-Galaxy');assert.equal(await galaxy.getAttribute('href'),'https://danialmor.github.io/V-Galaxy/');assert.equal(await galaxy.locator('xpath=..').locator('.project-links a').first().getAttribute('href'),'https://github.com/danialmor/V-Galaxy');
    const light=await snapshot();assert.equal(light.theme,'light');assert.equal(light.ink,'rgb(23, 52, 75)');assert.match(light.bg,/107, 195, 218/);assert.match(light.logo,/vertex-master-c1-c-light\.png$/);assert.equal(light.site,base+'?home=1');assert.equal(light.cards.length,17);assert.ok(light.pageWidth<=light.innerWidth+1);if(viewport.width>=900){assert.ok(light.pageHeight<=light.innerHeight+1);const g=await p.locator('#platformGrid').evaluate(g=>[g.scrollHeight,g.clientHeight]);assert.ok(g[0]<=g[1]+3,'All 17 tiles must fit desktop light '+language+' '+viewport.width+' '+g.join('/'));}
    await p.waitForFunction(()=>document.querySelector('.brand img').naturalWidth>0);await audit('light');
    if(viewport.width===1180||viewport.width===1280){fs.mkdirSync('test-artifacts',{recursive:true});await p.screenshot({path:'test-artifacts/home-'+label+'-'+language+'-'+viewport.width+'-light.png'});}
    await p.locator('#homeThemeToggle').click();
    await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark'&&localStorage.getItem('vx.theme')==='dark');
    await p.mouse.move(0,0);await p.waitForFunction(()=>Number(getComputedStyle(document.body).opacity)>=0.99&&!document.documentElement.classList.contains('vxt-wait'));
    const dark=await snapshot();assert.equal(dark.ink,'rgb(244, 247, 255)');assert.match(dark.logo,/vertex-master-c1-c-dark\.png$/);assert.deepEqual(dark.cards,light.cards);assert.ok(dark.pageWidth<=dark.innerWidth+1);if(viewport.width>=900){assert.ok(dark.pageHeight<=dark.innerHeight+1);const g=await p.locator('#platformGrid').evaluate(g=>[g.scrollHeight,g.clientHeight]);assert.ok(g[0]<=g[1]+3,'All 17 tiles must fit desktop dark '+language+' '+viewport.width+' '+g.join('/'));}
    await audit('dark');if(viewport.width===1180||viewport.width===1280)await p.screenshot({path:'test-artifacts/home-'+label+'-'+language+'-'+viewport.width+'-dark.png'});
    await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>document.documentElement.dataset.theme==='dark'&&document.querySelectorAll('#platformGrid .project-tile').length===17);assert.match((await snapshot()).logo,/vertex-master-c1-c-dark\.png$/);
    await p.locator('#homeThemeToggle').click();await p.waitForFunction(()=>document.documentElement.dataset.theme==='light'&&localStorage.getItem('vx.theme')==='light');
    console.log(label,language,viewport.width,viewport.height,'PASS: palette, master and 17 identities, navigation, theme persistence');
    await p.close();
   }
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
