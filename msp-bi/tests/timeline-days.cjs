const assert=require('node:assert/strict'), vm=require('node:vm');
const html=require('fs').readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const env={fa:String,SREAL:true,dToday:()=>Date.UTC(2026,11,29),window:{},MN:[],FILES:[],
  open:{},tlPageSlice:Object.assign(rows=>rows,{bar:''}),pcol:()=> '#111',tlSub:()=>'',jshort:String};
const lines=html.split('\n');
vm.runInNewContext(['g2j','jal','jd'].map(name=>lines.find(line=>line.includes('function '+name+'('))).join('\n')+
  '\n'+html.slice(html.indexOf('function pxOf('),html.indexOf('/* 2026-12-02: the project timeline')),env);
const {tlElapsed,jOff,drawTl}=env;
for(const [s,e,pct] of [[5,20,0],[-10,30,25],[-50,-1,100],[0,0,100],[5,5,0],[0,10,0],[-10,0,100]])
  assert.equal(tlElapsed(s,e).pct,pct);
assert.equal(env.jd(0),'1405/10/08');
const start=jOff('1404/11/16'),end=jOff('1406/12/28');
env.PX=[{uid:'1001',n:'B',end:'1405/10/01'},{uid:'1002',n:'Boulevard',end:'1406/12/28',dl:78,al:0,real:true}];
env.S=[{n:'Boulevard',pcode:1002,id:1,s:start,e:end+78,p:18.6,kids:[]}];
const el={};drawTl(el);
const bar=el.innerHTML;
assert.match(bar,/class="ex"/);
assert.doesNotMatch(bar,/18\.6%|class="ptd/);
env.S[0].p=99;drawTl(el);assert.equal(el.innerHTML,bar);
const [a,w,p]=bar.match(/class="pl2"[^>]+style="inset-inline-start:([\d.]+)%;width:([\d.]+)%[^>]+><i style="width:([\d.]+)%/).slice(1).map(Number);
const today=Number(bar.match(/class="tdy" style="inset-inline-start:([\d.]+)%/)[1]);
assert(Math.abs(a+w*p/100-today)<1e-8);
assert(Math.abs(p-100*(-start)/(end-start))<1e-8);
console.log('PASS',start,end,tlElapsed(start,end).label);
vm.runInNewContext(lines.find(line=>line.startsWith('var ML=window.VX_CAL')),env);
env.PX=[{uid:'1006',n:'A250',end:'1407/03/19',dl:54,al:0,real:true}];
env.S=[{n:'A250',pcode:1006,id:1,s:jOff('1405/02/16'),e:jOff('1407/05/11'),p:16.1,kids:[]}];
drawTl(el);
const axis=el.innerHTML;
for(const month of env.MN)assert(axis.includes('<span>'+month));
const months=[...axis.matchAll(/class="tl-anchor month" style="inset-inline-start:([\d.]+)%"/g)].map(m=>Number(m[1]));
assert(months.length>=27&&months.every((x,i)=>!i||x>months[i-1]));
assert(html.includes('bottom:0;writing-mode:horizontal-tb'));
const q=env.tlQuarter();assert.equal(env.jd(q),'1406/01/08');
const [lo,hi]=env.tlRange(env.S,q);
for(const day of [-30,30,q]){
 const pos='inset-inline-start:'+((day-lo)/(hi-lo)*100)+'%';
 assert(axis.includes('class="tdm'+(day===q?' quarter':'')+'" style="'+pos+'"'));
 assert(axis.includes('class="tl-anchor guide'+(day===q?' quarter':'')+'" style="'+pos+'"'));
}
env.window.VX_CAL='greg';env.dToday=()=>Date.UTC(2027,10,30);
assert.equal(env.jd(env.tlQuarter()),'2028/02/29');
console.log('PASS A250',months.length,'months, 3 guides, Jalali rollover and Gregorian leap day');
vm.runInNewContext(html.slice(html.indexOf('function tlCaptionPositions'),html.indexOf('var _gsTree=')),env);
for(const width of [240,320,480,768,1024,1440]){
 for(const n of [12,28,72,144]){
  const positions=Array.from({length:n},(_,i)=>(i+0.5)*100/n);
  const gap=width<n*17?13:17,priority=positions.map((_,i)=>!(i%12));
  const mask=env.tlCaptionPositions(width,positions,gap,priority);
  const xs=positions.filter((_,i)=>mask[i]).map(p=>p*width/100);
  assert(xs.length>0&&xs.every((x,i)=>x>=gap/2&&x<=width-gap/2&&(!i||x-xs[i-1]>=gap-1e-8)));
 }
}
env.window.VX_CAL='jal';env.dToday=()=>Date.UTC(2026,11,29);
env.PX=[];env.S=[{id:1,n:'Long',s:-2200,e:100,kids:[]},{id:2,n:'Future',s:40,e:1640,kids:[]}];
drawTl(el);
for(const day of [-2200,100,40,1640])assert(el.innerHTML.includes('>'+env.jd(day)+'</bdi>'));
const spans=[...el.innerHTML.matchAll(/class="pl2"[^>]+style="inset-inline-start:([\d.]+)%;width:([\d.]+)%/g)];
assert.equal(spans.length,2);
for(const [,x,w] of spans)assert(+x>0&&+w>0&&+x+(+w)<100);
assert(!html.includes('axisMin=24')&&!html.includes('.tl.tlfree{overflow-x:auto'));
assert(html.includes('@container (max-width:660px)'));
console.log('PASS full project spans, date labels and caption spacing at six axis widths');
env.window=env;env.innerHeight=820;
vm.runInNewContext(lines.find(line=>line.startsWith('function tlPageSlice(')),env);
for(const clientWidth of [375,1280]){
 const rows=Array.from({length:21},(_,i)=>i),shown=[];
 for(env.tlPg=0;shown.length<rows.length;env.tlPg++){
  const page=env.tlPageSlice(rows,{clientWidth,getBoundingClientRect:()=>({top:260})});
  assert(page.length&&env.tlPageSlice.bar.includes('data-tlpg='));
  shown.push(...page);
 }
 assert.deepEqual(shown,rows);
}
console.log('PASS narrow and wide project pagination');
for(const width of [240,480,1080]){
 for(const positions of [[1,2,3,4],[42,44,46,50],[93,96,98,99]]){
  const sizes=[48,38,48,62],xs=env.tlGuideCenters(width,positions,sizes);
  xs.forEach((x,i)=>{
   assert(x>=sizes[i]/2&&x+sizes[i]/2<=width);
   if(i)assert(x-xs[i-1]>=(sizes[i-1]+sizes[i])/2+4);
  });
 }
}
assert(html.includes('monthHeight+guideHeight+5'));
assert(!html.includes('.tl .axh.axv{position:relative;height:164px'));
console.log('PASS compact timeline captions at both edges and around today');
