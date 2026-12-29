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
