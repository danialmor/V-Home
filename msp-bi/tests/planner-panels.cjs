const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const script=fs.readFileSync(__dirname+'/../ai-plan.js','utf8');
const storage=new Map(),day=864e5,s=Date.now(),f=s+40*day,bf=s+34*day;
const schedules=[{p:{code:'1002',en:'Demo'},P:{tasks:[
 {w:'1',n:'Structure',s,f,bf,sum:1,p:0},{w:'1.1',n:'Frame',s,f,bf,p:0}
]}}];
function boot(){
 const view={},events={},document={head:{appendChild(){}},createElement:()=>({}),
 querySelector:q=>q==='#v-aip .apx'?view:null,getElementById:()=>null,
 addEventListener:(type,fn)=>{events[type]??=fn}};
 const ctx={document,console,VX_TASKS:()=>schedules,VXRecords:{read:async()=>null},
 localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)}};
 ctx.window=ctx;vm.runInNewContext(script,ctx);ctx.VXAIPLAN.render();
 function click(dataset,attrs=[]){
  const button={dataset,hasAttribute:k=>attrs.includes(k),setAttribute(){},classList:{toggle(){}},
   closest:q=>['#v-aip','button','.apw','.apSide'].includes(q)?button:null};
  events.click({target:button});
 }
 return {view,click,render:ctx.VXAIPLAN.render};
}
let {view,click,render}=boot();
const panels=view.innerHTML.split('</section>');
assert.match(panels[0],/data-ap="goal"/);assert.doesNotMatch(panels[0],/data-phq|data-go/);
for(const control of ['data-phq','data-phs','data-phc','data-ph="1"','data-go'])assert.ok(panels[1].includes(control),control);
assert.match(panels[2],/id="apOut"/);
click({apfold:'settings'});click({},['data-phc']);
assert.match(view.innerHTML,/settingsClosed/);assert.match(view.innerHTML,/Nothing selected/);
click({},['data-phs']);assert.match(view.innerHTML,/Selected phases \(1\)/);
click({},['data-go']);assert.match(view.innerHTML,/data-save/);
click({apfold:'phases'});click({apfold:'settings'});
assert.match(boot().view.innerHTML,/withPhases phasesClosed/);
click({tpl:'ahead'});assert.doesNotMatch(view.innerHTML,/data-apfold="phases"/);
assert.match(view.innerHTML,/data-go/);
click({tpl:'multi'});assert.match(view.innerHTML,/data-apfold="phases" aria-expanded="false"/);
schedules.length=0;render();assert.doesNotMatch(view.innerHTML,/data-apfold="phases"/);
console.log('PASS independent planner panels, phase selection, plan execution, layout restore and templates');
