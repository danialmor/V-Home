/* Only the real same-origin Hub may provide invite onboarding. No static demo fallback. */
(function () {
  'use strict';
  var panel = window.TSP;
  if (!panel) return;
  var enabled = false, $ = panel.$;
  var onHub = !/github\.io$/i.test(location.hostname) && !(window.VX_AUTH && VX_AUTH.STATIC)
    && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname));
  if (!onHub || new URLSearchParams(location.search).get('demo') === '1') return;
  function plainError(e) {
    return e && e.message === 'invite-invalid' ? 'This invite is invalid, expired or already used. Ask your subscription administrator for a new code.' : panel.emsg(e);
  }
  function textButton(text, handler) {
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn';
    btn.textContent = text; btn.onclick = handler; return btn;
  }
  function clearSecret() {
    var form = $('#inviteRedeem'); if (form) form.reset();
    var el = $('#inviteSecret');
    if (el) { el.value = ''; el.remove(); }
  }
  document.getElementById('dlg').addEventListener('close', clearSecret);
  // No URL parameter or storage: codes are manually entered from the received message.
  function redeemForm() {
    panel.openDlg('<form id="inviteRedeem" autocomplete="off"><h2>Join with an invite code</h2><p class="sub">Create your own account for the subscription that invited you.</p>' +
      '<label class="f">Invite code<input name="invite" class="ltr" type="password" maxlength="43" autocomplete="off" autocapitalize="off" spellcheck="false" required translate="no"></label>' +
      '<label class="f">Full name<input name="name" maxlength="80" autocomplete="name" required></label>' +
      '<label class="f">Choose username<input name="username" class="ltr" autocomplete="username" autocapitalize="off" spellcheck="false" minlength="2" maxlength="24" pattern="[A-Za-z0-9_.-]+" required></label>' +
      '<label class="f">Choose password<input name="password" class="ltr" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>' +
      '<label class="f">Confirm password<input name="confirm" class="ltr" type="password" autocomplete="new-password" minlength="8" maxlength="128" required></label>' +
      '<div class="err" role="alert"></div><div class="row"><button class="btn p" type="submit">Join subscription</button><button type="button" class="btn" data-close>Back to sign in</button></div></form>', function (f) {
      f.onsubmit = function (e) {
        e.preventDefault();
        var err = f.querySelector('.err'), btn = f.querySelector('[type=submit]');
        if (f.password.value !== f.confirm.value) { err.textContent = 'Passwords do not match.'; return; }
        err.textContent = ''; btn.disabled = true;
        panel.api('POST', '/auth/invite/redeem', {code: f.invite.value.trim(), name: f.name.value.trim(), username: f.username.value.trim(), password: f.password.value, remember: false})
        .then(function (s) {
          if (!s.token || !s.tenant || !s.user || !['viewer', 'member'].includes(s.user.role)) throw new Error('invalid');
          panel.T = s.token;
          // Match the existing real-Hub session storage contract; no credential or invite is persisted.
          try { localStorage.setItem('hub.token', s.token); } catch (_) {}
          f.reset(); panel.closeDlg(); panel.enter(s);
        }).catch(function (x) { err.textContent = plainError(x); }).finally(function () { btn.disabled = false; });
      };
    });
  }
  function manage(path, maxLevels, levels, modules) {
    if (!enabled) return;
    var level = '';
    for (var n = maxLevels; n >= 1; n--) level += '<option value="' + n + '">' + n + ' · ' + panel.esc((levels || [])[n - 1] || 'Level ' + n) + '</option>';
    var mods = modules.map(function (slug) {
      return '<label class="check"><input type="checkbox" name="module" value="' + panel.esc(slug) + '"> ' + panel.esc(panel.modName(slug)) + '</label>';
    }).join('');
    panel.openDlg('<form id="inviteManage"><h2>Subscription invitations</h2><p class="sub">Create a one-time code valid for up to 24 hours. The recipient chooses their username and password. Share the code privately.</p>'+
      '<label class="f">User level<select name="level">' + level + '</select></label><div class="f">Allowed parts' + mods + '</div>'+
      '<label class="check"><input type="checkbox" name="readonly" checked> View only</label>'+
      '<div id="inviteList" role="status"></div><div class="err" role="alert"></div><div class="row"><button type="submit" class="btn p">Create invite code</button><button type="button" class="btn" data-close>Close</button></div></form>', function (f) {
      var err = $('.err', f) || f.querySelector('.err');
      var list = $('#inviteList');
      function load() {
        panel.api('GET', path).then(function (r) {
          list.replaceChildren();
          var now = Date.now() / 1000;
          var active = (r.invites || []).filter(function (x) { return !x.used_at && !x.revoked_at && x.expires > now; });
          var heading = document.createElement('p'); heading.textContent = 'Pending invites: ' + active.length; list.appendChild(heading);
          active.forEach(function (x) {
            var row = document.createElement('div'); row.className = 'row';
            var label = document.createElement('span'); label.textContent = '#' + x.id + ' · Level ' + x.level + ' · ' + (x.role === 'viewer' ? 'View only' : 'Member'); row.appendChild(label);
            row.appendChild(textButton('Revoke', function () {
              panel.api('DELETE', path + '/' + x.id).then(load).catch(function(e){err.textContent=plainError(e);});
            })); list.appendChild(row);
          });
        }).catch(function (e) { list.textContent = plainError(e); });
      }
      load();
      f.onsubmit = function (e) {
        e.preventDefault();
        var chosen = Array.from(f.querySelectorAll('input[name=module]:checked')).map(function(x){return x.value;});
        if (!chosen.length) { err.textContent = 'Select at least one part.'; return; }
        var btn = f.querySelector('[type=submit]'); btn.disabled = true; err.textContent = '';
        panel.api('POST', path, {level: Number(f.level.value), mods: chosen, readonly: f.readonly.checked, home: chosen[0]}).then(function (r) {
          // A code is returned once and never stored in the browser or written into a URL.
          f.reset();
          var dlg = $('#dlg'); dlg.replaceChildren();
          var title = document.createElement('h2'); title.textContent = 'Invite created'; dlg.appendChild(title);
          var info = document.createElement('p'); info.textContent = 'Share this code privately. It can be used once. Sign-in address: ' + new URL('./', location.href).href; dlg.appendChild(info);
          var input = document.createElement('input'); input.id = 'inviteSecret'; input.className = 'ltr'; input.readOnly = true; input.type = 'password'; input.value = r.code; input.setAttribute('translate', 'no'); input.setAttribute('aria-label', 'One-time invite code'); dlg.appendChild(input);
          var status = document.createElement('p'); status.setAttribute('role','status');
          dlg.appendChild(textButton('Copy code', function () {
            if (navigator.clipboard) navigator.clipboard.writeText(input.value).then(function(){status.textContent='Copied. Share only with the intended recipient.';}).catch(function(){input.type='text';input.select();status.textContent='Copy the selected code manually.';});
            else {input.type='text';input.select();}
          }));
          dlg.appendChild(status);
          dlg.appendChild(textButton('Done', function () {clearSecret(); panel.closeDlg();}));
        }).catch(function(x){err.textContent=plainError(x);}).finally(function(){btn.disabled=false;});
      };
    });
  }
  // Existing login is unchanged. Buttons are inserted only after the actual backend advertises the feature.
  function mountManagement() {
    if (!enabled) return;
    var ownerButton = $('#nu'), tenantButton = $('#tnU');
    if (ownerButton && !$('#inviteOwner') && panel.S && panel.S.user.role === 'owner') {
      var b = textButton('Invite user', function () {
        panel.api('GET', '/panel/overview').then(function(o) {manage('/panel/invites', o.sub.max_levels, o.tenant.levels, o.modules.map(function(m){return m.slug;}));}).catch(function(x){panel.toast(plainError(x));});
      });
      b.id = 'inviteOwner'; ownerButton.insertAdjacentElement('afterend', b);
    }
    if (tenantButton && !$('#inviteAdmin') && panel.isAdmin()) {
      var id = tenantButton.getAttribute('data-invite-tenant');
      if (!id) return;
      var a = textButton('Invite user', function () {
        panel.api('GET', '/admin/tenants/' + id).then(function(r) {var s=r.subs[0];manage('/admin/tenants/' + id + '/invites', s.max_levels, r.tenant.levels, s.modules);}).catch(function(x){panel.toast(plainError(x));});
      });
      a.id='inviteAdmin'; tenantButton.insertAdjacentElement('afterend', a);
    }
  }
  panel.api('GET', '/health').then(function (health) {
    if (!health || health.invite_onboarding !== true) return;
    enabled = true;
    var login = $('#lf'), before = $('#suOpen');
    if (login && before) { var b = textButton('Join with an invite code', redeemForm); b.id = 'inviteOpen'; login.insertBefore(b,before); }
    mountManagement();
    new MutationObserver(mountManagement).observe(document.body,{childList:true,subtree:true});
  }).catch(function () {});
})();
