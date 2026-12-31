const assert = require('node:assert/strict');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
const { chromium, webkit } = require('playwright');

const entry = pathToFileURL(path.resolve('brand-studio/index.html')).href;
const journeys = [
  ['v-car-history.html', '#gauge-studio-2026-12-26', 'Gauge Studio'],
  ['v-social-history.html', '#v-social-2026-12-27', 'V-Social']
];
const viewports = [{width:1366,height:922},{width:1180,height:760},{width:1024,height:700},{width:390,height:844}];
(async()=>{
  assert.equal(JSON.parse(fs.readFileSync('brand-studio/identity-plan.json','utf8')).projects.length,17);
  for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
    const browser=await engine.launch();
    try{
      for(const size of viewports){
        const p=await browser.newPage({viewport:size});
        await p.route('http**',r=>r.abort());
        await p.goto(entry);
        await p.locator('[data-view=history]').click();
        for(const [file,marker,label] of journeys){
          await p.locator('#history a[href="'+file+'"]').click();
          await p.waitForURL('**/'+file);
          assert.ok(await p.locator(marker).count(),label+' dated record is missing');
          for(const theme of ['light','dark']){
            await p.locator('[data-mode='+theme+']').click();
            assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
            const dims=await p.evaluate(()=>({w:document.documentElement.clientWidth,sw:document.documentElement.scrollWidth,h:document.documentElement.clientHeight,sh:document.documentElement.scrollHeight}));
            assert.ok(dims.sw<=dims.w+1,name+' '+label+' '+size.width+' horizontal overflow');
            if(size.width>=900) assert.ok(dims.sh<=dims.h+1,name+' '+label+' desktop page scroll');
          }
          if(file.startsWith('v-car')) assert.equal(await p.locator('img.board').count(),2,'Preserve original screenshots');
          else assert.equal(await p.locator('svg.board').count(),1,'Recorded palette swatches');
          await p.goto(entry);
          await p.locator('[data-view=history]').click();
        }
        await p.goto('about:blank');
        await p.goto(entry+'#construction-embed');
        const record=p.locator('#construction-embed');
        assert.equal(await p.locator('[data-view=history]').getAttribute('aria-selected'),'true');
        assert.equal(await record.getAttribute('open'),'');
        assert.equal(await record.locator('img').count(),2);
        for(const img of await record.locator('img').all()){
          await img.scrollIntoViewIfNeeded();
          await img.evaluate(el=>el.decode());
          assert.equal(await img.evaluate(el=>el.naturalWidth),1180);
        }
        for(const theme of ['light','dark']){
          await p.locator('[data-mode='+theme+']').click();
          assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
          const dims=await p.evaluate(()=>({w:document.documentElement.clientWidth,sw:document.documentElement.scrollWidth,h:document.documentElement.clientHeight,sh:document.documentElement.scrollHeight}));
          assert.ok(dims.sw<=dims.w+1,name+' Construction archive horizontal overflow');
          if(size.width>=900) assert.ok(dims.sh<=dims.h+1,name+' Construction archive desktop page scroll');
        }
        await p.goto('about:blank');
        await p.goto(entry+'#home-appearance-2026-12-31');
        const homeRecord=p.locator('#home-appearance-2026-12-31');
        assert.equal(await p.locator('[data-view=history]').getAttribute('aria-selected'),'true');
        assert.equal(await homeRecord.getAttribute('open'),'');
        assert.equal(await homeRecord.locator('img').count(),7);
        for(const img of await homeRecord.locator('img').all()){
          await img.scrollIntoViewIfNeeded();
          await img.evaluate(el=>el.decode());
          assert.ok([1254,1280,390].includes(await img.evaluate(el=>el.naturalWidth)),'Expected original reference or QA viewport');
        }
        assert.ok((await homeRecord.innerText()).includes('#F0A91B'),'Chosen swatch record');
        assert.ok((await homeRecord.innerText()).includes('6.68.27'),'Published version evidence');
        for(const theme of ['light','dark']){
          await p.locator('[data-mode='+theme+']').click();
          assert.equal(await p.locator('html').getAttribute('data-theme'),theme);
          const dims=await p.evaluate(()=>({w:document.documentElement.clientWidth,sw:document.documentElement.scrollWidth,h:document.documentElement.clientHeight,sh:document.documentElement.scrollHeight}));
          assert.ok(dims.sw<=dims.w+1,name+' Home archive horizontal overflow');
          if(size.width>=900) assert.ok(dims.sh<=dims.h+1,name+' Home archive desktop page scroll');
        }
        await p.close();
      }
    }finally{await browser.close()}
    console.log(name+' design history: 4 viewports and both themes passed');
  }
})().catch(e=>{console.error(e);process.exit(1)});
