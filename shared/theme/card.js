/* VX-048 · shared V-Theme picker */
(function () {
  if (window.VXTHEMECARD) return;
  const LAB = 'https://danialmor.github.io/V-Theme/', origin = new URL(LAB).origin;
  const el = document.documentElement;
  let box, frame;
  const side = () => el.dataset.theme === 'dark' ? 'dark' : 'light';
  function mark() {
    if (!box || !box.open) return;
    const mode = side(), id = window.VXTHEME?.get()[mode], original = id === 'vertex';
    const name = original ? 'VERTEX original' : (window.Theme?.get(id)?.name || id || 'Loading…');
    box.querySelector('[data-ms]').textContent = name;
    box.querySelector('[data-orig]').setAttribute('aria-pressed',String(original));
    box.querySelectorAll('[data-m]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.m === mode)));
    if (id && !original) frame.contentWindow?.postMessage({type:'theme:sync',id},origin);
  }
  function change(mode) {
    el.dataset.theme = mode;
    try { localStorage.setItem('vx.theme',mode) } catch (_) {}
    window.dispatchEvent(new CustomEvent('vx-theme-mode',{detail:mode}));
    mark();
  }
  function build() {
    const st = document.createElement('style');
    st.textContent = `
#vxtc{position:fixed;inset:12px;box-sizing:border-box;margin:0;margin-inline-start:auto;width:min(720px,calc(100vw - 24px));height:calc(100% - 24px);max-height:none;max-width:none;padding:0;border-radius:22px;overflow:hidden;background:var(--t-surface,#fff);color:var(--t-ink,#18233a);border:1px solid var(--t-line-strong,#8693aa);box-shadow:0 20px 70px #0008,0 0 0 2px var(--t-accent-mid,#90a6c4),0 0 32px var(--t-accent-soft,#7593cc33)}
#vxtc[open]{display:flex;flex-direction:column}
#vxtc::backdrop{background:rgba(9,15,28,.38);-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}
#vxtc .vx-title,#vxtc .vx-actions{display:flex;align-items:center;gap:8px;padding:8px 14px;flex:none}
#vxtc .vx-title{font:600 16px/1.3 system-ui}
#vxtc [data-ms]{font:500 13px/1.4 system-ui;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:var(--t-soft,#475569)}
#vxtc .vx-actions{padding-top:0;flex-wrap:wrap;border-bottom:1px solid var(--t-line,#cbd5e1)}
#vxtc :is(button,a){display:inline-flex;align-items:center;justify-content:center;flex:none;box-sizing:border-box;min-height:42px;width:auto;height:auto;white-space:nowrap;padding:0 13px;margin:0;border:1px solid var(--t-line-strong,#cbd5e1);border-radius:14px;background:transparent;color:inherit;font:600 13px/1.2 system-ui;text-decoration:none;cursor:pointer;touch-action:manipulation}
#vxtc :is(button,a):hover{background:var(--t-accent-soft,#e7eefe)}
#vxtc button[aria-pressed=true]{background:var(--t-ink,#18233a);color:var(--t-bg,#fff)}
#vxtc button[data-x]{width:44px;height:44px;font-size:23px;margin-inline-start:auto}
#vxtc a{margin-inline-start:auto}
#vxtc iframe{display:block;flex:1 1 0;min-height:0;width:100%;border:0;background:inherit}
@media(max-width:500px){#vxtc .vx-actions{display:grid;grid-template-columns:1fr 1fr;gap:5px;padding:0 8px 8px}#vxtc .vx-actions :is(a,button){width:100%;margin:0;padding:0 4px;font-size:12px}}
`;
    document.head.appendChild(st);
    box = document.createElement('dialog');
    box.id = 'vxtc';
    box.setAttribute('aria-label','Themes');
    box.innerHTML = '<div class="vx-title">Themes <span data-ms role="status"></span><button type="button" data-x aria-label="Close" autofocus>×</button></div><div class="vx-actions"><button type="button" data-orig>VERTEX original</button><button type="button" data-m="light">Light</button><button type="button" data-m="dark">Dark</button><a href="'+LAB+'" target="_blank" rel="noopener">Open full page ↗</a></div><iframe title="Theme project"></iframe>';
    document.body.appendChild(box);
    frame = box.querySelector('iframe');
    frame.addEventListener('load',mark);
    frame.src = LAB + '?embed=vertex&v=1.3.1';
    box.addEventListener('click',e=>{
      if (e.target===box) {
        const r=box.getBoundingClientRect();
        if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) close();
        return;
      }
      const b=e.target.closest('button');
      if(!b)return;
      if(b.hasAttribute('data-x'))return close();
      if(b.hasAttribute('data-orig')) window.VXTHEME?.set(side(),'vertex');
      if(b.dataset.m) change(b.dataset.m);
      mark();
    });
    new MutationObserver(mark).observe(el,{attributes:true,attributeFilter:['data-vxt']});
  }
  function open(){if(!box)build();if(!box.open)box.showModal();mark()}
  function close(){if(box?.open)box.close()}
  addEventListener('message',e=>{
    if(!box?.open || e.origin!==origin || e.source!==frame.contentWindow)return;
    const m=e.data;
    if(m?.type!=='theme:use'||typeof m.id!=='string'||!m.id||m.id==='__preview'||!['light','dark'].includes(m.mode))return;
    window.VXTHEME?.set(m.mode,m.id);
    change(m.mode);
  });
  document.addEventListener('click',e=>{
    if(!e.target.closest?.('[data-vxthemecard]'))return;
    e.preventDefault();e.stopImmediatePropagation();open();
  },true);
  window.VXTHEMECARD={open,close};
})();
