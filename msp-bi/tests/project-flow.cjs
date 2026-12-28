const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
function part(a,b){
 const start=html.indexOf(a),end=html.indexOf(b,start+1);
 assert(start>=0&&end>start,a);return html.slice(start,end)
}
const noop=()=>{},writes=[],uploads=[],errors=[];
const ctx={File,Event,console,dispatchEvent:noop,cur:'files',setTimeout:(fn,n)=>n===0&&fn(),
 ARCH:{codes:{1003:1},deleted:{1004:1}},PINFO:{rows:{1001:{name:'Registered'},1002:{},1003:{},1004:{},1005:{}}},
 projectAllowed:c=>c!=='1005',FILES:[{code:'2000',file:'legacy.xlsx'}],INB:{names:{}},HIST:{},
 VX_CLOUD:{tenant:()=>1,getDoc:async k=>k==='msp-index.json'?{files:writes.includes('1001')?['1001']:[]}:ctx.stPayload()[k.slice(4)],putFileP:async(s,f)=>uploads.push(f.name)},VX_PD:{reload:noop},
 CLOUDF:true,GHS:{rt:1,busy:0,q:Promise.resolve()},GH_ON:false,SV:{},$:()=>null,
 readXlsx:async buf=>[{rows:JSON.parse(Buffer.from(buf).toString())}],dlIsForms:()=>false,
 stPayload:()=>({'pinfo.json':{},'p-1001.json':{t:[{Name:'Task'}]},'p-2000.json':{},'delays.json':{}}),
 ghPut:async k=>writes.push(k),writeScheduleIndex:async(w,c)=>{writes.push(...c);return 1},
 stHash:()=>1,kvSet:noop,stBadge:noop,dcSoft:noop,saveFiles:noop,srvVerify:async()=>({'p-1001.json':'ok'}),
 upStart:noop,upSet:noop,upDone:noop,invalidateVerification:noop,realSet:noop,refreshProjects:noop,
 jdt:String,jdn:String,fa:String,toast:noop,dlog:(k,m)=>{if(k==='err')errors.push(m)}
};
ctx.window=ctx;
vm.runInNewContext([
 ['function registeredCode(','function pluginDetails('],['var COLMAP=','function g2j('],
 ['function parseCsv(','function planAt('],['function pinfoParse(','/* ═════ 3.59.0'],
 ['function dashMeta(','function snapAgg('],['function addP(','function dHist('],
 ['function lowRow(','/* VX-191: background'],['var importQueue=','var INB_URL='],
 ['function storePush(','function stBadge('],['function ms(v){','window.VXScheduleReport='],
 ['function srcRerender()',"window.addEventListener('vxpl-repo'"]
].map(x=>part(...x)).join('\n')+'\nvar request=0;',ctx);
(async()=>{
 const dt='2026-12-01',rows=[['WBS','Name','Start','Finish'],['1','Task',dt,'2026-12-05']];
 const file=(name,r=rows)=>new File([JSON.stringify(r)],name);
 const name='1001_'+dt+'.xlsx',valid=ctx.scheduleFile(file('schedule.xlsx'),'1001',dt);
 assert.equal(valid.name,name);
 assert.deepEqual(Array.from(ctx.pendingCodes()),['2000']);
 for(const c of ['1003','1004','1005','2000','9000'])assert.throws(()=>ctx.scheduleTarget(c+'_'+dt+'.xlsx'),/Register/);
 assert.throws(()=>ctx.scheduleFile(file('1002_'+dt+'.xlsx'),'1001',dt),/match/);
 assert.throws(()=>ctx.scheduleTarget('1001_2026-02-30.xlsx'),/date/);
 assert.throws(()=>ctx.scheduleTarget('1001_'+dt+'.xml'),/Excel/);
 await assert.rejects(ctx.ingest([valid,valid]),/Only one/);
 await ctx.ingest([file(name,[['No','Name','Supervisor'],[1001,'Overwrite','X']])]);
 await ctx.ingest([file(name,[['broken']])]);
 assert.deepEqual(uploads,[]);assert.deepEqual(writes,[]);
 assert.ok((await ctx.ingest([valid],false,'1001')).has(name));
 assert.deepEqual(uploads,[name],errors.join('\n'));assert.deepEqual(writes,['p-1001.json','1001']);
 assert.equal(ctx.PINFO.rows[1001].name,'Registered');assert.equal(ctx.excelReady('1001'),true);
 const before=JSON.stringify(ctx.FILES),pr={identity:{code:'1001'},versions:[{t:Date.now()}]};
 assert.equal(ctx.linkedPlugins({projects:[pr,pr]}).get('1001'),null);
 assert.equal(ctx.linkedPlugins({projects:[{...pr,link:'1002'},{...pr,identity:{code:'1002'}}]}).size,0);
 ctx.VXPLREPO={index:async()=>({projects:[pr]}),open:async()=>({StatusDate:dt,Tasks:[
  {Name:'A',BaselineStart:dt,BaselineFinish:'2026-12-05',PercentComplete:35,ActualStart:dt}]})};
 assert.equal(await ctx.usePlugin(),1);
 assert.equal(ctx.dSnaps('1001')[0].report.act,35);assert.equal(JSON.stringify(ctx.FILES),before);
 ctx.useUpload();assert.equal(ctx.dSnaps('1001')[0].report,undefined);
 assert.equal(JSON.stringify(ctx.FILES),before);
 console.log('PASS: project-first validation, scoped writes, supplementary plugin progress')
})();
