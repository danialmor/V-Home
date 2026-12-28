const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const read=f=>fs.readFileSync(require('path').join(__dirname,'..',f),'utf8');
const src=read('index.html');
const part=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+1));
const c={document:{createElement:()=>({}),head:{appendChild(){}}}};
c.window=c;
vm.runInNewContext(read('understand.js'),c);
vm.runInNewContext(part('var COLMAP=','function g2j(')+part('function xd(','function readMspXml(')+part('async function scheduleWorkbook','async function verifyUpload'),c);
(async()=>{
 const task=['A',46000,46005],empty={rows:[[],[]]},bad={rows:[['Name','Start','Finish']]};
 let prompts=0;
 c.VXSTRUCT.mapColumns=async(rows,file,hi,name)=>{
  prompts++;assert.equal(name,'Custom');assert.equal(hi,1);return {hi,n:0,s:1,f:2}
 };
 await assert.rejects(c.scheduleWorkbook([empty]),/No schedule table/);
 await assert.rejects(c.scheduleWorkbook([bad,empty]),/no activities/);
 for(const labels of [['نام فعالیت','تاریخ شروع','تاریخ پایان'],['Activity Name','Start','Finish']]){
  const r=await c.scheduleWorkbook([bad,{rows:[...Array(35).fill([]),labels,task]},empty]);
  assert.equal(r.length,1);assert.equal(r[0].n,'A')
 }
 assert.equal(prompts,0);
 const r=await c.scheduleWorkbook([{name:'Custom',rows:[['Cover'],['Job label','Field A','Field B'],task]},empty]);
 assert.equal(r.length,1);assert.equal(prompts,1);
 console.log('PASS: empty, header only, Persian, English, offset headers, custom mapping and blank trailing sheet')
})()
