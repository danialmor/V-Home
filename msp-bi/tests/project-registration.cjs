// Offline project editor tests with an isolated DOM and subscription store.
const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const db={'msp-index.json':{files:['101']}},els={},$=q=>els[q]||={},sheet={classList:{add(){},contains(){return true}},querySelector:()=>null,querySelectorAll:()=>[]};
let fail=true,renders=0;
const adminAccess={sees:()=>true,allProjects:()=>true,full:true};
const ctx={VXACC:adminAccess,$,sheet,scrim:sheet,document:{createElement:()=>({}),head:{appendChild(){}}},PINFO:{rows:{}},GHS:{rt:1,q:Promise.resolve()},CLOUDF:true,GH_ON:false,VX_CLOUD:{tenant:()=> 'sample',getDoc:async k=>db[k],putDocNow:async(k,v,expected)=>{assert.equal(expected,db[k]?.t||0);if(fail===true||fail===k)throw Error('offline');db[k]=v}},VXPDATA:{render(){renders++},selectSaved(){renders++}},cur:"pdata",syncPX(){},gsPill(){},GS:"all",gsSet(x){ctx.GS=x},_dPraw:()=>[],pxCode:String,dlNorm:String,dlRealRows:()=>[],FILES:[],dHist:()=>[],kvSet:async()=>{},realSet(){},console};ctx.window=ctx;
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('try{(function(){',html.indexOf('/* VX-030 · Project information'));
const end=html.indexOf('/* Design Planning:',start);
assert(start>0&&end>start);
vm.runInNewContext(html.slice(html.indexOf('var ARCH={codes:'),html.indexOf('var TABS_OPT='))+
 html.slice(html.indexOf('function projectRegistry('),html.indexOf('window.VX_DATA=function'))+
 html.slice(html.indexOf('function registeredCode('),html.indexOf('function pluginDetails('))+
 html.slice(html.indexOf('function uploadChooser('),html.indexOf('function bindChooser('))+
 html.slice(start,end),ctx);
const values={no:'۱۲۳۴',name:'Sample',pct:'٢٥٫٥',start:'۱۴۰۵/۰۱/۱۵'};
const buttons=[];
els['#piOptions']={set innerHTML(v){buttons.length=0},appendChild(b){buttons.push(b);b.remove=()=>buttons.splice(buttons.indexOf(b),1)}};
const form={dataset:{},isConnected:true,elements:{namedItem:k=>({get value(){return values[k]||''},set value(v){values[k]=v}})},requestSubmit(){this.result=submit()}};
const submit=async()=>{$('#piF').onsubmit({preventDefault(){},target:form});await new Promise(r=>setImmediate(r));return $('#piMsg').textContent};
(async()=>{
ctx.VXPINFO.open('new');assert.match(await submit(),/offline/);assert.equal(renders,0);assert.equal(Object.keys(ctx.PINFO.rows).length,0);
fail=false;ctx.g2j=()=>[1405,1,15];assert.match(await submit(),/1234 saved/);assert.equal(renders,1);assert.equal(db['msp-pinfo.json'].rows['1234'].pct,25.5);assert.deepEqual(db['msp-index.json'].files,['101']);
ctx.VXPINFO.open('new');assert.match(await submit(),/already/);values.no='1235';ctx.GHS.rt=0;assert.match(await submit(),/loading/);
ctx.GHS.empty=true;fail='msp-index.json';assert.match(await submit(),/offline/);fail=false;assert.match(await submit(),/1235 saved/);
const api=ctx.VX_PD;
ctx.FILES=[{code:'3300',file:'3300_2026-01-01.xlsx'}];
values.no='3300';values.name='Legacy';
ctx.VXPINFO.open('new');assert.match(await submit(),/schedule/);
assert.match(buttons[1].textContent,/Register with existing schedule/);
buttons[1].onclick();assert.match(await form.result,/3300 saved/);
assert.equal(ctx.FILES[0].code,'3300');assert.equal(ctx.PINFO.rows['3300'].name,'Legacy');
delete ctx.PINFO.rows['3300'];ctx.FILES=[];delete form.dataset.legacy;
values.name='Sample';
ctx._dPraw=()=>[{code:'1234',fa:'Old name',n:1},{code:'1234',fa:'Duplicate',n:2},{code:'1999',fa:'Old sample'},{code:'3333',fa:'Sample II',n:1}];
assert.equal(api.all().length,2);
ctx.PINFO.rows['3333']={no:'3333',name:'Sample II'};
assert.equal(api.all().length,3);
assert.equal(api.all()[0].n,'Sample');
ctx.dlRealRows=()=>[{p:'1234',pn:'Sample II'},{p:'3333',pn:'Sample'},{pn:'Sample II'},{pn:'Sample'}];
assert.equal(api.delays('1234').length,1); // Ambiguous names must not match.
assert.equal(api.delays('3333').length,2);
const holder={},events={};
Object.assign(ctx.document,{querySelector:q=>q==='#v-pdata .pdx'?holder:null,getElementById:()=>null,addEventListener:(k,fn)=>events[k]=fn});
ctx.VX_CLOUD.on=true;ctx.VX_CLOUD.listFiles=async()=>[];
ctx.VXD={confirm:async()=>false};
vm.runInNewContext(fs.readFileSync(require('path').join(__dirname,'../pdata.js'),'utf8'),ctx);
const panel=ctx.VXPDATA;
panel.render();assert.match(holder.innerHTML,/Active \(3\)/);
assert.equal(await panel.remove('1234'),false);
await api.change('1234','archive');
assert.match(holder.innerHTML,/Archive \(1\)/);
assert.doesNotMatch(holder.innerHTML,/data-pdo="1234"/);
const tab=k=>events.click({target:{dataset:{pdview:k},closest(q){return q==='#v-pdata'||q==='button'?this:null}}});
tab('archive');assert.match(holder.innerHTML,/data-pdo="1234"/);
await api.change('1234','restore');
tab('active');ctx.VXD.confirm=async()=>true;
fail='msp-archive';
await assert.rejects(panel.remove('1234'),/offline/);
assert.match(holder.innerHTML,/data-pdo="1234"/);
fail=false;
for(const c of ['1234','1235','3333'])await panel.remove(c);
assert.match(holder.innerHTML,/Active \(0\)/);
ctx.ARCH={deleted:{},codes:{},t:0};await api.reload();
assert.match(holder.innerHTML,/Deleted \(3\)/);
tab('deleted');assert.match(holder.innerHTML,/data-pdo="3333"/);
await api.change('1234','restore');tab('active');
assert.match(holder.innerHTML,/Active \(1\)/);
assert.equal(db['msp-pinfo.json'].rows['1234'].name,'Sample');
ctx.VX_RO=true;await assert.rejects(api.change('1234','delete'),/writable/);ctx.VX_RO=false;
ctx.VXACC={sees:c=>c==='1234'};assert.equal(api.all().length,1);
ctx.VXACC=null;assert.equal(api.all().length,0);ctx.VXACC=adminAccess;ctx.VXPINFO.open('new');values.no='4321';values.name='Final project';
assert.match(await submit(),/4321 saved/);assert.match(holder.innerHTML,/Final project/);
assert(!html.includes('data-vxarchshow'));
db['msp-archive']={codes:{4321:1},deleted:{},t:db['msp-archive'].t+1};
await assert.rejects(api.change('4321','delete'),/changed/);
assert.equal(api.all().find(x=>x.uid==='4321').arch,true);
ctx._dPraw=()=>[];ctx.PINFO.rows={};ctx.ARCH={codes:{},deleted:{},loaded:true};
for(let i=1001;i<=1015;i++)ctx.PINFO.rows[i]={name:'Project '+i,no:String(i)};
tab('active');assert.match(holder.innerHTML,/Active \(15\)/);
assert.equal(holder.innerHTML.match(/data-pdo=/g).length,15);
// The archived code in a completed draft must offer a separate new project.
ctx.PINFO=db['msp-pinfo.json'];ctx.FILES=[{code:'5200'}];ctx.INB={files:[{name:'5201_schedule.xlsx'}]};
ctx.ARCH=db['msp-archive']={t:100,codes:{5101:1},deleted:{5102:2},loaded:true};
ctx.VXPINFO.open('new');assert.match(sheet.innerHTML,/name="no"[^>]+value="5202"/);
values.no='۵۱۰۱';values.name='Independent';values.areaU='1270';values.cool='Cooling';
assert.match(await submit(),/Archive/);assert.match(buttons[0].textContent,/5202/);
buttons[0].onclick();assert.match(await form.result,/5202 saved/);
const saved=db['msp-pinfo.json'].rows['5202'];
assert.equal(saved.areaU,1270);assert.equal(saved.name,'Independent');assert.equal(saved.cool,'Cooling');
assert.equal(db['msp-archive'].codes['5101'],1);
ctx.VXPINFO.open('new');values.no='5102';assert.match(await submit(),/Deleted/);
ctx.VXD.confirm=async()=>false;await buttons[1].onclick();assert.equal(ctx.ARCH.deleted['5102'],2);
ctx.VXD.confirm=async()=>true;await buttons[1].onclick();assert.equal(ctx.ARCH.deleted['5102'],undefined);
assert.equal(values.name,'Independent');
db['msp-archive']={t:Date.now()+1000,codes:{5301:1},deleted:{5302:1}};
values.no='5301';assert.match(await submit(),/Archive/);assert.match(buttons[0].textContent,/5303/);
assert.equal(db['msp-pinfo.json'].rows['5301'],undefined);
// Edit from the table without opening the row, preserving project identity and unrelated data.
tab('active');
assert.match(holder.innerHTML,/data-pded="5202"/);
const clickEdit=code=>events.click({target:{dataset:{pded:code},closest(q){return ['#v-pdata','[data-pded]','[data-pdo]'].includes(q)?this:null}}});
const beforeOther=JSON.stringify(db['msp-pinfo.json'].rows['1234']);
const beforeFiles=JSON.stringify(db['msp-index.json'].files);
saved.customField='Keep me';
clickEdit('5202');
assert.match(sheet.innerHTML,/Edit project · 5202/);
assert.match(sheet.innerHTML,/Save changes/);
assert.match(sheet.innerHTML,/value="Independent"/);
assert.match(sheet.innerHTML,/value="1270"/);
const defaults={no:'5202',name:'Independent',areaU:'1270',cool:'Cooling',start:values.start,pct:values.pct};
form.elements.namedItem=k=>({value:values[k]||'',defaultValue:defaults[k]||''});
values.no='9999';values.name='Updated project';values.areaU='۱۴۰۰';
assert.match(await submit(),/5202 saved/);
const updated=db['msp-pinfo.json'].rows['5202'];
assert.equal(updated.no,'5202');assert.equal(updated.name,'Updated project');
assert.equal(updated.areaU,1400);assert.equal(updated.cool,'Cooling');
assert.equal(updated.customField,'Keep me');assert.equal(updated.start,saved.start);
assert.equal(db['msp-pinfo.json'].rows['9999'],undefined);
assert.equal(JSON.stringify(db['msp-pinfo.json'].rows['1234']),beforeOther);
assert.equal(JSON.stringify(db['msp-index.json'].files),beforeFiles);
assert.match(holder.innerHTML,/Updated project/);
assert.match(holder.innerHTML,/data-pded="5202"/);
clickEdit('5202');db['msp-pinfo.json']=JSON.parse(JSON.stringify(ctx.PINFO));
db['msp-pinfo.json'].rows['5202'].name='Concurrent change';
assert.match(await submit(),/changed/);
assert.equal(db['msp-pinfo.json'].rows['5202'].name,'Concurrent change');
ctx.VX_RO=true;panel.render();assert.doesNotMatch(holder.innerHTML,/data-pded/);
ctx.VX_RO=false;tab('archive');assert.doesNotMatch(holder.innerHTML,/data-pded="5301"/);
// Exercise the actual Upload and Project status templates with the same registry as Project data.
const startDC=html.indexOf('function renderDC(){');
const endDC=html.indexOf('// ═════ Official Mailing',startDC);
assert(startDC>0&&endDC>startDC);
ctx.ARCH={codes:{1003:1},deleted:{1004:1},show:true,t:12,loaded:true};
ctx.PINFO={rows:{1001:{name:'Renamed',sup:'Lead'},1002:{name:'Manual only'},1003:{name:'Archived'},1004:{name:'Deleted'},1005:{name:'Restricted'}},t:42};
ctx.VXACC={sees:c=>c!=='1005'};
ctx._dPraw=()=>[
 {code:'1001',fa:'Outdated',sup:'Old lead',n:2,H:[],src:'local'},
 {code:'1001',fa:'Duplicate',n:3},{code:'1003',n:4},{code:'1004',n:5},
 {code:'1005',n:6},{code:'1006',fa:'Schedule only',n:1},{code:'1007',fa:'Sample'}
];
Object.assign(ctx,{DCLOG:[],META:{},REM:{tried:true},MD:{dl:[]},PC:{},fa:String,esc:String,jdt:String,stBadge(){},dToday:Date.now,dcDays:()=>1});
els['#dcDz']={addEventListener(){}};
vm.runInNewContext(html.slice(html.indexOf('function dcState('),html.indexOf('\n',html.indexOf('function dcExpected(')))+'\n'+html.slice(startDC,endDC),ctx);
function checkLists(expected){
 tab('active');ctx.renderDC();
 ctx.FT_={};const picker=ctx.uploadChooser();
 const upload=$('#fiBody').innerHTML;
 const codes=(source,re)=>Array.from(source.matchAll(re),m=>m[1]);
 assert.deepEqual(codes(holder.innerHTML,/data-pdo="([^"]+)"/g),expected);
 assert.deepEqual(codes(picker,/<option value="([^"]+)"/g),expected);
 assert.deepEqual(codes(upload,/<tr data-project-code="([^"]+)"/g),expected);
 assert($('#fiStats').innerHTML.includes('>'+expected.length+'</b> Projects'));
 return upload
}
const first=checkLists(['1001','1002']);
assert.match(first,/Renamed/);assert.match(first,/Lead/);assert.match(first,/Manual only/);
assert.doesNotMatch(first,/Outdated|Old lead|Duplicate|Restricted|Archived|Deleted|Sample/);
ctx.PINFO.rows['1010']={name:'Added'};
ctx.ARCH.deleted['1001']=1;delete ctx.ARCH.codes['1003'];
checkLists(['1003','1002','1010']);
ctx.GH_ON=true;checkLists(['1002','1003','1010']);
ctx.GH_ON=false;ctx.PINFO.rows={};ctx._dPraw=()=>[{code:'1009',fa:'Unused default'}];
checkLists([]);
console.log('PASS')
})();
