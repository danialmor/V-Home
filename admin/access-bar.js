// Read-only preview. Never switch sessions or submit a change on the user's behalf.
(function () {
  'use strict';
  function result(detail, user, code) {
    var t=detail.tenant, sub=(detail.subs||[])[0]||{}, owner=user.role==='owner';
    if (!detail.active) return [false,'Inactive subscription'];
    if (!user.active) return [false,'Inactive user'];
    if (t.msp===false || !(owner?sub.modules||[]:user.mods||[]).includes('project-control'))
      return [false,'Dashboard disabled'];
    if (!owner&&!detail.dashboardRoles) return [null,'Role data unavailable'];
    var role=(detail.dashboardRoles||[]).find(function(r){return r.id===user.msp_title});
    var a=VXProjectAccess.evaluate(t.code,role,user.msp_projects,owner);
    if (!owner&&!role) return [false,'No valid title'];
    if (a.denied || (!a.all&&!a.projects.includes(code))) return [false,'Not assigned'];
    return [true,a.auto?'Automatic access':a.full?'Admin access':a.all?'All projects':'Assigned'];
  }
  function mount(bar,api,cloud,allowed){
    var selects=bar.querySelectorAll('select'),tenant=selects[0],person=selects[1],project=selects[2];
    var status=bar.querySelector('output'),reload=bar.querySelector('button'),ticket=0,data=null,active=true;
    function live(id){return active&&allowed()&&ticket===id}
    function message(label,state){
      status.dataset.state=state===true?'yes':state===false?'no':'idle';
      status.textContent=label;status.title=label
    }
    function fill(el,label,rows){
      el.replaceChildren(new Option(label,''));
      rows.forEach(function(r){el.add(new Option(r[1],String(r[0])))});
      el.disabled=!rows.length
    }
    function clear(){
      data=null;fill(person,'User',[]);fill(project,'Project',[]);message('Select a subscription')
    }
    function check(){
      if(!active||!allowed()||!data)return;
      var u=data.users.find(function(x){return String(x.id)===person.value});
      if(!u||!project.value){message(u?'Select a project':'Select a user');return}
      var pair=result(data,u,project.value);
      message((pair[0]===true?'Allowed · ':pair[0]===false?'Denied · ':'')+pair[1],pair[0])
    }
    async function choose(keep){
      var id=++ticket,selection=tenant.value;
      clear();
      if(!selection||!live(id))return;
      message('Loading…');
      try{
        var d=await api('GET','/admin/tenants/'+encodeURIComponent(selection));
        if(!live(id))return;
        if(!d.tenant||String(d.tenant.id)!==selection||!/^t[0-9]+$/i.test(d.tenant.code)||!cloud||!cloud.on)throw Error();
        var prefix='msp-'+d.tenant.code.toLowerCase()+'-';
        var docs=await Promise.all(['pinfo.json','archive'].map(function(name){return cloud.getDocGlobal(prefix+name)}));
        if(!live(id))return;
        var rows=docs[0]&&docs[0].rows||{},arch=docs[1]||{};
        var codes=Object.keys(rows).filter(function(k){
          return /^\d{3,6}$/.test(k)&&!(arch.codes||{})[k]&&!(arch.deleted||{})[k]
        }).sort(function(a,b){return Number(a)-Number(b)});
        data=d;
        fill(person,'User',d.users.map(function(u){return [u.id,(u.name||u.code)+' · '+(u.ucode||u.code)]}));
        fill(project,'Project',codes.map(function(k){return [k,k+' · '+(rows[k].name||k)]}));
        if(!d.users.length||!codes.length){message(!codes.length?'No active projects':'No users');return}
        if(keep){
          if(d.users.some(function(u){return String(u.id)===keep.user}))person.value=keep.user;
          if(codes.includes(keep.project))project.value=keep.project
        }
        check()
      }catch(e){if(live(id)){clear();message('Could not load · Refresh')}}
    }
    async function load(){
      var id=++ticket,keep={tenant:tenant.value,user:person.value,project:project.value};
      clear();fill(tenant,'Subscription',[]);message('Loading…');
      if(!live(id))return;
      try{
        var list=(await api('GET','/admin/tenants')).tenants;
        if(!live(id))return;
        fill(tenant,'Subscription',list.map(function(t){return [t.id,t.name+' · '+t.code]}));
        if(list.some(function(t){return String(t.id)===keep.tenant})){
          tenant.value=keep.tenant;await choose(keep)
        }else message(list.length?'Select a subscription':'No subscriptions')
      }catch(e){if(live(id))message('Could not load · Refresh')}
    }
    tenant.onchange=function(){return choose(null)};person.onchange=project.onchange=check;reload.onclick=load;
    bar.hidden=false;
    var header=bar.previousElementSibling;
    function position(){bar.style.top=header.getBoundingClientRect().height+'px'}
    position();
    var observer=window.ResizeObserver&&new ResizeObserver(position);
    if(observer)observer.observe(header);
    load();
    return function(){
      active=false;ticket++;if(observer)observer.disconnect();
      tenant.onchange=person.onchange=project.onchange=reload.onclick=null;
      clear();fill(tenant,'Subscription',[]);bar.hidden=true
    }
  }
  window.VXAccessBar={mount:mount};
})();
