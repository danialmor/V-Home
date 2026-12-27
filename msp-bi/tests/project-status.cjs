const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
function part(a,b){
 const start=html.indexOf(a),end=html.indexOf(b,start+1);
 assert(start>=0&&end>start,a);return html.slice(start,end)
}
const db={'msp-index.json':{t:12,files:[1001,'1009']},'msp-p-1001.json':{snap:1,t:[1]}};
let fail=false,tenant='test',writes=0;
const ctx={CLOUDF:true,cur:'files',FT_:{tab:'st'},GHS:{rt:12,busy:0,q:Promise.resolve()},
 VX_CLOUD:{tenant:()=>tenant,getDoc:async k=>db[k]??null,putDocNow:async(k,v,t)=>{
   assert.equal(t,db[k].t);if(fail)throw Error('offline');db[k]=v;writes++
 }},
 stPayload:()=>({'p-1001.json':{snap:1,t:[1]},'p-1002.json':{snap:2,t:[2]},'pinfo.json':{rows:{a:{}}}}),
 dcBadges(){},INB:{names:{'1002.xlsx':1}},console
};
ctx.window=ctx;
vm.runInNewContext(part('async function writeScheduleIndex','function storePush(')+part('var SV={t:0','function svB('),ctx);
(async()=>{
 db['msp-p-1002.json']={snap:2,t:[2]};
 let r=await ctx.srvVerify(true);
 assert.equal(r['p-1001.json'],'ok');assert.equal(r['p-1002.json'],'unlisted');
 assert.equal(r['pinfo.json'],'local');
 await ctx.writeScheduleIndex('upload',['1001','1002']);
 assert.deepEqual(Array.from(db['msp-index.json'].files),['1001','1009','1002']);
 assert.equal((await ctx.srvVerify(true))['p-1002.json'],'ok');
 db['msp-p-1002.json'].snap=3;
 assert.equal((await ctx.srvVerify(true))['p-1002.json'],'diff');
 delete db['msp-p-1002.json'];
 assert.equal((await ctx.srvVerify(true))['p-1002.json'],'local');
 fail=true;await assert.rejects(ctx.writeScheduleIndex('upload',['2000']),/offline/);
 assert.equal(writes,1);
 let resolve;const read=ctx.VX_CLOUD.getDoc;
 ctx.VX_CLOUD.getDoc=()=>new Promise(r=>resolve=r);
 let late=ctx.srvVerify(true);ctx.invalidateVerification();ctx.VX_CLOUD.getDoc=read;
 resolve(db['msp-index.json']);assert.equal(await late,null);assert.equal(ctx.SV.res,null);
 const pending=ctx.writeScheduleIndex('upload',['2000']);tenant='other';
 await assert.rejects(pending,/Workspace changed/);
 assert.equal(writes,1);
 const body={dataset:{},classList:{add(){}}},tabs={},seen=[];
 const ui={FT_:{},$:q=>q==='#fiBody'?body:q==='#fiTabs'?tabs:{},window:{VX_CLOUD:{on:true}},VX_CLOUD:{on:true},fiBtns(){},fitBoxes(){},dcBadges(){},srvVerify(){},bindChooser(){},vxDocsLoad(){}};
 const routes={dc:'uploadChooser',st:'renderDC',extra:'pluginDetails',docs:'vxDocsUI',rpt:'renderFilesRpt',mpp:'mppCard',delays:'renderDelays',history:'renderHistory',guide:'renderGuide'};
 for(const fn of Object.values(routes))ui[fn]=()=>seen.push(fn);
 vm.runInNewContext(part('function renderFiles(){',"document.addEventListener('click'"),ui);
 for(const view of [...Object.keys(routes),'dc','st']){
  ui.FT_.tab=view;ui.renderFiles();
  assert.equal(body.dataset.fv,view);assert.deepEqual(seen.splice(0),[routes[view]]);
  assert.equal(tabs.innerHTML.match(/aria-pressed="true"/g).length,1)
 }
 console.log('PASS: subtab isolation, schedule index, verification, stale responses, workspace changes')
})();
