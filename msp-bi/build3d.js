/* MSP-BI schedule projection for the shared Construction X-Ray renderer. */
(function () {
  'use strict';
  var MAP = [
    ['excavation', /گودبرداری|خاکبرداری|خاک برداری|excavat|earthwork/i],
    ['retention', /نیلینگ|انکر|سازه نگهبان|مهار|دیوار حائل|شمع|nailing|anchor|shoring|retention|piling/i],
    ['foundation', /فونداسیون|پی |بتن مگر|مگر|رادیه|foundation|footing|raft|lean concrete/i],
    ['fireTank', /مخزن آتش|پمپ آتش|منبع آتش|fire tank|fire pump/i],
    ['frame', /اسکلت|ستون|سقف|دال|تیر|بتن ?ریزی|قالب ?بندی|آرماتور|دیوار برشی|column|slab|beam|concrete|formwork|rebar|shear wall|frame/i],
    ['foamConcrete', /فوم ?بتن|بتن سبک|foam concrete|lightweight concrete/i],
    ['frames', /چهارچوب|چارچوب|نعل ?درگاه|door frame|window frame/i],
    ['masonry', /بنایی|دیوارچینی|دیوار چینی|تیغه|بلوک|آجر|سفت ?کاری|masonry|block|brick|partition/i],
    ['roughPlaster', /گچ و خاک|کاهگل|زبره|rough plaster|scratch coat/i],
    ['waterproofPlaster', /اندود زیر عایق|plaster under waterproof/i],
    ['wallWaterproof', /عایق ?کاری دیوار|عایق دیوار|wall waterproof/i],
    ['floorWaterproof', /عایق ?کاری کف|عایق کف|ایزوگام|floor waterproof|membrane/i],
    ['tilePlaster', /اندود زیر کاشی|plaster under tile/i],
    ['wallTile', /کاشی|wall tile/i],
    ['ceramic', /سرامیک|کف ?پوش|پارکت|ceramic|floor tile|flooring/i],
    ['whitePlaster', /گچ سفید|سفیدکاری|white plaster|finish plaster|تراز|شمشه/i],
    ['ceiling', /سقف کاذب|کناف|دکوراتیو|ceiling|drywall/i],
    ['stone', /سنگ ?کاری|سنگ کف|سنگ پله|stone/i],
    ['paint', /رنگ|نقاشی|paint/i],
    ['security', /دوربین|نظارت تصویری|دزدگیر|اعلام حریق|cctv|security|alarm|access control/i],
    ['electrical3', /نصب کلید|پریز|چراغ|تابلو|راه ?اندازی برق|electrical final|switch|socket|luminaire|panel/i],
    ['electrical2', /سیم ?کشی|کابل ?کشی|wiring|cabling/i],
    ['electrical1', /لوله ?گذاری برق|قوطی|داکت برق|برق|electric|conduit/i],
    ['mechanical3', /نصب نهایی|شیرآلات|رادیات|فن ?کویل|پکیج|هواساز|چیلر|موتورخانه|تست پنج لایه|mechanical final|fixture|fan ?coil|radiator|boiler|chiller/i],
    ['mechanical2', /کلکتور|رایزر|اسپرینکلر|کانال|riser|sprinkler|duct/i],
    ['mechanical1', /لوله|سرمایش|گرمایش|آب ?رسانی|فاضلاب|شیار ?زنی|مکانیک|تاسیسات|تأسیسات|plumb|pipe|hvac|mechanical|drain/i],
    ['northFacade', /نمای شمال|north facade/i], ['southFacade', /نمای جنوب|south facade/i], ['eastFacade', /نمای شرق|east facade/i], ['westFacade', /نمای غرب|west facade/i],
    ['roofGarden', /روف ?گاردن|بام سبز|roof garden|green roof/i],
    ['elevator', /آسانسور|elevator|lift/i],
    ['stairs', /راه ?پله|stair/i],
    ['lobby', /لابی|lobby/i],
    ['landscape', /محوطه|فضای سبز|landscap|courtyard/i],
    ['basementFinish', /پارکینگ|basement finish|parking/i],
    ['doorsWindows', /نصب درب|درب|پنجره|door|window/i],
    ['skirting', /قرنیز|skirting/i],
    ['decor', /دکور|مبلمان|کابینت|تجهیز|تحویل|decor|furnit|cabinet|handover/i]
  ];
  var FAC = /نما|کرتین|cladding|facade|façade|curtain/i;
  var NUM = { '۰': 0, '۱': 1, '۲': 2, '۳': 3, '۴': 4, '۵': 5, '۶': 6, '۷': 7, '۸': 8, '۹': 9, '٠': 0, '١': 1, '٢': 2, '٣': 3, '٤': 4, '٥': 5, '٦': 6, '٧': 7, '٨': 8, '٩': 9 };
  function en(s) { return String(s || '').replace(/[۰-۹٠-٩]/g, function (d) { return NUM[d] }) }
  function floorOf(n) {
    n = en(n); var m;
    if ((m = /(?:زیرزمین|منفی|basement|\bB)\s*-?\s*(\d+)/i.exec(n))) return -(+m[1]);
    if (/زیرزمین|basement/i.test(n)) return -1;
    if (/همکف|ground/i.test(n)) return 0;
    if ((m = /(?:طبقه|floor|level|\bL)\s*(-?\d+)/i.exec(n))) return +m[1];
    return null;
  }
  function keyOf(n) { for (var i = 0; i < MAP.length; i++) if (MAP[i][1].test(n)) return MAP[i][0]; if (FAC.test(n)) return '*facade'; return null }
  // Convert schedule leaves into Model 04 components. Ambiguous level-specific work
  // is reported, never repeated on all floors. An incomplete task cannot close a group.
  const trades = {
    frame:'structure', roughPlaster:'rough', foamConcrete:'foam', wallTile:'tiles',
    whitePlaster:'gypsum', ceiling:'knauf', elevator:'lift', roofGarden:'roof',
    landscape:'yard', basementFinish:'parking', doorsWindows:'doors',
    mechanical1:'mech',mechanical2:'mech',mechanical3:'mech',
    electrical1:'elec',electrical2:'elec',electrical3:'elec',
    northFacade:'facade',southFacade:'facade',eastFacade:'facade',westFacade:'facade','*facade':'facade'
  };
  function level(n){
    n=en(n).replace(/زیر\s+زمین/g,'زیرزمین').replace(/−/g,'-');
    const words='صفر اول دوم سوم چهارم پنجم ششم هفتم هشتم نهم دهم یازدهم دوازدهم سیزدهم چهاردهم پانزدهم شانزدهم هفدهم هجدهم نوزدهم بیستم'.split(' ');
    const cardinal='صفر یک دو سه چهار پنج شش هفت هشت نه ده یازده دوازده سیزده چهارده پانزده شانزده هفده هجده نوزده بیست'.split(' ');
    n=n.replace(/طبقه(?:\u0654|[‌ ]*ی)(?=\s)/g,'طبقه').replace(/([+-])\s+(?=\d)/g,'$1')
      .replace(new RegExp('(طبقه|زیرزمین|منفی|تراز|سقف|ستون)\\s*('+words.concat(cardinal).join('|')+')(?![آ-ی])','g'),(all,k,w)=>{
        const i=Math.max(words.indexOf(w),cardinal.indexOf(w));
        return i<0?all:k+' '+i;
      });
    if(/زیرزمین|منفی|basement/i.test(n))return floorOf(n);
    if(/پیلوت|همکف|ground floor/i.test(n))return 0;
    const m=/(?:طبقه|تراز|level|floor|\bL)\s*([+-]?\d+)(?![\d.٫])|\b(\d+)(?:st|nd|rd|th) floor/i.exec(n);
    if(m)return +(m[1]||m[2]);
    const structural=/(?:سقف|ستون|اسکلت|دال|slab|columns?|frame)\s*([+-]?\d+)(?=\s|$|[)،])/i.exec(n);
    if(structural)return +structural[1];
    const signed=/(?:^|\s|\()([+-]\d+)(?=\s|$|[)،])/.exec(n);
    return signed?+signed[1]:/\bB\s*\d+/i.test(n)?floorOf(n):null;
  }
  function packageOf(n){
    if(/تجهیز کارگاه|site mobili[zs]ation/i.test(n))return null;
    if(/فوم ?بتن|foam concrete/i.test(n))return 'foam';
    if(/سقف کاذب|کناف|false ceiling|drywall/i.test(n))return 'knauf';
    if(/چهارچوب|چارچوب|door frame|window frame/i.test(n))return 'frames';
    if(FAC.test(n)&&!/نمایش/.test(n))return 'facade';
    const k=keyOf(n);
    return trades[k]||k;
  }
  function part(kind,n){
    if(kind==='structure'){
      const matches=[[/ستون|column/i,'columns'],[/تیر(?!چه)|beam/i,'beams'],[/سقف|دال|slab/i,'floor-slab']].filter(pair=>pair[0].test(n));
      if(matches.length===1)return matches[0][1];
    }
    if(kind==='foundation'&&/مگر|blinding/i.test(n))return 'blinding-concrete';
    if(kind==='retention'&&/انکر|anchor/i.test(n))return 'anchors-and-wales';
    return '*';
  }
  function project(code,info,tasks){
    const leaves=[],parents=new Map(),unplaced=[],groups=new Map(),structure=[];
    const text=t=>en(t.n).replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\s]+/g,' ').trim();
    const wbs=t=>en(String(t?.w??'')).trim().replace(/\s*\.\s*/g,'.');
    const branches=new Set();
    for(const t of tasks){
      let key=wbs(t);
      while(key.includes('.')){key=key.slice(0,key.lastIndexOf('.'));branches.add(key)}
    }
    const summary=t=>t.sum||branches.has(wbs(t));
    for(const t of tasks)if(t&&summary(t)&&wbs(t))parents.set(wbs(t),text(t));
    const stack=[];
    for(const t of tasks){
      if(!t||!t.n)continue;
      const depth=Number(t.lv??t.d);
      while(stack.length&&(!Number.isFinite(depth)||stack.at(-1).depth>=depth))stack.pop();
      if(summary(t)){if(Number.isFinite(depth))stack.push({depth,n:text(t)});continue}
      const names=[text(t)],path=wbs(t).split('.');
      while(path.length>1){path.pop();const n=parents.get(path.join('.'));if(n)names.push(n)}
      if(!wbs(t))names.push(...stack.slice().reverse().map(x=>x.n));
      const f=names.map(level).find(x=>x!=null);
      const kind=names.map(packageOf).find(Boolean);
      const component=kind==='structure'?names.map(n=>part(kind,n)).find(k=>k!=='*')||'*':part(kind,names[0]);
      const value=Number(en(String(t.p??0)).replace(/[٪%]/g,'').replace('٫','.'));
      const progress=Number.isFinite(value)?Math.min(100,Math.max(0,value)):0;
      leaves.push({name:t.n,w:wbs(t),f,kind,part:component,progress,done:progress===100});
    }
    const known=leaves.map(t=>t.f).filter(Number.isInteger);
    const number=v=>v==null||String(v).trim()===''?null:Number(en(String(v)));
    const upper=number(info.floors),below=number(info.ug);
    const floors=upper??known.reduce((a,b)=>Math.max(a,b),0);
    const basements=Math.abs(below??known.reduce((a,b)=>Math.min(a,b),0));
    if((upper==null&&!known.some(f=>f>=0))||!Number.isInteger(floors)||floors<0||floors>30||
       !Number.isInteger(basements)||basements>10)return {error:'Check Project Data. Enter 0–30 upper floors and 0–10 basements.'};
    for(const t of leaves){
      const site=['excavation','foundation','retention','roof','yard'].includes(t.kind);
      let f=t.f;
      if(f==null&&t.kind==='parking'&&basements===1)f=-1;
      if(f==null&&!floors&&!basements)f=0;
      if(!t.kind||['lobby','security','fireTank','skirting','waterproofPlaster','wallWaterproof','floorWaterproof','tilePlaster'].includes(t.kind)||
         (!site&&(f==null||f>floors||f< -basements))||(t.kind==='parking'&&f>=0)||(t.kind==='retention'&&!basements)||(t.kind==='facade'&&f<0)){
        unplaced.push(t.name);continue;
      }
      const id=t.kind+':'+(site?'':(f<0?'B'+(-f):f?'L'+f:'G')+':');
      if(t.kind==='structure')structure.push({level:id.split(':')[1],name:t.name,w:t.w,progress:t.progress,part:t.part});
      if(!groups.has(id))groups.set(id,[]);
      groups.get(id).push(t);
    }
    const completed=[];
    for(const [id,rows] of groups){
      if(rows.every(t=>t.done)&&rows.some(t=>t.part==='*'))completed.push(id+(id.split(':').length===2?'*:':'')+'*');
      else for(const p of new Set(rows.map(t=>t.part))){
        if(p!=='*'&&rows.filter(t=>t.part===p).every(t=>t.done))completed.push('m4:'+id+p);
      }
    }
    return {code,name:info.name||code,floors,basements,completed,structure,unplaced,total:leaves.length,inferred:upper==null||below==null};
  }

  function applyTheme(frame){
    const d=frame.contentDocument;if(!d?.body)return;
    const cs=getComputedStyle(document.documentElement),body=getComputedStyle(document.body);
    const token=(key,fallback)=>cs.getPropertyValue('--'+key).trim()||fallback;
    const ink=token('ink',body.color),muted=token('muted',ink),panel=token('glass2',token('card','transparent'));
    const vars={text:ink,muted,panel,line:token('line','#8884'),bg:'transparent',gold:ink,cyan:ink,
      'host-font':body.fontFamily,'host-radius':token('r-l','18px'),'host-ink':ink,'host-muted':muted,
      'host-panel':panel,'host-active':ink,'host-on':token('bg1','#fff'),'host-control':token('glass',panel)};
    for(const [k,v] of Object.entries(vars))d.body.style.setProperty('--'+k,v,'important');
    d.documentElement.style.colorScheme=document.documentElement.dataset.theme==='dark'?'dark':'light';
  }
  let dispose=()=>{};
  function ui(el){
    dispose();
    const src=window.VX3D_SRC, list=src.list();
    const code=src.code()||(list.length===1?list[0].c:'');
    const selection=list.find(x=>x.c===code);
    el.innerHTML='<div class="x3d"><div class="xbar"><select aria-label="3D project"></select><span role="status"></span></div></div>';
    const root=el.firstChild,bar=root.firstChild,pick=bar.firstChild,status=bar.lastChild;
    if(!document.getElementById('vx3dCss')){
      const style=document.createElement('style');style.id='vx3dCss';
      style.textContent='.x3d{display:flex;flex-direction:column;height:100%;min-height:440px;gap:8px;padding:4px 8px;box-sizing:border-box}.x3d .xbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:12px;color:var(--muted)}.x3d select{max-width:100%;padding:7px 12px;color:var(--ink);background:var(--glass2);border:1px solid var(--line);border-radius:18px;font:inherit}.x3d option{background:var(--bg1)}.x3d iframe{border:0;width:100%;flex:1;min-height:340px;display:block;border-radius:var(--r-l,18px)}.x3d details{max-height:140px;overflow:auto;font-size:12px}.x3d summary{cursor:pointer}';
      document.head.appendChild(style);
    }
    pick.add(new Option('Select project',''));pick.options[0].disabled=true;
    for(const item of list)pick.add(new Option(item.c+' · '+item.n,item.c));
    pick.value=selection?code:'';pick.disabled=list.length<=1;
    pick.onchange=()=>{if(src.list().some(x=>x.c===pick.value))src.set(pick.value)};
    if(!selection){status.textContent=list.length?'Select a project to view its 3D model.':'No accessible projects.';return}
    const data=project(code,selection,src.tasks(code));
    if(data.error){status.textContent=data.error;return}
    if(data.unplaced.length){
      const details=document.createElement('details'),summary=document.createElement('summary');
      summary.textContent=data.unplaced.length+' activities without a matching component or floor';
      details.append(summary);
      for(const name of data.unplaced){const line=document.createElement('div');line.textContent=name;details.append(line)}
      root.append(details);
    }
    status.textContent='Loading 3D model…';
    const frame=document.createElement('iframe');
    frame.title='Construction X-Ray · '+code;
    frame.referrerPolicy='no-referrer';
    frame.src='/VERTEX-Configurable-Construction/?embed=msp-bi&build='+Date.now();
    const observer=new MutationObserver(()=>{if(frame.isConnected)applyTheme(frame);else dispose()});
    const fail=()=>{status.textContent='3D model unavailable. Reopen this tab to retry.'};
    const timeout=setTimeout(fail,25000);
    dispose=()=>{clearTimeout(timeout);observer.disconnect();frame.onload=null};
    frame.onload=()=>{
      clearTimeout(timeout);
      try{
        if(!frame.isConnected||!src.list().some(x=>x.c===code))return;
        const api=frame.contentWindow.VERTEXConstruction;
        applyTheme(frame);
        const result=api.showDashboardModel({code,name:selection.n,floors:data.floors,basements:data.basements,completed:data.completed,structure:data.structure});
        status.textContent=(data.inferred?'Estimated dimensions · ':'')+data.floors+' upper floors · '+data.basements+' basements · '+
          (data.total?result.mapped+' completed model components · '+(data.total-data.unplaced.length)+'/'+data.total+' activities matched':'No schedule. Use Preview finished to inspect the design.');
        observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','data-vxt','class','style']});
        observer.observe(document.body,{attributes:true,attributeFilter:['class','style']});
      }catch(e){fail()}
    };
    root.append(frame);
  }
  window.VX3D={ui,project,close:()=>dispose()};
})();
