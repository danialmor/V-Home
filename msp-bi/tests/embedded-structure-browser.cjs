/* Isolated integration fixture: production mapper, source adapter and actual renderer.
 * This is not a logged-in dashboard or a physical iPad test. No tenant data. */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {chromium,webkit}=require('playwright');
const html=fs.readFileSync('msp-bi/index.html','utf8');
const adapter=html.slice(html.indexOf('window.VX3D_SRC='),html.indexOf('// Project Data determines membership'));
assert.ok(adapter.startsWith('window.VX3D_SRC='));
const fixture=`<!doctype html><html data-theme="light"><head><meta charset="utf-8"><style>
html,body{margin:0;height:100%;font:13px system-ui;--ink:#174063;--muted:#54748b;--glass2:#e8eef4;--line:#698da2;--bg1:#fff;--r-l:18px}
html[data-theme=dark]{--ink:#f2e7d0;--muted:#bba88f;--glass2:#26303b;--bg1:#111b23}
#intelBody{height:100vh}
</style></head><body><main id="intelBody"></main><script>
var GS='9011', GH_ON=false,_dPraw=()=>[],ARCH={codes:{},deleted:{}},projectAllowed=code=>code!=='9013';
var PINFO={rows:{9011:{name:'Synthetic A',floors:3,ug:1},9012:{name:'Synthetic B',floors:2,ug:0},9013:{name:'Excluded',floors:5,ug:3}}};
var FILES=[{code:'9011',snap:2,tasks:[
{n:'ستون طبقه ۳',p:100},{n:'تیر طبقهٔ سوم',p:100},{n:'دال طبقهٔ سوم',p:40},
{n:'ستون زیر زمین اول',p:100},{n:'ستون طبقه‌ی ۳',p:100}]},
{code:'9012',snap:1,tasks:[{n:'ستون طبقهٔ دوم',p:100}]},
{code:'9013',snap:1,tasks:[{n:'Excluded',p:100}]}];
var gsSet=code=>{GS=code;VX3D.ui(document.getElementById('intelBody'))};
${adapter}
</script><script src="/VERTEX/msp-bi/build3d.js"></script><script>VX3D.ui(document.getElementById('intelBody'));</script></body></html>`;
(async()=>{
fs.mkdirSync('qa-artifacts',{recursive:true});
for(const [name,engine] of [['chromium',chromium],['webkit',webkit]].filter(([name])=>!process.env.QA_ENGINE||process.env.QA_ENGINE===name)){
 const browser=await engine.launch(name==='chromium'?{args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']}:{}); 
 try{
  const page=await browser.newPage({viewport:{width:1180,height:820},deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.route('http://127.0.0.1:8765/fixture',r=>r.fulfill({contentType:'text/html',body:fixture}));
  await page.route('https://danialmor.github.io/**',r=>{const file=require('node:path').join(process.cwd(),'..',new URL(r.request().url()).pathname);return fs.existsSync(file)&&fs.statSync(file).isFile()?r.fulfill({path:file}):r.abort()});
  await page.goto('http://127.0.0.1:8765/fixture');
  const select=page.getByRole('combobox',{name:'3D project'});
  assert.equal(await select.locator('option').count(),3);
  const frame=page.frameLocator('iframe');
  async function check(code,level,rows,expected,notExpected){
    await frame.locator('#sceneTitle').filter({hasText:code}).waitFor({timeout:60000});
    await frame.locator('#timeline [aria-current=step]').filter({hasText:level}).waitFor();
    await frame.locator('#timeline [aria-current=step]').click();
    const group=frame.locator('#tasks details[data-group="Structure / '+level+'"]');
    for(const row of rows) await group.locator('div.task').filter({hasText:row[0]}).filter({hasText:row[1]}).waitFor();
    const state=await frame.locator('body').evaluate(()=>({project:window.VERTEXConstruction.getState().projects[0],visible:window.VERTEXConstruction.getVisibleLayers(),header:getComputedStyle(document.querySelector('body>header')).display,ink:getComputedStyle(document.body).getPropertyValue('--host-ink').trim(),renderer:document.querySelector('#rendererStatus').textContent}));
    assert.equal(state.project.code,code);assert.equal(state.header,'none');
    for(const id of expected){assert.ok(state.project.done.includes(id),id+' missing from completion');assert.ok(state.visible.includes(id),id+' missing from actual geometry');}
    for(const id of notExpected){assert.ok(!state.project.done.includes(id),id+' incorrectly completed');assert.ok(!state.visible.includes(id),id+' unexpectedly visible');}
    if(name==='chromium') await frame.locator('#rendererStatus').filter({hasText:/Studio active|Standard WebGL/}).waitFor({timeout:60000});
    console.log(name,code,JSON.stringify({done:state.project.done,renderer:await frame.locator('#rendererStatus').textContent(),ink:state.ink}));
    await page.screenshot({path:'qa-artifacts/'+name+'-'+code+'-'+(await page.locator('html').getAttribute('data-theme'))+'.png'});
  }
  const beam='m4:structure:L3:beams',slab='m4:structure:L3:floor-slab',column='m4:structure:L3:columns';
  await check('9011','L3',[['تیر طبقهٔ سوم','100%'],['دال طبقهٔ سوم','40%']],[beam,column,'m4:structure:B1:columns'],[slab]);
  await page.evaluate(()=>document.documentElement.dataset.theme='dark');
  await frame.locator('body').evaluate(el=>new Promise((resolve,reject)=>{let n=0;const i=setInterval(()=>{if(getComputedStyle(el).getPropertyValue('--host-ink').trim()==='#f2e7d0'){clearInterval(i);resolve()}else if(++n>50){clearInterval(i);reject(Error('Host dark theme did not propagate'))}},100)}));
  await select.selectOption('9012');
  await check('9012','L2',[['ستون طبقهٔ دوم','100%']],['m4:structure:L2:columns'],[beam,slab,column]);
  assert.equal(await frame.locator('#tasks').getByText('تیر طبقهٔ سوم',{exact:false}).count(),0);
  await select.selectOption('9011');
  await check('9011','L3',[['تیر طبقهٔ سوم','100%'],['دال طبقهٔ سوم','40%']],[beam,column],[slab]);
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
}
})().catch(err=>{console.error(err);process.exit(1)});
