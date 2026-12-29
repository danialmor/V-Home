/* VERTEX · Theme bridge (VX-040). Connects the owner's Theme project (github.com/danialmor/V-Theme, served at danialmor.github.io/V-Theme/v1)
   to every VERTEX page. Choice is per browser: localStorage vxThemeRepo = {light:'ice'|…|'', dark:'aurora'|…|''}; empty = VERTEX's own look.
   VERTEX keeps its own light/dark switch (html[data-theme]); the bridge tells the Theme engine which side to paint (Theme.setDark).
   The adapter (shared/theme/adapter.css) maps the Theme tokens (--t-*) onto VERTEX tokens only while html[data-vxt] is set. */
(function () {
  if (window.VXTHEME) return;
  var BASE = 'https://danialmor.github.io/V-Theme/v1/', me = document.currentScript, ROOT = me ? new URL('../../', me.src).href : '/';
  var LIGHT = [['ice', 'Ice'], ['candy', 'Candy'], ['cacao', 'Cacao'], ['lagoon', 'Lagoon']], DARK = [['obsidian', 'Obsidian (pure black)'], ['onyx', 'Onyx (pure black, violet)'], ['aurora', 'Aurora'], ['midnight', 'Midnight plum']];
  var get = function () { var d = { light: 'ice', dark: 'obsidian' }; try { var x = JSON.parse(localStorage.getItem('vxThemeRepo') || 'null'); if (x && typeof x === 'object') { if (!x.light) x.light = d.light; if (!x.dark) x.dark = d.dark; return x } } catch (e) { } return d };
  var cfg = get(), el = document.documentElement, ready = null;
  var isDark = function () { return el.getAttribute('data-theme') === 'dark' };
  var on = function () { var id = isDark() ? cfg.dark : cfg.light; return !!id && id !== 'vertex' };   /* 'vertex' = VERTEX's own original look, chosen on purpose */
  function stylesheet(url) {
    return new Promise(function (resolve, reject) {
      var link = document.createElement('link');
      link.rel = 'stylesheet'; link.href = url;
      link.onload = resolve; link.onerror = reject;
      document.head.appendChild(link);
    });
  }
  function load() {
    if (!ready) ready = Promise.all([
      stylesheet(BASE + 'theme.css'),
      stylesheet(BASE + 'adapters/vertex.css').catch(function () {
        return stylesheet(ROOT + 'shared/theme/adapter.css?v=3');
      }),
      new Promise(function (resolve, reject) {
        var script = document.createElement('script');
        script.src = BASE + 'theme.js';
        script.onload = function () { resolve(window.Theme) };
        script.onerror = reject;
        document.head.appendChild(script);
      })
    ]);
    return ready;
  }
  function reset() { el.removeAttribute('data-vxt'); el.classList.remove('vxt-wait') }
  function sync() {
    if (!on()) return reset();
    load().then(function (assets) {
      if (!on()) return reset();
      var T = assets[2], dark = isDark(), id = dark ? cfg.dark : cfg.light;
      if (!sync.inited) { T.init(); sync.inited = true }
      var theme = T.get(id);
      // A custom palette can be created or edited in the picker after init.
      if (!theme || !theme.builtin) {
        try {
          var saved = JSON.parse(localStorage.getItem('theme.v1') || '{}');
          theme = (saved.custom || []).find(function (item) { return item.id === id }) || theme;
        } catch (e) { }
      }
      if (!theme || theme.mode !== (dark ? 'dark' : 'light')) return reset();
      // Paint without overwriting the independent Theme Lab preferences.
      T.setDark(dark);
      T.preview(theme);
      el.setAttribute('data-vxt', id);
      requestAnimationFrame(function () { el.classList.remove('vxt-wait') });
    }).catch(function (error) {
      ready = null; reset(); console.warn('V-Theme unavailable', error);
    });
  }
  new MutationObserver(sync).observe(el, { attributes: true, attributeFilter: ['data-theme'] });
  window.VXTHEME = {
    LIGHT: LIGHT, DARK: DARK, get: get,
    set: function (side, id) { cfg = get(); cfg[side] = id || (side === 'dark' ? 'obsidian' : 'ice'); try { localStorage.setItem('vxThemeRepo', JSON.stringify(cfg)) } catch (e) { } sync(); try { window.dispatchEvent(new CustomEvent('vx-theme', { detail: cfg })) } catch (e) { } },
    lab: 'https://danialmor.github.io/V-Theme/'
  };
  addEventListener('storage', function (e) { if (e.key === 'vxThemeRepo') { cfg = get(); sync() } });
  sync();
})();
