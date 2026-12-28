// Private notebook. Only ciphertext leaves the page for storage. Never persist the unlock key.
(function(){
 'use strict';
 const encoder=new TextEncoder(),decoder=new TextDecoder();
 const bytes=n=>crypto.getRandomValues(new Uint8Array(n));
 const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)};
 const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک')
   .replace(/[۰-۹٠-٩]/g,d=>d.charCodeAt(0)&15).replace(/[\u064b-\u065fـ]/g,'')
   .replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 function links(text,projects,selected,explicit){
  const words=norm(text).split(' '),known=new Set(projects.map(p=>String(p.uid)));
  const ids=new Set([selected,explicit].filter(c=>c&&known.has(String(c))).map(String));
  const names=new Map();
  for(const p of projects)for(const label of [p.n,p.en]){
   const k=norm(label).replaceAll(' ','');
   if(k.length<2)continue;
   if(!names.has(k))names.set(k,new Set());
   names.get(k).add(String(p.uid))
  }
  for(let i=0;i<words.length;i++){
   if(known.has(words[i]))ids.add(words[i]);
   let part='',match,end=i;
   for(let j=i;j<words.length&&part.length<160;j++){
    part+=words[j];
    if(names.has(part)){match=names.get(part);end=j}
   }
   if(match?.size===1)ids.add([...match][0]);
   i=end
  }
  return [...ids]
 }
 async function notebook(owner){
  const hash=await crypto.subtle.digest('SHA-256',encoder.encode(owner));
  const name='msp-mine-'+[...new Uint8Array(hash).slice(0,12)].map(b=>b.toString(16).padStart(2,'0')).join('');
  let key,salt;
  const read=()=>VXRecords.read(name,owner);
  const params=iv=>({name:'AES-GCM',iv,additionalData:encoder.encode(owner)});
  async function decode(d){
   if(!key||!d||d.salt!==salt||d.v!==1)throw Error('Unlock this notebook again.');
   const raw=await crypto.subtle.decrypt(params(un64(d.iv)),key,un64(d.data));
   const a=JSON.parse(decoder.decode(raw));if(!Array.isArray(a))throw Error('Invalid notebook');return a
  }
  async function write(edit,create=false){
   const saved=await VXRecords.change(name,async d=>{
    if(create&&d)throw Error('Notebook already exists');
    const items=create?[]:await decode(d);
    edit(items);
    const iv=bytes(12),data=await crypto.subtle.encrypt(params(iv),key,encoder.encode(JSON.stringify(items)));
    return {v:1,salt,iv:b64(iv),data:b64(new Uint8Array(data))}
   },owner);
   return decode(saved)
  }
  return {owner,exists:async()=>!!await read(),list:async()=>decode(await read()),write,
   async unlock(pass,create){
    const d=await read();
    if(!!d===create)throw Error('Notebook changed. Reopen Mine.');
    salt=d?d.salt:b64(bytes(16));
    const k=await crypto.subtle.importKey('raw',encoder.encode(pass),'PBKDF2',false,['deriveKey']);
    key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:un64(salt),iterations:600000,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
    return d?decode(d):write(()=>{},true)
   }}
 }
 let session=null,seq=0,render=()=>{},draft='',unlocking;
 function lock(){session=null;draft='';seq++;document.getElementById('minePanel')?.replaceChildren()}
 function current(){if(session&&session.owner!==VXRecords.scope())lock();return session}
 function el(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n}
 function button(label,fn,cls='btn light'){const b=el('button',label,cls);b.type='button';b.onclick=fn;return b}
 async function unlock(){
  if(current())return session;
  if(unlocking)return unlocking;
  unlocking=(async()=>{
   const book=await notebook(VXRecords.scope()),create=!await book.exists();
   const dialog=el('dialog',null,'mineLock'),form=el('form');
   const pass=el('input'),repeat=el('input'),status=el('p',null,'mut');
   for(const input of [pass,repeat]){input.type='password';input.required=true;input.minLength=12;input.autocomplete=create?'new-password':'current-password'}
   pass.placeholder='Notebook passphrase';repeat.placeholder='Repeat passphrase';
   pass.setAttribute('aria-label',pass.placeholder);repeat.setAttribute('aria-label',repeat.placeholder);
   const submit=el('button',create?'Create notebook':'Unlock','btn dark');
   form.append(el('h2',create?'Set up Mine':'Unlock Mine'),el('p',create?'Use a separate passphrase of at least 12 characters. Keep it safe. It cannot be recovered.':'Use the same notebook passphrase on each device.'),pass);
   if(create)form.append(repeat);
   form.append(status,submit,button('Cancel',()=>dialog.close()));
   dialog.append(form);document.body.append(dialog);
   return new Promise((resolve,reject)=>{
    dialog.onclose=()=>{dialog.remove();if(session===book)resolve(book);else reject(Error('Notebook locked.'))};
    form.onsubmit=async e=>{
     e.preventDefault();if(submit.disabled)return;
     if(create&&pass.value!==repeat.value){status.textContent='Passphrases do not match.';return}
     submit.disabled=true;
     try{
      await book.unlock(pass.value,create);
      if(!dialog.open||book.owner!==VXRecords.scope())return;
      session=book;dialog.close()
     }catch(e){status.textContent=create?'Creation not confirmed. Reopen Mine.':'Check your passphrase and connection.'}
     finally{submit.disabled=false}
    };
    dialog.showModal()
   })
  })();
  try{return await unlocking}finally{unlocking=null}
 }
 function projects(){return VX_PD.all().filter(p=>!p.deleted&&!p.arch)}
 function build(it,code){
  const a=String(it.a||'').trim(),t=String(it.t||''),q=String(it.q||'');
  if(!a||a.length>20000)throw Error('Enter a note of 1 to 20,000 characters.');
  return {id:crypto.randomUUID(),ts:Date.now(),a,t,q,codes:links([t,q,a].join(' '),projects(),code,it.p)}
 }
 async function add(it){
  const owner=VXRecords.scope(),code=VX_PD.sel(),book=await unlock();
  if(book.owner!==owner)throw Error('Account changed.');
  const item=build(it,code);
  await book.write(items=>items.unshift(item));render();
  return item
 }
 const format=ts=>new Intl.DateTimeFormat(window.VX_CAL==='greg'?'en-GB':'fa-IR-u-ca-persian-nu-latn',
  {dateStyle:'short',timeStyle:'medium',timeZone:'Asia/Tehran',hourCycle:'h23'}).format(ts);
 function mount(host){
  const code=VX_PD.sel(),area=el('textarea'),status=el('p',null,'mut'),list=el('div'),tools=el('div',null,'mineTools');
  host.id='minePanel';host.className='card minePanel';status.role='status';
  area.dir='auto';area.maxLength=20000;area.rows=4;area.placeholder='Write a note. Mention project names or codes to link them.';area.setAttribute('aria-label','Note');
  area.value=draft;area.oninput=()=>{draft=area.value;hint()};
  const info=el('small',null,'mut');
  function hint(){
   const ps=projects(),ids=links(area.value,ps,code);
   info.textContent=ids.length?'Linked projects · '+ps.filter(p=>ids.includes(p.uid)).map(p=>p.n+' ('+p.uid+')').join(' · '):'General note · All projects'
  }
  async function run(fn){
   if(tools.inert)return;
   tools.inert=true;status.textContent='Working…';
   try{await fn();status.textContent='Confirmed on server';await refresh()}
   catch(e){status.textContent='Not confirmed. Check the connection or unlock Mine and retry.'}
   finally{tools.inert=false}
  }
  async function answer(q){
   if(!window.VXAI?.ask)throw Error('AI unavailable');
   const reply=String(await VXAI.ask(q,'Write a concise answer for a project notebook. Do not execute actions.')).replace(/\x60{3}action[\s\S]*?\x60{3}/g,'').trim();
   if(!reply)throw Error('Empty answer');return reply
  }
  function save(ai){
   const q=area.value.trim();if(!q){area.focus();return}
   run(async()=>{
    const book=await unlock();
    const item=build(ai?{t:q.slice(0,90),q,a:await answer(q)}:{a:q},code);
    await book.write(items=>items.unshift(item));
    if(area.value.trim()===q){draft=area.value='';hint()}
   })
  }
  const title=el('h2'),toggle=button('Unlock',()=>run(async()=>{if(current()){lock();mount(host)}else await unlock()}));
  tools.append(button('Save note',()=>save(false),'btn dark'),button('Ask AI and save',()=>save(true)),button('Reload',()=>run(refresh)),toggle);
  host.replaceChildren(title,area,info,tools,status,list);
  async function refresh(){
   if(!host.isConnected)return;
   const ticket=++seq,ps=projects(),book=current();hint();
   title.textContent='Mine · '+(ps.find(p=>p.uid===code)?.n||code||'All projects');
   toggle.textContent=book?'Lock':'Unlock';
   if(!book){list.textContent='Unlock to read your notes. Times are shown in Tehran time.';return}
   const items=await book.list();
   if(!host.isConnected||ticket!==seq||book!==current())return;
   list.replaceChildren();
   for(const it of items.filter(it=>!code||it.codes.includes(code))){
    const row=el('article'),body=el('div',it.a,'mineBody'),bar=el('div',null,'mineTools');
    body.dir='auto';
    bar.append(el('time',format(it.ts)+' · Tehran'),el('small',ps.filter(p=>it.codes.includes(p.uid)).map(p=>p.n).join(' · '),'mut'));
    if(it.q)bar.append(button('Refresh answer',()=>run(async()=>{
      const a=await answer(it.q);
      await book.write(items=>{const x=items.find(n=>n.id===it.id);if(!x||x.a!==it.a)throw Error('Changed');x.a=a;x.updated=Date.now();x.codes=[...new Set([...x.codes,...links(a,ps)])]})
    })));
    bar.append(button('Delete',()=>{if(confirm('Delete this note from every linked project?'))run(()=>book.write(items=>{
     const i=items.findIndex(n=>n.id===it.id);if(i<0||items[i].a!==it.a)throw Error('Changed');items.splice(i,1)
    }))}));
    row.append(bar);if(it.t)row.append(el('strong',it.t));row.append(body);list.append(row)
   }
   if(!list.children.length)list.textContent='No notes yet for this selection.'
  }
  render=()=>refresh().catch(()=>{status.textContent='Cannot read notes from the server.'});render()
 }
 window.VXNotebook={mount,add,refresh:()=>render()};
 window.addEventListener('storage',e=>{if(e.key==='vxSess'||e.key===null)lock()});
 window.addEventListener('pagehide',lock);
})();
