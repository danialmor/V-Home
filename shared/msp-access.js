// One project visibility rule for the login, the dashboard and the administrator preview.
(function () {
  'use strict';
  var rights = ['upload','files','aiplan','progress','delays','answer','manage','map','all'];
  // Existing custom deputy title IDs, scoped to their company. Display names never grant access.
  var deputies = new Set(['tmxbh46h9','tmxbh4gi5','tmxbh4zp9','tmxbh58ke']);
  function executive(tc, id) {
    return id==='director' || id==='deputy' || (String(tc).toLowerCase()==='t002' && deputies.has(id));
  }
  function evaluate(tc, role, assignments, owner) {
    var id=role&&role.id, full=owner===true || id==='dadmin';
    var codes=Array.from(new Set((Array.isArray(assignments)?assignments:[])
      .filter(function(v){return typeof v==='number'||typeof v==='string'})
      .map(function(v){return String(v).trim().replace(/[۰-۹٠-٩]/g,function(d){return d.charCodeAt(0)&15})})
      .filter(function(c){return /^\d{3,6}$/.test(c)})));
    var valid=!!(tc && id && Array.isArray(role.perms) && String(role.name||'').trim());
    var auto=!!(valid && executive(tc,id));
    var denied=!full && (!valid || (!auto&&!codes.length));
    var perms=full?rights.slice():denied?[]:rights.filter(function(k){return role.perms.includes(k)});
    if(auto&&!perms.includes('all'))perms.push('all');
    if(!denied && /^(pm|control|sup|eng|expert)$/.test(id))['delays','progress'].forEach(function(k){if(!perms.includes(k))perms.push(k)});
    return {policy:2,title:id||'',name:role&&role.name||'',full:full,auto:auto,denied:denied,
      projects:denied?[]:codes,perms:perms,all:!denied && perms.includes('all')};
  }
  window.VXProjectAccess={evaluate:evaluate,executive:executive};
})();
