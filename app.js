const STATUS=['Pending','In Progress','Done'],AV=['#f05a28','#8e5bb7','#3b82f6','#10b981','#f59e0b','#ec4899'];
const MN=['January','February','March','April','May','June','July','August','September','October','November','December'];
let S=JSON.parse(localStorage.tmData||'{"tasks":[],"teams":[],"cats":[],"givenBy":[]}'),editing=null,deferred=null,selCat='',selDay='',warnOnly=false,cm=new Date(new Date().getFullYear(),new Date().getMonth(),1);
const $=id=>document.getElementById(id),esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pad=n=>String(n).padStart(2,'0'),iso=(y,m,d)=>`${y}-${pad(m+1)}-${pad(d)}`;
const ini=n=>String(n||'?').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase();
const av=n=>`<i class="av" style="background:${AV[[...String(n)].reduce((a,c)=>a+c.charCodeAt(0),0)%6]}">${esc(ini(n))}</i>`;
const fmt=s=>{if(!s)return '-';const[p,q,r]=s.split('-');return `${MN[q-1].slice(0,3)} ${r}, ${p}`};

function newId(p){let id;do id=p+(100000+Math.floor(Math.random()*900000));while([...S.tasks.map(t=>t.taskId),...S.cats.map(c=>c.id),...S.teams.map(m=>m.id)].includes(id));return id}
const PAL=['#7b6ef6','#f05a28','#10b981','#3b82f6','#ec4899','#f59e0b','#14b8a6','#8b5cf6','#ef4444','#64748b'];let CM={},cmSig='';
function uc(n){
  const names=[...new Set([...S.teams.map(m=>m.name),...S.tasks.map(t=>t.assignedTo)].filter(Boolean))].sort(),sig=names.join('|');
  if(sig!=cmSig){cmSig=sig;CM={};const used=new Set();names.forEach(x=>{let h=[...x].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7)%PAL.length;while(used.has(h)&&used.size<PAL.length)h=(h+1)%PAL.length;used.add(h);CM[x]=PAL[h]})}
  return CM[n]||'#94a3b8';
}
const uav=n=>`<i class="uav" style="background:${uc(n)}" title="${esc(n)}">${esc(ini(n))}</i>`;
const unm=n=>`<b style="color:${uc(n)}">${esc(n||'-')}</b>`;
function mgrPick(n){$('fA').value=$('fA').value==n?'':n;render()}
(()=>{const st=document.createElement('style');st.textContent='.uav{display:inline-block;width:26px;height:26px;border-radius:50%;color:#fff;font:700 10px/26px system-ui;text-align:center;font-style:normal;flex-shrink:0}.tr{border-left:3px solid transparent;padding-left:10px}.tg{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--bd);border-radius:14px;padding:3px 10px 3px 7px;font-size:11px;margin:0 6px 8px 0;cursor:pointer}.tg i{width:9px;height:9px;border-radius:50%}.tg.on{background:var(--pul);border-color:var(--pu)}';document.head.appendChild(st);
const l=document.createElement('div');l.id='tleg';$('chips').parentNode.insertBefore(l,$('chips'))})();
let pending=0,Q=Promise.resolve(),failed=false;
/* "Saving…" indicator (added from JS so no HTML/CSS change is needed) */
(()=>{const st=document.createElement('style');st.textContent='.sync{font-size:12px;color:var(--pu);font-weight:600;white-space:nowrap}.sync:empty{display:none}';document.head.appendChild(st);
const s=document.createElement('span');s.id='sync';s.className='sync';const d=document.getElementById('dpill');d.parentNode.insertBefore(s,d)})();
async function call(action,p={}){
  const r=await fetch(CONFIG.API_URL,{method:'POST',body:JSON.stringify({action,key:localStorage.tmKey||'',...p})}).then(r=>r.json());
  if(r.error==='unauthorized'){$('mKey').classList.add('show');throw new Error('Passcode required')}
  if(r.error)throw new Error(r.error);return r;
}
function apply(r){S={tasks:r.tasks,teams:r.teams,cats:r.cats,givenBy:r.givenBy};localStorage.tmData=JSON.stringify(S);fill();render()}
function saveKey(){localStorage.tmKey=$('keyIn').value;closeM('mKey');load()}
async function load(manual){
  if(manual)toast('Refreshing...');
  try{const r=await call('bootstrap');if(!pending){apply(r);if(manual)toast('Updated ✅')}}catch(e){toast(navigator.onLine?e.message:'Offline — showing saved data',1)}
}
/* optimistic save: UI updates instantly, the Sheet write runs in the background, one at a time and in order */
function syncUI(){$('sync').textContent=pending?`⏳ Saving ${pending}…`:''}
function queue(action,p){
  pending++;syncUI();localStorage.tmData=JSON.stringify(S);
  Q=Q.then(()=>call(action,p)).then(()=>{pending--},e=>{pending--;failed=true;toast('Save failed: '+(navigator.onLine?e.message:'no internet'),1)})
    .then(()=>{syncUI();if(!pending){const f=failed;failed=false;load(0);if(f)toast('Data re-synced from Sheet',1)}});
}
window.addEventListener('beforeunload',e=>{if(pending){e.preventDefault();e.returnValue=''}});

/* deadline warning */
function warn(t){
  if(t.status==='Done'||!t.deadline)return null;
  const [y,m,d]=t.deadline.split('-'),n=new Date(),days=Math.round((new Date(y,m-1,d)-new Date(n.getFullYear(),n.getMonth(),n.getDate()))/864e5);
  if(days<0)return{c:'over',txt:`⚠️ Overdue ${-days}d`};
  if(days===0)return{c:'soon',txt:'⚠️ Due today'};
  if(days<=CONFIG.WARN_DAYS)return{c:'soon',txt:`⚠️ ${days}d left`};
  return null;
}

/* render */
function opts(el,vals,first){$(el).innerHTML=(first!=null?`<option value="">${first}</option>`:'')+vals.map(v=>`<option>${esc(v)}</option>`).join('')}
function fill(){
  const ids=['fCt','fA','fS','fG','fM'],k=ids.map(i=>$(i).value);
  opts('fCt',S.cats.map(c=>c.name),'All Categories');opts('fA',S.teams.map(m=>m.name),'All Managers');opts('fS',STATUS,'All Status');opts('fG',S.givenBy,'All Given By');opts('fM',MN,'All Months');
  ids.forEach((i,j)=>$(i).value=k[j]);
  opts('fCat',S.cats.map(c=>c.name));opts('fMgr',S.teams.map(m=>m.name));opts('fSt',STATUS);
}
let pg=1,lastSig='';const PAGE=8;
function dlMatch(t,m){
  if(!m)return true;const w=warn(t);if(m=='soon')return w&&w.c=='soon';if(m=='over')return w&&w.c=='over';if(m=='none')return !t.deadline;if(!t.deadline)return false;
  const[y,mo,d]=t.deadline.split('-'),n=new Date(),days=Math.round((new Date(y,mo-1,d)-new Date(n.getFullYear(),n.getMonth(),n.getDate()))/864e5);return m=='today'?days==0:days>=0&&days<=7;
}
function tasks(){
  const v=i=>$(i).value,q=$('q').value.trim().toLowerCase();
  const f=S.tasks.filter(t=>(!v('fCt')||t.category==v('fCt'))&&(!v('fA')||t.assignedTo==v('fA'))&&(!v('fS')||t.status==v('fS'))&&(!v('fG')||t.givenBy==v('fG'))&&(!v('fM')||t.month==v('fM'))&&dlMatch(t,v('fD'))&&(!selDay||t.deadline==selDay)&&(!warnOnly||warn(t))&&(!q||[t.taskName,t.taskId,t.category,t.assignedTo,t.givenBy].some(x=>String(x||'').toLowerCase().includes(q))));
  const o=v('fO');
  f.sort(o=='new'?(x,y)=>(y.date||'').localeCompare(x.date||'')||String(y.taskId).localeCompare(String(x.taskId)):o=='az'?(x,y)=>x.taskName.localeCompare(y.taskName):(x,y)=>(x.status=='Done')-(y.status=='Done')||(x.deadline||'9').localeCompare(y.deadline||'9'));
  const sig=JSON.stringify([...document.querySelectorAll('.flt select')].map(e=>e.value).concat([selDay,warnOnly,q]));if(sig!=lastSig){pg=1;lastSig=sig}
  const pages=Math.max(1,Math.ceil(f.length/PAGE));pg=Math.min(pg,pages);const st=(pg-1)*PAGE;
  $('tcount').textContent=`(${pad(f.length)})`;$('tleg').innerHTML=S.teams.map(m=>`<span class="tg ${v('fA')==m.name?'on':''}" data-n="${esc(m.name)}" onclick="mgrPick(this.dataset.n)"><i style="background:${uc(m.name)}"></i>${esc(m.name)}</span>`).join('');
  $('chips').innerHTML=(selDay?`<span class="chip" onclick="pickDay('${selDay}')">📅 ${fmt(selDay)} ✕</span>`:'')+(warnOnly?'<span class="chip" onclick="warnOnly=false;render()">⚠️ Due soon ✕</span>':'');
  $('tlist').innerHTML=f.slice(st,st+PAGE).map((t,i)=>{const w=warn(t);return `<div class="tr ${t.status=='Done'?'dn':''}" style="border-left-color:${uc(t.assignedTo)}"><span class="no">${pad(st+i+1)}</span>${uav(t.assignedTo)}
   <span class="tt" onclick="openTask('${t.taskId}')">${esc(t.taskName)}${w?`<span class="wn ${w.c}">${w.txt}</span>`:''}<small>${esc(t.taskId)} · ${esc(t.category)} · ${unm(t.assignedTo)}${t.deadline?' · '+fmt(t.deadline):''}${t.givenBy?' · by '+esc(t.givenBy):''}</small></span>
   <button class="ck ${t.status=='Done'?'on':''}" onclick="toggle('${t.taskId}')">✓</button></div>`}).join('')||'<div class="mu" style="padding:16px;text-align:center">No tasks found.</div>';
  let pb='';if(pages>1){pb=`<button ${pg==1?'disabled':''} onclick="gp(${pg-1})">‹</button>`;for(let i=1;i<=pages;i++)pb+=(i==1||i==pages||Math.abs(i-pg)<=1)?`<button class="${i==pg?'on':''}" onclick="gp(${i})">${i}</button>`:Math.abs(i-pg)==2?'<span>…</span>':'';pb+=`<button ${pg==pages?'disabled':''} onclick="gp(${pg+1})">›</button>`}
  $('pager').innerHTML=(f.length?`<span class="mu pinfo">${st+1}–${Math.min(st+PAGE,f.length)} of ${f.length}</span>`:'')+pb;
}
function gp(n){pg=n;tasks()}
function clearF(){document.querySelectorAll('.flt select').forEach(s=>s.value='');selDay='';warnOnly=false;$('q').value='';render()}
document.querySelectorAll('.flt select').forEach(s=>s.onchange=render);
function calendar(){
  const y=cm.getFullYear(),m=cm.getMonth(),first=new Date(y,m,1).getDay(),dim=new Date(y,m+1,0).getDate(),t0=new Date(),today=iso(t0.getFullYear(),t0.getMonth(),t0.getDate());
  $('calTitle').textContent=`${MN[m].slice(0,3)} ${y}`;
  let h=['SUN','MON','TUE','WED','THU','FRI','SAT'].map(d=>`<div class="h">${d}</div>`).join('');
  for(let i=0;i<42;i++){
    const dt=new Date(y,m,1-first+i),k=iso(dt.getFullYear(),dt.getMonth(),dt.getDate());
    const dots=S.tasks.filter(t=>t.deadline==k&&t.status!='Done').slice(0,3).map(t=>`<i class="${(warn(t)||{}).c||''}"></i>`).join('');
    h+=`<button class="d ${dt.getMonth()!=m?'o':''} ${k==today?'today':''} ${k==selDay?'sel':''}" onclick="pickDay('${k}')">${dt.getDate()}${dots?`<s>${dots}</s>`:''}</button>`;
    if(i==34&&dt.getMonth()!=m&&new Date(y,m,1-first+35).getMonth()!=m)break;
  }
  $('calGrid').innerHTML=h;
}
function render(){banner();chart();rings();donut();tasks();calendar();upcoming()}
function banner(){
  const T=S.tasks,w=T.filter(t=>(warn(t)||{}).c=='soon').length,o=T.filter(t=>(warn(t)||{}).c=='over').length,c=n=>T.filter(t=>t.status==n).length;
  $('sT').textContent=T.length;$('sI').textContent=c('In Progress');$('sP').textContent=c('Pending');$('sD').textContent=c('Done');$('bellN').textContent=w+o||'';
  $('bnTxt').textContent=w+o?`⚠️ ${w} task${w==1?'':'s'} due soon${o?` and ${o} overdue`:''}. Check them before the deadline.`:'All caught up — no deadlines close right now.';
}
const sm=p=>p.map((q,i)=>i?`C${(p[i-1][0]+q[0])/2},${p[i-1][1]} ${(p[i-1][0]+q[0])/2},${q[1]} ${q[0]},${q[1]}`:`M${q[0]},${q[1]}`).join('');
function chart(){
  const n=new Date(),ms=Array.from({length:7},(_,i)=>{const d=new Date(n.getFullYear(),n.getMonth()-6+i,1);return{k:iso(d.getFullYear(),d.getMonth(),1).slice(0,7),l:MN[d.getMonth()].slice(0,3)}});
  const a=ms.map(m=>S.tasks.filter(t=>(t.date||'').startsWith(m.k)).length),b=ms.map(m=>S.tasks.filter(t=>(t.date||'').startsWith(m.k)&&t.status=='Done').length),mx=Math.max(5,...a);
  const X=i=>30+i*(380/6),Y=v=>140-v/mx*125,pa=a.map((v,i)=>[X(i),Y(v)]),pb=b.map((v,i)=>[X(i),Y(v)]);
  $('chart').innerHTML=`<svg viewBox="0 0 420 170" style="width:100%">${[0,1,2,3].map(i=>`<line x1="30" x2="410" y1="${140-i*125/3}" y2="${140-i*125/3}" stroke="var(--bd)"/><text x="4" y="${144-i*125/3}" font-size="9" fill="var(--mu)">${Math.round(mx*i/3)}</text>`).join('')}
  <path d="${sm(pa)} L410,140 L30,140Z" fill="#7b6ef618"/><path d="${sm(pa)}" fill="none" stroke="#7b6ef6" stroke-width="2.5"/><path d="${sm(pb)}" fill="none" stroke="#4fd08c" stroke-width="2" stroke-dasharray="4 3"/>
  ${pa.map((q,i)=>`<circle cx="${q[0]}" cy="${q[1]}" r="3" fill="#7b6ef6"/><text x="${q[0]}" y="158" font-size="9" fill="var(--mu)" text-anchor="middle">${ms[i].l}</text>`).join('')}</svg>
  <div class="legend" style="grid-template-columns:1fr 1fr"><span><i style="background:#7b6ef6"></i>Tasks created</span><span><i style="background:#4fd08c"></i>Completed</span></div>`;
}
function rings(){
  const T=S.tasks,n=T.length||1,v=[['Done','#4fd08c',T.filter(t=>t.status=='Done').length],['In Progress','#5cc3bb',T.filter(t=>t.status=='In Progress').length],['Pending','#f4948a',T.filter(t=>t.status=='Pending').length]];
  $('rings').innerHTML=`<svg viewBox="0 0 160 160" style="width:100%;max-width:170px;display:block;margin:auto">${v.map((x,i)=>{const r=68-i*18,C=2*Math.PI*r;return `<circle cx="80" cy="80" r="${r}" fill="none" stroke="var(--bd)" stroke-width="11"/><circle cx="80" cy="80" r="${r}" fill="none" stroke="${x[1]}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${x[2]/n*C} ${C}" transform="rotate(-90 80 80)"/>`}).join('')}</svg>
  <div class="legend">${v.map(x=>`<span><i style="background:${x[1]}"></i>${x[0]}: ${x[2]} (${Math.round(x[2]/n*100)}%)</span>`).join('')}</div>`;
}
function donut(){
  const busy=S.teams.filter(m=>S.tasks.some(t=>t.assignedTo==m.name&&t.status!='Done')).length,n=S.teams.length,p=n?Math.round(busy/n*100):0,C=2*Math.PI*58;
  $('donut').innerHTML=`<svg viewBox="0 0 150 150" style="width:100%;max-width:170px;display:block;margin:auto"><circle cx="75" cy="75" r="58" fill="none" stroke="var(--bd)" stroke-width="18"/><circle cx="75" cy="75" r="58" fill="none" stroke="#7b6ef6" stroke-width="18" stroke-linecap="round" stroke-dasharray="${p/100*C} ${C}" transform="rotate(-90 75 75)"/>
  <text x="75" y="75" text-anchor="middle" font-size="24" font-weight="600" fill="var(--tx)">${p}%</text><text x="75" y="93" text-anchor="middle" font-size="10" fill="var(--mu)">Member Working</text></svg>
  <div class="mu" style="text-align:center;margin-top:8px;font-size:12px">${busy} of ${n} members have open tasks <a href="#" onclick="openTeam();return false" style="color:var(--pu)">⚙</a></div>`;
}
let upSt='';
(()=>{const st=document.createElement('style');st.textContent='.uph{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:12px}.uph h3{margin:0 auto 0 0}.upb{border:1.5px solid;background:none;border-radius:14px;padding:3px 10px;font-size:11px;font-weight:600;cursor:pointer}#upI{border-color:#5cc3bb;color:#2a9d94}#upP{border-color:#f4948a;color:#e0675b}#upI.on{background:linear-gradient(135deg,#5cc3bb,#8ed8d2);border-color:#5cc3bb;color:#fff}#upP.on{background:linear-gradient(135deg,#f4948a,#f7b4ac);border-color:#f4948a;color:#fff}#upc{top:62px!important}@media(max-width:760px){#upc{top:auto!important}}';document.head.appendChild(st);
const h3=$('upc').previousElementSibling,w=document.createElement('div');w.className='uph';h3.parentNode.insertBefore(w,h3);w.appendChild(h3);
w.insertAdjacentHTML('beforeend','<button class="upb" id="upI" onclick="upPick(\'In Progress\')"></button><button class="upb" id="upP" onclick="upPick(\'Pending\')"></button>')})();
function upPick(s){upSt=upSt==s?'':s;upcoming()}
function upcoming(){
  const open=S.tasks.filter(t=>t.status!='Done'),n=s=>open.filter(t=>t.status==s).length;
  $('upI').textContent=`In Progress ${n('In Progress')}`;$('upP').textContent=`Pending ${n('Pending')}`;
  $('upI').classList.toggle('on',upSt=='In Progress');$('upP').classList.toggle('on',upSt=='Pending');
  const u=open.filter(t=>upSt?t.status==upSt:t.deadline).sort((a,b)=>(a.deadline||'9').localeCompare(b.deadline||'9')).slice(0,15);
  $('upc').innerHTML=u.map(t=>{const w=warn(t);return `<div class="up ${w?w.c:''}" onclick="openTask('${t.taskId}')"><span style="float:right;margin-left:6px">${uav(t.assignedTo)}</span><b>${esc(t.taskName)}</b><small>${esc(t.category)} · ${unm(t.assignedTo)}<br>${fmt(t.deadline)} ${w?`<span class="wn ${w.c}">${w.txt}</span>`:''}</small></div>`}).join('')||'<div class="mu">No tasks.</div>';
}
function pickDay(k){selDay=selDay==k?'':k;render()}
function mv(n){cm=new Date(cm.getFullYear(),cm.getMonth()+n,1);calendar()}
function go(id){$(id).scrollIntoView({behavior:'smooth'});side(0)}

/* task form */
function givOpts(sel){
  $('fGiv').innerHTML='<option value="">— Select —</option>'+S.givenBy.map(n=>`<option>${esc(n)}</option>`).join('')+'<option value="__new">＋ নতুন নাম যোগ করুন…</option>';
  $('fGiv').value=sel&&S.givenBy.includes(sel)?sel:'';$('fGivNew').style.display='none';$('fGivNew').value='';
  if(sel&&!S.givenBy.includes(sel)){$('fGiv').value='__new';$('fGivNew').style.display='block';$('fGivNew').value=sel}
}
function givChg(){const n=$('fGiv').value=='__new';$('fGivNew').style.display=n?'block':'none';if(n)$('fGivNew').focus()}
function openTask(id){
  if(!S.teams.length){toast('Add a team member first.',1);return openTeam()}
  editing=id?S.tasks.find(t=>t.taskId==id):null;const t=editing||{};
  $('mTitle').textContent=editing?'Edit Task — '+t.taskId:'Create new project/task';$('delBtn').style.display=editing?'':'none';
  $('fName').value=t.taskName||'';$('fCat').value=t.category||selCat||S.cats[0]?.name||'';$('fMgr').value=t.assignedTo||S.teams[0].name;
  $('fDue').value=t.deadline||'';$('fSt').value=t.status||'Pending';givOpts(t.givenBy);$('mTask').classList.add('show');
}
function saveTask(){
  const name=$('fName').value.trim();if(!name)return toast('Task name is required.',1);
  const givenBy=($('fGiv').value=='__new'?$('fGivNew').value:$('fGiv').value).trim(),now=new Date();
  const f={taskName:name,category:$('fCat').value,assignedTo:$('fMgr').value,deadline:$('fDue').value,status:$('fSt').value,givenBy},upd=!!editing;
  if(upd){Object.assign(editing,f);queue('updateTask',{task:{...editing}})}
  else{const task={taskId:newId('TASK-'),...f,date:iso(now.getFullYear(),now.getMonth(),now.getDate()),month:MN[now.getMonth()],description:''};S.tasks.push(task);queue('addTask',{task})}
  if(givenBy&&!S.givenBy.includes(givenBy))S.givenBy.push(givenBy);
  closeM('mTask');fill();render();toast(upd?'Updated ✅':'Saved ✅');
}
function toggle(id){const t=S.tasks.find(x=>x.taskId==id),st=t.status=='Done'?'Pending':'Done';t.status=st;render();queue('updateStatus',{taskId:id,status:st});toast(st=='Done'?'Marked done ✅':'Reopened')}
function delTask(){if(!confirm(`Delete "${editing.taskName}"?`))return;const id=editing.taskId;S.tasks=S.tasks.filter(x=>x.taskId!=id);queue('deleteTask',{taskId:id});closeM('mTask');render();toast('Deleted.')}

/* categories / team */
function listHtml(a,fn){return a.map(x=>`<div class="li"><span>${esc(x.name)}</span><button class="ico" style="width:28px;height:28px;font-size:12px" onclick="${fn}('${x.id}')">🗑️</button></div>`).join('')||'<div class="li">Empty</div>'}
function cl(){$('catList').innerHTML=listHtml(S.cats,'delC');$('teamList').innerHTML=listHtml(S.teams,'delM')}
function openCats(){cl();$('mCats').classList.add('show')}function openTeam(){cl();$('mTeam').classList.add('show')}
function addItem(action,inp){const v=$(inp).value.trim();if(!v)return;const cat=action=='addCategory',id=newId(cat?'CAT-':'MEM-');(cat?S.cats:S.teams).push({id,name:v});queue(action,{name:v,id});$(inp).value='';fill();cl();render()}
function delC(id){if(!confirm('Delete this category?'))return;S.cats=S.cats.filter(c=>c.id!=id);queue('deleteCategory',{id});fill();cl();render()}
function delM(id){if(!confirm('Delete this member?'))return;S.teams=S.teams.filter(m=>m.id!=id);queue('deleteTeamMember',{id});fill();cl();render()}


/* ---------- work report ---------- */
function repOpen(){
  opts('rA',S.teams.map(m=>m.name),'All Managers');opts('rC',S.cats.map(c=>c.name),'All Categories');opts('rS',STATUS,'All Status');
  if(!$('mRep').dataset.init){$('mRep').dataset.init=1;repPreset('month')}else repGen();$('mRep').classList.add('show');
}
function repPreset(p){
  const n=new Date(),y=n.getFullYear(),m=n.getMonth(),d=x=>iso(x.getFullYear(),x.getMonth(),x.getDate());let a='',b='';
  if(p=='month'){a=d(new Date(y,m,1));b=d(new Date(y,m+1,0))}else if(p=='last'){a=d(new Date(y,m-1,1));b=d(new Date(y,m,0))}else if(p=='week'){a=d(new Date(y,m,n.getDate()-6));b=d(n)}
  $('rF').value=a;$('rT').value=b;repGen();
}
function repList(){
  const v=i=>$(i).value,k=v('rB'),a=v('rF'),b=v('rT');
  return S.tasks.filter(t=>(!v('rA')||t.assignedTo==v('rA'))&&(!v('rC')||t.category==v('rC'))&&(!v('rS')||t.status==v('rS'))&&(!(a||b)||(t[k]&&(!a||t[k]>=a)&&(!b||t[k]<=b)))).sort((x,y)=>(x[k]||'9').localeCompare(y[k]||'9'));
}
function repGen(){
  const L=repList(),n=L.length,c=s=>L.filter(t=>t.status==s).length,dn=c('Done'),ov=L.filter(t=>(warn(t)||{}).c=='over').length,v=i=>$(i).value,t0=new Date();
  const grp=key=>{const m={};L.forEach(t=>{const g=t[key]||'—';(m[g]=m[g]||[]).push(t)});return Object.entries(m).sort((a,b)=>b[1].length-a[1].length).map(([g,T])=>{const d=T.filter(t=>t.status=='Done').length;return `<tr><td>${esc(g)}</td><td>${T.length}</td><td>${d}</td><td>${T.length-d}</td><td>${Math.round(d/T.length*100)}%</td></tr>`}).join('')};
  const th='<tr><th>Name</th><th>Total</th><th>Done</th><th>Open</th><th>Completion</th></tr>',per=v('rF')||v('rT')?`${v('rF')?fmt(v('rF')):'Start'} – ${v('rT')?fmt(v('rT')):'Today'}`:'All time',flt=[v('rA'),v('rC'),v('rS')].filter(Boolean).join(' · ');
  $('repOut').innerHTML=`<div class="rp"><div class="rh"><img src="${document.querySelector('.logo').src}" alt=""><div><h1>Work Report</h1><div class="meta">Generated: ${fmt(iso(t0.getFullYear(),t0.getMonth(),t0.getDate()))}</div></div></div>
  <div class="meta"><b>Period:</b> ${per} (by ${v('rB')=='date'?'created date':'deadline'})${flt?`<br><b>Filter:</b> ${esc(flt)}`:''}</div>
  <div class="sum"><div><b>${n}</b><small>Total</small></div><div><b style="color:#15803d">${dn}</b><small>Completed</small></div><div><b style="color:#b45309">${c('In Progress')}</b><small>In Progress</small></div><div><b style="color:#b91c1c">${c('Pending')}</b><small>Pending</small></div><div><b style="color:#dc2626">${ov}</b><small>Overdue</small></div><div><b>${n?Math.round(dn/n*100):0}%</b><small>Completion</small></div></div>
  ${n?`<h4>By Category</h4><div class="wide"><table>${th}${grp('category')}</table></div><h4>By Manager</h4><div class="wide"><table>${th}${grp('assignedTo')}</table></div>
  <h4>Task Details</h4><div class="wide"><table><tr><th>#</th><th>Task</th><th>Category</th><th>Manager</th><th>Given By</th><th>Date</th><th>Deadline</th><th>Status</th></tr>
  ${L.map((t,i)=>`<tr><td>${i+1}</td><td>${esc(t.taskName)}</td><td>${esc(t.category)}</td><td>${unm(t.assignedTo)}</td><td>${esc(t.givenBy||'-')}</td><td>${fmt(t.date)}</td><td>${fmt(t.deadline)}</td><td class="st-${t.status.replace(/ /g,'-')}">${esc(t.status)}</td></tr>`).join('')}</table></div>`:'<p style="padding:20px;text-align:center;color:#888">No tasks found for this selection.</p>'}</div>`;
}
function repCsv(){
  const L=repList(),q=x=>`"${String(x??'').replace(/"/g,'""')}"`,t0=new Date();
  const rows=[['SL','Task Name','Category','Month','Assigned To','Given By','Date','Deadline','Status'],...L.map((t,i)=>[i+1,t.taskName,t.category,t.month,t.assignedTo,t.givenBy,t.date,t.deadline,t.status])];
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download=`work-report-${iso(t0.getFullYear(),t0.getMonth(),t0.getDate())}.csv`;a.click();
}
['rF','rT','rB','rA','rC','rS'].forEach(i=>$(i).onchange=repGen);

/* ui */
function closeM(id){$(id).classList.remove('show')}
function side(o){$('side').classList.toggle('open',!!o);$('scrim').classList.toggle('show',!!o)}
function theme(){document.body.classList.toggle('dark');const d=document.body.classList.contains('dark');localStorage.tmTheme=d?'d':'l';$('themeBtn').textContent=d?'☀️':'🌙'}
function toast(m,err){const t=$('toast');t.textContent=m;t.className='toast show'+(err?' err':'');setTimeout(()=>t.className='toast',3000)}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();deferred=e;$('installBtn').style.display='block'});
function installApp(){deferred?.prompt();deferred=null;$('installBtn').style.display='none'}
document.querySelectorAll('.ov').forEach(o=>o.addEventListener('click',e=>{if(e.target==o&&o.id!='mKey')o.classList.remove('show')}));
if(localStorage.tmTheme=='d'){document.body.classList.add('dark');$('themeBtn').textContent='☀️'}
$('today').textContent=new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});$('dpill').textContent='📅 '+new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'});
fill();render();
if(CONFIG.API_URL.startsWith('http'))load();else toast('config.js এ API_URL বসান',1);
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js');
