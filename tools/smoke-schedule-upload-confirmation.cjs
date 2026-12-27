const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const { chromium }=require('playwright');
const html=fs.readFileSync(path.join(__dirname,'../msp-bi/index.html'),'utf8');
(async()=>{
 const browser=await chromium.launch();
 try {
  const page=await browser.newPage({serviceWorkers:'block'});
  await page.route('**/*',r=>r.abort());
  await page.setContent('<main id="fiBody"><div class="dcl"><div class="fdz"></div></div></main>');
  const source=html.slice(html.indexOf('function upStart('),html.indexOf('/* 3.79: on our own server'));
  await page.addScriptTag({content:"var UPQ=null;var $=s=>document.querySelector(s),fa=String,fszU=n=>n+' B',esc=String,upInfo=()=> 'Synthetic schedule';\n"+source});
  await page.evaluate(()=>{upStart([{name:'2001_2026-01-01.xlsx',size:1024}]);upSet(0,'raw',1)});
  assert.match(await page.locator('#upq').innerText(),/File received · checking schedule/);
  assert.match(await page.locator('#upq small').first().innerText(),/0 from 1 File · 1024 B from 1024 B · 100%/);
  await page.evaluate(()=>{upSet(0,'err',1,'File received; schedule not confirmed. HTTP 409');upDone()});
  assert.match(await page.locator('#upq').innerText(),/Not confirmed/);
  assert.match(await page.locator('#upq').innerText(),/HTTP 409/);
  assert.match(await page.locator('#upq small').first().innerText(),/0 from 1 File · 1024 B from 1024 B · 100%/);
  await page.evaluate(()=>{upStart([{name:'2001_2026-01-01.xlsx',size:1024}]);upSet(0,'ok',1);upDone()});
  assert.match(await page.locator('#upq').innerText(),/Confirmed/);
  assert.match(await page.locator('#upq small').first().innerText(),/1 from 1 File/);
  console.log('PASS: real upload status renderer in Chromium, isolated synthetic file transfer');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
