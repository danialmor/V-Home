const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const read=name=>fs.readFileSync(__dirname+'/../'+name,'utf8');
const html=read('index.html'),script=read('build3d.js');
const c={GS:'0101',addEventListener(){},gsSet:code=>c.GS=code,GH_ON:false,_dPraw:()=>[],
 ARCH:{codes:{1003:true},deleted:{1004:true}},projectAllowed:code=>code!=='1005',
 PINFO:{rows:{'0101':{name:'One',floors:3,ug:-2},1002:{name:'Two',floors:0,ug:0},1003:{},1004:{},1005:{}}},
 FILES:[{code:'0101',snap:1,tasks:[]},{code:'0101',snap:2,tasks:[
  {n:'خاکبرداری',p:100},{n:'فونداسیون',p:100},{n:'زیرزمین دوم',sum:1,w:'1'},
  {n:'بتن ریزی ستون',w:'1.1',p:100},{n:'سقف طبقه ۳',p:99},{n:'دیوارچینی طبقه ۲',p:100},
  {n:'ستون',p:100},{n:'سقف طبقه ۴',p:100},{n:'رنگ طبقه اول',p:1}]},
  {code:'1005',snap:1,tasks:[{n:'Private'}]}]};
c.window=c;vm.createContext(c);
vm.runInContext(html.slice(html.indexOf('window.VX3D_SRC='),html.indexOf('// Project Data determines membership')),c);
vm.runInContext(script,c);
const src=c.VX3D_SRC,model=c.VX3D.project;
assert.equal(src.list().map(x=>x.c).sort().join(','),'0101,1002');
assert.equal(src.tasks('1005').length,0);
const p=model(src.code(),src.list().find(x=>x.c===src.code()),src.tasks(src.code()));
assert.equal(p.basements,2);assert.equal(p.floors,3);assert.equal(p.total,8);
assert.equal(p.completed.join(','),'excavation:*:*,foundation:*:*,m4:structure:B2:columns,masonry:L2:*');
assert.equal(p.unplaced.length,2);
src.set('1005');assert.equal(src.code(),'0101');
src.set('1002');assert.equal(src.code(),'1002');
const q=model(src.code(),src.list().find(x=>x.c===src.code()),[{n:'Floor 5 slab',p:100}]);
assert.equal(q.floors,0);assert.equal(q.basements,0);assert.equal(q.completed.length,0);
const inferred=model('1002',{},[{n:'L12 column',p:100},{n:'B3 column',p:100},{n:'L12 column',p:45}]);
assert.equal(inferred.floors,12);assert.equal(inferred.basements,3);
assert.equal(inferred.completed.join(','),'m4:structure:B3:columns');
assert.ok(model('1002',{},[]).error);assert.ok(model('1002',{floors:31},[]).error);
assert.doesNotMatch(script,/xray\.html|tools=1/);
assert.match(script,/VERTEX-Configurable-Construction\/\?embed=msp-bi/);
console.log('PASS model scope, floors, WBS ancestry, completed components, latest schedule and project selection');
const frame=model('1002',{floors:7,ug:1},[
 {n:'اسکلت',w:'3',sum:true},
 {n:'ستون و سقف',w:'3.2',sum:true},
 {n:'طبقه + ۳',w:'3.2.5'},
 {n:'ستون',w:'3.2.5.1',sum:true},
 {n:'بتن ریزی',w:'3.2.5.1.1',p:100},
 {n:'سقف',w:'3.2.5.2',p:'۴۵٪'},
 {n:'اسکلت طبقه چهارم',p:0},{n:'ستون زیر زمین اول',p:100},
 {n:'سقف طبقه سه',p:40},{n:'اسکلت طبقه +۲',p:100},
 {n:'اسکلت همکف',p:100},{n:'سقف کاذب طبقه پنجم',p:100}]);
assert.equal(frame.structure.map(r=>r.level).join(','),'L3,L3,L4,B1,L3,L2,G');
assert.equal(frame.structure[1].progress,45);
assert.ok(frame.completed.includes('m4:structure:L3:columns'));
assert.ok(!frame.completed.some(id=>id.includes(':L3:floor-slab')||id.includes(':L4:')));
const outline=model('1002',{floors:6,ug:0},[{n:'ستون طبقه سوم',lv:1,sum:true},{n:'بتن ریزی',lv:2,p:100}]);
assert.equal(outline.completed.join(','),'m4:structure:L3:columns');
console.log('PASS structural floor 3, signed levels, WBS, outline, partial slab and future work');

const ezafe=model('9011',{floors:3,ug:1},[
 {n:'ستون طبقه ۳',p:100},
 {n:'تیر طبقهٔ سوم',p:100},
 {n:'دال طبقهٔ سوم',p:40},
 {n:'ستون زیر زمین اول',p:100},
 {n:'ستون طبقه‌ی ۳',p:100}
]);
assert.equal(ezafe.unplaced.length,0);
assert.deepEqual(Array.from(ezafe.completed).sort(),[
 'm4:structure:B1:columns','m4:structure:L3:beams','m4:structure:L3:columns'
]);
assert.equal(ezafe.structure.find(r=>r.part==='floor-slab').progress,40);
assert.equal(ezafe.structure.find(r=>r.part==='floor-slab').name,'دال طبقهٔ سوم');
const second=model('9012',{floors:2,ug:0},[{n:'ستون طبقهٔ دوم',p:100}]);
assert.equal(second.completed.join(','),'m4:structure:L2:columns');
assert.equal(second.structure.map(r=>r.level).join(','),'L2');
console.log('PASS Persian ezafe, preserved original label, partial slab and independent project');
