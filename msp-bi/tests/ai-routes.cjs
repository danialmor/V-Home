const vm=require('vm'),fs=require('fs'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('path').join(__dirname,'../../shared/ai/ai.js'),'utf8');
function part(a,b){const x=src.indexOf(a),y=src.indexOf(b,x);assert(x>0&&y>x);return src.slice(x,y)}
const ctx={SRV:{prov:[{base:'https://test.invalid',model:'test',id:'test',k:'mock'}]},cfg:{mode:'coarena'},configured:false,VIAHUB:false,isOwnerSess:()=>false,RT:{},utcDay:()=>1};
vm.runInNewContext(part('function chain(model)','/* ── AI ROUTER')+part('function available(C)','function askRouted')+part('function onlineReady()', 'const API ='),ctx);
assert(!ctx.onlineReady());ctx.configured=true;assert(ctx.onlineReady());
assert(ctx.chain().some(p=>p.id==='test'));ctx.SRV.enabled=false;assert(!ctx.onlineReady());
ctx.SRV.enabled=true;ctx.cfg.mode='local';assert(!ctx.onlineReady());
ctx.RT.test={until:Date.now()+10000};assert(!ctx.available(ctx.chain()).some(p=>p.id==='test'));
ctx.RT.test.until=0;assert(ctx.available(ctx.chain()).some(p=>p.id==='test'));
console.log('PASS: provider-only configuration, disabled/local modes, cooldown')
