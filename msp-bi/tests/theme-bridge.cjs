const assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const attrs = {'data-theme':'light'}, files = [], store = new Map(), css = {};
let sync;
const root = {
  classList:{remove(){}},style:{setProperty(k,v){css[k]=v}},
  getAttribute:k=>attrs[k],setAttribute(k,v){attrs[k]=v},removeAttribute(k){delete attrs[k]}
};
const context = {
  console,URL,localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)},
  requestAnimationFrame:f=>f(),addEventListener(){},MutationObserver:class{constructor(f){sync=f}observe(){}},
  document:{documentElement:root,createElement:()=>({}),querySelector:()=>null,getElementById:()=>null,
    head:{appendChild(node){files.push(node.href||node.src);if(node.onload)node.onload()}}}
};
context.window=context;
function run(path){vm.runInNewContext(fs.readFileSync(path,'utf8'),context)}
if(process.argv[2])run(process.argv[2]);
else context.Theme={init(){},get(id){return {id,mode:id==='obsidian'?'dark':'light'}},setDark(){},preview(d){attrs['data-theme-id']=d.id}};
run('shared/theme/bridge.js');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
 await tick();
 for(const path of ['theme.css','theme.js','adapters/vertex.css'])assert(files.includes('https://danialmor.github.io/V-Theme/v1/'+path));
 assert.equal(attrs['data-vxt'],'ice');
 attrs['data-theme']='dark';sync();await tick();
 assert.equal(attrs['data-vxt'],'obsidian');
 if(process.argv[2]) assert.equal(css['--t-bg'],'#000000');
 context.VXTHEME.set('dark','vertex');await tick();assert.equal(attrs['data-vxt'],undefined);
 attrs['data-theme']='light';context.VXTHEME.set('light','lagoon');await tick();
 assert.equal(attrs['data-theme-id'],'lagoon');assert.equal(attrs['data-vxt'],'lagoon');
 console.log('PASS: V-Theme URLs, light, dark, original and picker');
})().catch(err=>{console.error(err);process.exitCode=1});
