const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const source=fs.readFileSync(require('path').join(__dirname,'../../cloud/worker.js'),'utf8');
const ctx={TextEncoder,Request,Response,Headers,URL,console};
vm.runInNewContext(source.replace('export default','this.worker='),ctx);
const rows=new Map(),kv=new Map();
const env={DB:{prepare:sql=>({bind(...args){
 if(args.some(v=>!['number','string'].includes(typeof v)))throw Error('Unsupported SQL binding');
 return {first:async()=>rows.get(args[0]),run:async()=>rows.set(args[0],{v:args[1],t:args[2]})}
}})},VX:{get:async k=>kv.get(k)??null,put:async(k,v)=>kv.set(k,v)}};
const name='msp-test-p-1001.json';
const api=(value)=>ctx.worker.fetch(new Request('https://example.test/doc/'+name,value?{method:'PUT',body:JSON.stringify(value)}:{}),env);
(async()=>{
 const old={code:'1001',t:[[1,'Plan']]},next={code:'1001',t:[[1,'Updated'],[2,'Task']]};
 kv.set('doc:'+name,JSON.stringify(old));
 assert.equal((await api(next)).status,200);
 assert.deepEqual(await (await api()).json(),next);assert.equal(rows.get(name).t,0);
 assert.equal(rows.get('bak.'+name).v,JSON.stringify(old));
 assert.equal((await api({t:[]})).status,409);
 assert.deepEqual(await (await api()).json(),next);
 assert.equal(ctx.fitsDB('آ'.repeat(1000000)),false);
 console.log('PASS: KV schedule to D1, numeric binding, backup and overwrite guard')
})();
