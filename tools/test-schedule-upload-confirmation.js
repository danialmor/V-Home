const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.join(__dirname,'..','msp-bi','index.html'),'utf8'),cloud=fs.readFileSync(path.join(__dirname,'..','shared','cloud.js'),'utf8');
(async()=>{
let errorFn=cloud.slice(cloud.indexOf('function cloudWriteError'),cloud.indexOf('  var WS'));
let classify=new Function(errorFn+';return cloudWriteError')();
for(let [status,j,expected,conflict] of [[409,{error:'conflict'},'index changed',true],[409,{error:'refused',detail:'SECRET'},'protection refused',false],[413,{error:'too-large'},'size limit',false],[500,{detail:'limit exceeded: SECRET'},'quota reached',false],[500,{detail:'SECRET'},'HTTP 500',false]]){let e=classify(status,j);assert.ok(e.message.includes(expected));assert.equal(!!e.conflict,conflict);assert.ok(!e.message.includes('SECRET'))}
let start=html.indexOf('async function writeScheduleIndex'),fn=html.slice(start,html.indexOf('function stBadge',start));
let build=new Function('GHS','CLOUDF','VX_CLOUD','window','FILES','registeredCode','stPayload','stHash','localStorage','ghPut','kvSet','stBadge','toast','dcSoft','fa','setTimeout',fn+';return {storePush,writeScheduleIndex}');
let H={rt:1,empty:false,tok:'',busy:0,q:Promise.resolve(),rfiles:2}, writes=[], api={tenant:()=> 'sample',getDoc:async()=>({t:20,files:['2001','2002']}),putDocNow:async(n,o,t)=>writes.push([n,o,t])};
let o={'p-2001.json':{t:[1]},'p-2002.json':{t:[2]},'pinfo.json':{rows:{a:1}}};
let F=build(H,true,api,{},[{code:'2001'},{code:'2002'}],x=>x==='2001',()=>o,v=>v,{getItem:()=>null,setItem(){}},async(n,o)=>writes.push([n,o]),async()=>{},()=>{},()=>{},()=>{},x=>x,()=>{throw Error('unexpected retry')});
assert.equal(await F.storePush('upload',['2001'],false),true);assert.equal(writes.length,2);assert.equal(writes[0][0],'p-2001.json');assert.deepEqual(writes[1][1].files,['2001','2002']);
writes=[];H.rt=0;H.empty=false;assert.equal(await F.storePush('upload',['2001'],false),false);assert.equal(writes.length,0);
H.rt=1;let calls=0;api.putDocNow=async()=>{calls++;let e=Error('refused');e.refused=true;throw e};assert.equal(await F.storePush('upload',['2001'],false),false);assert.equal(calls,1);
calls=0;api.putDocNow=async()=>{calls++;if(calls===1){let e=Error('conflict');e.conflict=true;throw e}};assert.equal(await F.storePush('upload',['2001'],false),true);assert.equal(calls,2);
let start2=html.indexOf('async function processImports'),body=html.slice(start2,html.indexOf('/* VX-191',start2));
let run=new Function('window','$','fa','setTimeout','readXlsx','dlIsForms','normRows','parseCsv','dashMeta','mkProj','scheduleTarget','registeredCode','excelReady','addP','FILES','dlog','jdt','upSet','GH_ON','realSet','ghostSet','saveFiles','localStorage','invalidateVerification','storePush','CLOUDF','GHS','SV','srvVerify','toast','refreshProjects','Event',body+';return processImports');
let rows=[],events=[],r=run({dispatchEvent:e=>events.push(e.type)},()=>null,x=>x,(fn)=>fn(),()=>{},()=>false,x=>x,()=>[[1]],P=>P,()=>({code:'2001',leaves:[1],snap:1,tasks:[1]}),()=> '2001',()=>true,()=>true,()=> 'New',[],()=>{},x=>x,(...a)=>rows.push(a),false,()=>{},()=>{},async()=>{},{getItem:()=>null,setItem(){}},()=>{},async()=>false,true,{err:'Server protection refused an empty or invalid replacement (HTTP 409).'}, {},async()=>{},()=>{},()=>{},class{constructor(type){this.type=type}});
let result=await r([{name:'2001_2026-01-01.csv',text:async()=>''}],async()=>{},null,false);
assert.equal(result.size,0);assert.equal(rows[0][1],'err');assert.equal(rows[0][2],1);assert.match(rows[0][3],/HTTP 409/);assert.equal(events.length,0);
// Same-name raw PUT replacement: execute actual Worker using an in-memory KV only.
const workerText=fs.readFileSync(path.join(__dirname,'..','cloud','worker.js'),'utf8');
const worker=(await import('data:text/javascript;base64,'+Buffer.from(workerText).toString('base64'))).default;
const data=new Map(), env={VX:{
 get:async(k,type)=>{if(!data.has(k))return null;const v=data.get(k);return type==='json'?JSON.parse(v):v},
 put:async(k,v)=>data.set(k,v),
 list:async()=>({keys:[],list_complete:true})
}};
const raw=(m,name,body)=>worker.fetch(new Request('https://synthetic.invalid/files/msp-bi/'+name,{method:m,body}),env);
const same='2001_2026-01-01.xlsx',older='2001_2025-12-01.xlsx',other='2002_2026-01-01.xlsx';
for (const [name,body] of [[same,'first'],[older,'older'],[other,'other'],[same,'replacement']]){
 const r=await raw('PUT',name,body);assert.equal(r.status,200);assert.equal((await r.json()).ok,true)
}
assert.equal(await (await raw('GET',same)).text(),'replacement');
assert.equal(await (await raw('GET',older)).text(),'older');
assert.equal(await (await raw('GET',other)).text(),'other');
const metadata=await (await worker.fetch(new Request('https://synthetic.invalid/files/msp-bi'),env)).json();
assert.equal(metadata.files.length,3);assert.equal(metadata.files.find(f=>f.name===same).size,11);

// Same project/date replaces current or historical aggregate, not another date/project.
const agg=html.slice(html.indexOf('function pushAgg('),html.indexOf('function dHist('));
const projectRows=[],history={};
const add=new Function('FILES','HIST','snapAgg',agg+';return addP')(projectRows,history,p=>({d:p.snap,mark:p.mark}));
const p=(code,snap,mark)=>({code,snap,mark,file:code+'.xlsx'});
add(p('2001',1,'old'));add(p('2001',2,'first'));add(p('2002',2,'other'));
assert.equal(add(p('2001',2,'replacement')),'Replace the same date version');
assert.equal(projectRows.length,2);assert.equal(projectRows[0].mark,'replacement');assert.equal(projectRows[1].mark,'other');
add(p('2001',1,'old replacement'));assert.deepEqual(history['2001'],[{d:1,mark:'old replacement'}]);
add(p('2001',3,'newer'));assert.deepEqual(history['2001'],[{d:1,mark:'old replacement'},{d:2,mark:'replacement'}]);
console.log('12 schedule upload confirmation fixture scenarios passed (including raw and derived overwrite)');
})().catch(e=>{console.error(e);process.exitCode=1});
