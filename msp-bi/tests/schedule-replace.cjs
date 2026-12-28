const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
function part(a,b){
 const start=html.indexOf(a),end=html.indexOf(b,start+1);
 assert(start>=0&&end>start,a);return html.slice(start,end)
}
const source=[
 ['function registeredCode(','function pluginDetails('],['var COLMAP=','function g2j('],
 ['function parseCsv(','function analyze('],['function pinfoParse(','/* ═════ 3.59.0'],
 ['function tToRow(','function dHist('],['function lowRow(','/* VX-191: background'],
 ['var importQueue=','function inBox('],['function stHash(','function stBadge('],
 ['function storePull(','function dlApplyRemote(']
].map(x=>part(...x)).join('\n');
const code='1009',key='msp-p-1009.json',idx='msp-index.json',old='1009_2026-12-20.xlsx',replacement='1009_2026-11-01.xlsx';
const db={[idx]:{files:[],t:1}},raw=new Set(),writes=[],noop=()=>{};
let refuse=false;
function boot(){
 const c={File,Event,console,dispatchEvent:noop,cur:'home',setTimeout:(fn,n)=>n<1000&&fn(),
 ARCH:{codes:{},deleted:{}},PINFO:{rows:{1009:{name:'Sample'}}},projectAllowed:()=>true,
 FILES:[],INB:{names:{}},HIST:{},DS_:{},META:{},MD:{dl:[]},HUBF:false,
 VX_CLOUD:{tenant:()=>1,putFileP:async(s,f)=>raw.add(f.name),getDoc:async k=>structuredClone(db[k]??null),
 listFiles:async()=>Array.from(raw,name=>({name})),fileUrl:(s,n)=>n,
 putDocNow:async(k,v,t)=>{assert.equal(t,db[k].t);if(refuse)throw Error('offline');writes.push(k);db[k]=structuredClone(v);return {ok:true}}},
 VX_PD:{reload:noop},CLOUDF:true,GHS:{busy:0,q:Promise.resolve()},GH_ON:false,$:()=>null,
 readXlsx:async()=>[{rows:[['WBS','Name','Start','Finish'],['1','Task','2026-11-01','2026-12-05']]}],dlIsForms:()=>false,
 ghPut:async(k,v)=>{writes.push(k);db['msp-'+k]=JSON.parse(JSON.stringify(v))},ghRead:k=>c.VX_CLOUD.getDoc('msp-'+k),
 pinfoN:()=>1,kvGet:noop,kvSet:noop,stBadge:noop,dcSoft:noop,saveFiles:noop,upStart:noop,upSet:noop,upDone:noop,
 invalidateVerification:noop,realSet:noop,refreshProjects:noop,jdt:String,fa:String,toast:noop,dlog:noop};
 c.window=c;vm.runInNewContext(source,c);return c
}
(async()=>{
 let c=boot();await c.readStore();
 const upload=name=>c.ingest([new File(['test'],name)],false,code);
 assert((await upload(old)).has(old));
 const deletion=c.removeCloudSchedule(code),next=upload(replacement);
 await deletion;assert((await next).has(replacement));
 assert.equal(db[key].file,replacement);assert.equal(db[key].hist.length,0);
 assert.equal(raw.size,2);
 const n=writes.length;
 for(let i=0;i<2;i++){
  c=boot();await c.readStore();await c.inboxPull(true);
  assert.equal(c.FILES[0].file,replacement);assert.equal(c.HIST[code].length,0);
  assert.equal(writes.length,n)
 }
 refuse=true;
 await assert.rejects(c.removeCloudSchedule(code),/offline/);
 assert.equal(c.FILES[0].file,replacement);
 await assert.rejects(upload(old),/not confirmed/);
 refuse=false;await c.removeCloudSchedule(code);
 c=boot();await c.readStore();await c.inboxPull(true);
 assert.equal(c.FILES.length,0);assert.equal(raw.size,2);
 console.log('PASS: delete, earlier replacement, two clean reloads, refused delete, empty active list with originals')
})()
