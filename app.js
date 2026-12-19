'use strict';
/* Planning repas — local-first, synchro Gist privé, zéro dépendance. */
const $=s=>document.querySelector(s),
esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), // anti-XSS
norm=s=>String(s).toLowerCase().replace(/’/g,"'").normalize('NFD').replace(/[\u0300-\u036f]/g,''),
uid=()=>Math.random().toString(36).slice(2,9),
mins=t=>{const[h,m]=t.split(':');return +h*60+ +m},
today=()=>(new Date().getDay()+6)%7,
DAYS=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'],
ST={todo:'À faire',prepped:'Préparé',eaten:'Mangé',skipped:'Sauté'},
GR=['Protéines & poisson','Pancakes','Féculents & légumes','Sans lactose & épicerie','Collations'],
KEY='mp_state',CK='mp_cloud',FILE='meal-planner.json',
FALLBACK={slots:[['08:00','Petit-déjeuner'],['10:00','Collation matin'],['12:30','Repas midi'],['16:30','Goûter'],['20:00','Repas soir']].map(([time,label])=>({time,label})),
 settings:{excl:['lait','fromage','beurre','courgette','poivron'],white:["lait d'avoine","boisson d'avoine","lait de soja"]},templates:[],week:[],shop:[],prep:[]};
let S,view='day',prev='day',day=today(),editing=null,undo=[],dirty=false,tt,pt,pi,busy=false,wl;
const ss={t:'Local uniquement',at:''};

/* ---------- données ---------- */
const mk=t=>({id:uid(),title:t.title,ingredients:[...t.ingredients],prepNote:t.prepNote||'',storage:t.storage||'minute',status:'todo',prepTimeMin:t.prepTimeMin||0,datePrep:null});
function build(r){ // développe default-data.json (modèles + grille) en état complet
 const T=(r.templates||[]).map(t=>({...t})),by=Object.fromEntries(T.map(t=>[t.id,t])),meals={};
 (r.week||[]).forEach((row,d)=>row.forEach((id,s)=>{if(by[id])meals[d+'_'+s]=mk(by[id])}));
 return{updatedAt:r.updatedAt||'1970-01-01T00:00:00.000Z',slots:r.slots,settings:r.settings,templates:T,meals,
  shop:(r.shop||[]).map(([g,n,q])=>({id:uid(),g,n,q,done:false})),
  prep:(r.prep||[]).map(p=>({title:p.title,steps:p.steps.map(t=>({t,d:false}))}))};
}
async function defaults(){try{const r=await fetch('default-data.json');return build(await r.json())}catch{return build(FALLBACK)}} // file:// => fallback
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch{}};
function commit(fn,msg){undo.push(JSON.stringify(S));if(undo.length>50)undo.shift();fn(S);S.updatedAt=new Date().toISOString();dirty=true;save();render();queuePush();if(msg)toast(msg,1)}
function doUndo(){const p=undo.pop();if(!p)return toast('Rien à annuler');S=JSON.parse(p);S.updatedAt=new Date().toISOString();dirty=true;save();render();queuePush()}
function toast(m,u){const t=$('#toast');t.innerHTML=esc(m)+(u?' <button data-act="undo">Annuler</button>':'');t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,4500)}
const setSt=(m,v)=>{m.status=v;if(v==='prepped'&&!m.datePrep)m.datePrep=new Date().toISOString().slice(0,10)};

/* ---------- garde-fou allergènes & alertes conservation ---------- */
function hits(text){
 let t=' '+norm(text)+' ';
 S.settings.white.forEach(w=>{t=t.split(norm(w)).join(' ')});
 return S.settings.excl.filter(e=>new RegExp('[^a-z]'+norm(e).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(s|x)?[^a-z]').test(t));
}
function warn(m){const w=[];
 if(hits(m.title+'\n'+m.ingredients.join('\n')).length)w.push('⚠ Ingrédient exclu');
 if(m.storage==='frigo'&&m.datePrep&&m.status!=='eaten'&&(Date.now()-new Date(m.datePrep))/864e5>3)w.push('⚠ Plus de 3 j au frigo');
 if(m.storage==='congelo')w.push('Sortir la veille');
 return w}
const badges=m=>warn(m).map(w=>`<span class="bd">${w}</span>`).join(' ');
const stBtns=(k,m)=>`<div class="sts">${Object.entries(ST).map(([s,v])=>`<button data-act="st" data-k="${k}" data-s="${s}" class="${m.status===s?'on':''}">${v}</button>`).join('')}</div>`;

/* ---------- créneau en cours ---------- */
function cur(){const n=new Date(),m=n.getHours()*60+n.getMinutes();let s=0;S.slots.forEach((x,i)=>{if(mins(x.time)<=m)s=i});return{d:today(),s,now:mins(S.slots[s].time)<=m}}

/* ---------- vues ---------- */
function vDay(){
 const c=cur();let h=`<div class="days">${DAYS.map((n,i)=>`<button data-act="day" data-i="${i}" class="${i===day?'on':''} ${i===c.d?'tdy':''}">${n.slice(0,3)}</button>`).join('')}<button data-act="today">Aujourd'hui</button></div>`;
 if(day===c.d){const k=c.d+'_'+c.s,m=S.meals[k],s=S.slots[c.s];
  h+=`<section class="hero"><small>${c.now?'En cours':'Prochain repas'} à ${s.time}, ${esc(s.label)}</small><h2>${m?esc(m.title):'Rien de prévu'}</h2>${m?`<p>${esc(m.ingredients.slice(0,4).join(', '))}</p>${badges(m)}${stBtns(k,m)}`:''}</section>`}
 return h+S.slots.map((s,i)=>{const k=day+'_'+i,m=S.meals[k];
  return`<article class="card st-${m?m.status:'todo'}"><div class="ch" data-act="edit" data-k="${k}"><b>${s.time}</b> ${esc(s.label)} ${m?badges(m):''}<h3>${m?esc(m.title):'+ Ajouter un repas'}</h3></div>${m?stBtns(k,m):''}</article>`}).join('');
}
function vWeek(){
 const c=cur();
 let h=`<div class="wk"><table><thead><tr><th></th>${DAYS.map((n,i)=>`<th class="${i===c.d?'tdy':''}">${n}</th>`).join('')}</tr></thead><tbody>`;
 S.slots.forEach((s,i)=>{h+=`<tr><th>${s.time}<br><small>${esc(s.label)}</small></th>`;
  for(let d=0;d<7;d++){const k=d+'_'+i,m=S.meals[k];
   h+=`<td tabindex="0" class="${d===c.d?'tdy':''}" draggable="true" data-act="edit" data-k="${k}">${m?`<i class="dot ${m.status}" data-act="cyc" data-k="${k}" title="${ST[m.status]}"></i>${esc(m.title)} ${badges(m)}`:'<span class="mt">+</span>'}</td>`}
  h+='</tr>'});
 return h+'</tbody></table></div>';
}
function vLib(){
 const opt=a=>a.map((x,i)=>`<option value="${i}">${esc(x.label||x)}</option>`).join('');
 return`<h2>Modèles</h2><div class="grid">${S.templates.map((t,n)=>`<article class="card"><h3>${esc(t.title)}</h3>${hits(t.title+'\n'+t.ingredients.join('\n')).length?'<span class="bd">⚠ Ingrédient exclu</span>':''}<p>${esc(t.ingredients.join(', '))}</p><div class="row"><select id="td${n}">${opt(DAYS)}</select><select id="ts${n}">${opt(S.slots)}</select></div><button data-act="addt" data-n="${n}">Ajouter au planning</button></article>`).join('')}</div>
 <h2>Sessions de batch-prep</h2><div class="grid">${S.prep.map((p,pi)=>`<article class="card"><h3>${esc(p.title)}</h3>${p.steps.map((s,si)=>`<label class="chk"><span><input type="checkbox" data-act="pchk" data-p="${pi}" data-s="${si}" ${s.d?'checked':''}><span class="${s.d?'dn':''}">${esc(s.t)}</span></span></label>`).join('')}</article>`).join('')}</div>`;
}
function vShop(){
 const gs=[...new Set([...GR,...S.shop.map(i=>i.g)])];
 let h=`<div class="row"><input id="sn" placeholder="Article"><input id="sq" placeholder="Quantité"><select id="sg">${gs.map(g=>`<option>${esc(g)}</option>`).join('')}</select><button class="pri" data-act="sadd">Ajouter</button></div>
 <div class="row"><button data-act="sgen">Compléter depuis le planning</button><button data-act="scopy">Copier la liste</button><button data-act="suncheck">Tout décocher</button></div>`;
 gs.forEach(g=>{const it=S.shop.filter(i=>i.g===g);if(!it.length)return;
  h+=`<h3>${esc(g)}</h3>`+it.map(i=>`<div class="chk"><label><input type="checkbox" data-act="schk" data-id="${i.id}" ${i.done?'checked':''}><span class="${i.done?'dn':''}">${esc(i.n)}${i.q?`<em>${esc(i.q)}</em>`:''}</span> ${hits(i.n).length?'<span class="bd">⚠ exclu</span>':''}</label><button data-act="sdel" data-id="${i.id}" aria-label="Supprimer">×</button></div>`).join('')});
 return h;
}
function vTV(){
 const c=cur(),k=c.d+'_'+c.s,m=S.meals[k],s=S.slots[c.s],
 row=(d,f)=>S.slots.map((x,i)=>{const e=S.meals[d+'_'+i];return`<div class="fi ${f(i,e)}"><b>${x.time}</b><span>${e?esc(e.title):'—'}</span></div>`}).join('');
 return`<div class="tvh"><div id="clk"></div><span class="sy"></span><button data-act="fs" title="Plein écran">⛶</button><button data-act="tv" title="Quitter (Échap)">✕</button></div>
 <section class="tvm"><small>${c.now?'En cours':'Prochain repas'} à ${s.time}, ${esc(s.label)}</small><h1>${m?esc(m.title):'Aucun repas prévu'}</h1>${m?`<p>${esc(m.ingredients.slice(0,5).join(', '))}</p><p>${esc(m.prepNote)} ${badges(m)}</p>${stBtns(k,m)}`:''}</section>
 <footer class="tvf"><div class="fr">${row(c.d,(i,e)=>(i<c.s||(e&&e.status==='eaten')?'past':'')+(i===c.s?' act':''))}</div><small>Demain</small><div class="fr tm">${row((c.d+1)%7,()=>'')}</div></footer>`;
}
function render(){
 document.body.classList.toggle('tv',view==='tv');
 document.querySelectorAll('[data-v]').forEach(b=>b.classList.toggle('on',b.dataset.v===view));
 $('#main').innerHTML=({day:vDay,week:vWeek,lib:vLib,shop:vShop,tv:vTV})[view]();
 paintSync();clock();
}
function clock(){const e=$('#clk');if(!e)return;const n=new Date();e.innerHTML=`<b>${n.toLocaleTimeString('fr-FR')}</b><small>${n.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'})}</small>`}
function setView(v){if(v==='tv'&&view!=='tv')prev=view;closePanel();view=v;wake(v==='tv');if(v!=='tv'&&document.fullscreenElement)document.exitFullscreen();poll();render()}

/* ---------- panneau d'édition ---------- */
function openPanel(k){
 editing=k;const[d,i]=k.split('_'),m=S.meals[k]||{title:'',ingredients:[],prepNote:'',storage:'minute',status:'todo',prepTimeMin:0,datePrep:''};
 const sel=(id,o,v)=>`<select id="${id}">${o.map(x=>`<option value="${x}"${x===v?' selected':''}>${ST[x]||x}</option>`).join('')}</select>`,p=$('#panel');
 p.hidden=false;
 p.innerHTML=`<div class="row"><h2>${DAYS[d]}, ${S.slots[i].time}</h2><button data-act="close" aria-label="Fermer" style="flex:0">✕</button></div><div id="al"></div>
 <label>Titre<input id="f-t" value="${esc(m.title)}"></label>
 <label>Ingrédients (un par ligne)<textarea id="f-i" rows="6">${esc(m.ingredients.join('\n'))}</textarea></label>
 <label>Préparation / cuisson<textarea id="f-n" rows="2">${esc(m.prepNote)}</textarea></label>
 <div class="row"><label>Stockage${sel('f-s',['frigo','congelo','placard','minute'],m.storage)}</label><label>Statut${sel('f-st',Object.keys(ST),m.status)}</label></div>
 <div class="row"><label>Prépa (min)<input id="f-p" type="number" min="0" value="${+m.prepTimeMin||0}"></label><label>Date de prépa<input id="f-d" type="date" value="${esc(m.datePrep||'')}"></label></div>
 <div class="row"><button class="pri" data-act="save">Enregistrer</button><button data-act="tpl">Enregistrer comme modèle</button><button data-act="clr">Vider</button></div>
 <label>Copier vers un autre jour (même créneau)</label><div class="row">${DAYS.map((n,j)=>`<button data-act="dup" data-d="${j}" title="${n}">${n.slice(0,2)}</button>`).join('')}</div>`;
 alertUpd();
}
const closePanel=()=>{editing=null;$('#panel').hidden=true};
function alertUpd(){const t=$('#f-t'),i=$('#f-i'),a=$('#al');if(!t||!a)return;const h=hits(t.value+'\n'+i.value);a.innerHTML=h.length?`<div class="alert">⚠ Ingrédient exclu détecté : ${esc(h.join(', '))}</div>`:''}
const form=()=>({id:(S.meals[editing]||{}).id||uid(),title:$('#f-t').value.trim(),ingredients:$('#f-i').value.split('\n').map(x=>x.trim()).filter(Boolean),prepNote:$('#f-n').value,storage:$('#f-s').value,status:$('#f-st').value,prepTimeMin:+$('#f-p').value||0,datePrep:$('#f-d').value||null});

/* ---------- paramètres, import / export ---------- */
function openSet(){
 const c=cfg(),L=a=>esc(a.join(', '));
 $('#dlg').innerHTML=`<h2>Paramètres</h2><h3>Créneaux</h3>${S.slots.map((s,i)=>`<div class="row"><input type="time" id="st${i}" value="${s.time}"><input id="sl${i}" value="${esc(s.label)}"></div>`).join('')}
 <h3>Garde-fou alimentaire (séparer par des virgules)</h3><label>Ingrédients exclus<textarea id="ex" rows="4">${L(S.settings.excl)}</textarea></label><label>Liste blanche<textarea id="wh" rows="3">${L(S.settings.white)}</textarea></label>
 <h3>Synchro Gist privé</h3><label>Gist ID<input id="gid" value="${esc(c.id||'')}" autocomplete="off"></label><label>Token (scope Gists lecture/écriture)<input id="gtk" type="password" value="${esc(c.token||'')}" autocomplete="off"></label>
 <h3>Importer depuis Gemini (planning, repas, courses)</h3><textarea id="gj" rows="4" placeholder="Colle ici le JSON de Gemini"></textarea><button data-act="gimp">Importer</button><h3>Sauvegarde</h3><textarea id="js" rows="3" placeholder="JSON exporté ou à restaurer"></textarea>
 <div class="row"><button data-act="exp">Exporter .json</button><button data-act="cpj">Copier le JSON</button><button data-act="imp">Restaurer le texte (remplace tout)</button><label class="row" style="margin:0">Importer un fichier<input type="file" id="fi" accept=".json"></label></div>
 <div class="row"><button data-act="nw">Nouvelle semaine (statuts à zéro)</button><button data-act="rst">Réinitialiser (données par défaut)</button><button data-act="tvl">Copier le lien TV</button></div>
 <div class="row"><button class="pri" data-act="sset">Enregistrer</button><button data-act="dclose">Fermer</button></div>`;
 $('#dlg').showModal();
}
function importJSON(t){try{const o=JSON.parse(t);if(!o.slots||!o.meals)throw 0;commit(s=>{Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,o)},'Import réussi');$('#dlg').close()}catch{toast('JSON invalide')}}
const L=v=>v.split(',').map(x=>x.trim()).filter(Boolean);
const base=s=>norm(s).replace(/^[\d\s\/.,–-]+(g|kg|ml|l|c\. a [sc]\.|tranches?)?\s+/,'').trim();

/* ---------- totaux de courses : additionne les quantités du planning ---------- */
const FIXED=['g','kg','ml','cl','l','c. à c.','c. à s.'],SW=['de','du','des','la','le','ou','au','aux','d','l','et'],
fmt=v=>String(Math.round(v*100)/100).replace('.',','),
stem=s=>norm(s).replace(/\([^)]*\)/g,' ').replace(/[^a-z0-9œ]+/g,' ').split(' ').filter(w=>w&&!SW.includes(w)).map(w=>w.replace(/s$/,'')).join(' '),
same=(a,b)=>{const x=new Set(a.split(' ')),y=new Set(b.split(' '));return !!a&&!!b&&([...x].every(w=>y.has(w))||[...y].every(w=>x.has(w)))};
function parseIng(x){ // "150 g poulet (dés)", "1/2 avocat", "1–2 œufs", "porc (2 tranches)" => {name,q,u}
 const num=v=>v.includes('/')?v.split('/')[0]/v.split('/')[1]:parseFloat(v.replace(',','.'));
 let m,q=null,u='',name=x.trim();
 if(m=name.match(/^(\d+(?:[.,]\d+)?\/\d+|\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*(kg|g|ml|cl|l|c\. à [sc]\.|tranches?)?\s+(.+)$/i)){
  q=num(m[2]||m[1]);u=(m[3]||'').toLowerCase();name=m[4].replace(/^(de |d')/i,'')}
 else if(m=name.match(/^(.*?)\s*\((\d+(?:[.,]\d+)?)\s*([^\d)]+?)\)\s*$/)){name=m[1];q=num(m[2]);u=m[3].trim().toLowerCase()}
 if(u==='kg'){q*=1000;u='g'}else if(u==='l'){q*=1000;u='ml'}else if(u==='cl'){q*=10;u='ml'}else if(u&&!FIXED.includes(u))u=u.replace(/s$/,'');
 return{name:name.trim(),q,u};
}
function totals(){ // ingrédients des repas pas encore mangés ni sautés, regroupés par nom
 const T=new Map();
 Object.values(S.meals).filter(m=>m.status!=='eaten'&&m.status!=='skipped').forEach(m=>m.ingredients.forEach(x=>{
  if(/^topping/i.test(x))return;const p=parseIng(x),k=stem(p.name);if(!k)return;
  const t=T.get(k)||{name:p.name,u:{},n:0};if(p.q==null)t.n++;else t.u[p.u]=(t.u[p.u]||0)+p.q;T.set(k,t)}));
 return T;
}
function qstr(t){
 const a=Object.entries(t.u).map(([u,q])=>{if(u==='g'&&q>=1000){q/=1000;u='kg'}else if(u==='ml'&&q>=1000){q/=1000;u='l'}
  return fmt(q)+(u?' '+(FIXED.includes(u)||q<=1?u:u+'s'):'')});
 if(t.n)a.push(t.n+' repas');
 return a.join(' + ');
}

const dayIdx=v=>{v=norm(String(v)).slice(0,3);return DAYS.findIndex(d=>norm(d).slice(0,3)===v)},
slotIdx=v=>{v=norm(String(v));const i=S.slots.findIndex(s=>s.time===v);if(i>=0)return i;if(/petit/.test(v))return 0;if(/collation|matin/.test(v))return 1;if(/gouter/.test(v))return 3;if(/soir|diner/.test(v))return 4;if(/midi|dejeuner/.test(v))return 2;return -1};

/* ---------- actions (délégation d'événements) ---------- */
const A={
 v:t=>setView(t.dataset.v),
 day:t=>{day=+t.dataset.i;render()},
 today:()=>{day=today();render()},
 st:t=>commit(s=>setSt(s.meals[t.dataset.k],t.dataset.s)),
 cyc:t=>{const o=Object.keys(ST);commit(s=>{const m=s.meals[t.dataset.k];setSt(m,o[(o.indexOf(m.status)+1)%4])})},
 edit:t=>openPanel(t.dataset.k),
 close:closePanel,
 save:()=>{const m=form();commit(s=>{s.meals[editing]=m},'Repas enregistré');closePanel()},
 clr:()=>{commit(s=>{delete s.meals[editing]},'Repas vidé');closePanel()},
 tpl:()=>{const m=form();commit(s=>{s.templates.push({id:uid(),title:m.title,ingredients:m.ingredients,prepNote:m.prepNote,storage:m.storage,prepTimeMin:m.prepTimeMin})},'Modèle ajouté')},
 dup:t=>{const m={...form(),id:uid(),status:'todo'},i=editing.split('_')[1],k=t.dataset.d+'_'+i;commit(s=>{s.meals[k]=m},'Copié vers '+DAYS[t.dataset.d])},
 addt:t=>{const n=t.dataset.n,d=$('#td'+n).value,k=d+'_'+$('#ts'+n).value,m=mk(S.templates[n]);commit(s=>{s.meals[k]=m},'Ajouté : '+DAYS[d])},
 pchk:t=>commit(s=>{s.prep[t.dataset.p].steps[t.dataset.s].d=t.checked}),
 schk:t=>commit(s=>{s.shop.find(i=>i.id===t.dataset.id).done=t.checked}),
 sdel:t=>commit(s=>{s.shop=s.shop.filter(i=>i.id!==t.dataset.id)}),
 sadd:()=>{const n=$('#sn').value.trim();if(!n)return;const q=$('#sq').value.trim(),g=$('#sg').value;
  commit(s=>{s.shop.push({id:uid(),g,n,q,done:false})});if(hits(n).length)toast('Attention : ingrédient exclu')},
 sgen:()=>{ // additionne les quantités ; ne touche jamais à une quantité saisie à la main
  const T=totals();let add=0,upd=0;
  commit(s=>{
   s.shop=s.shop.filter(i=>!(i.auto&&i.g==='Depuis le planning'&&!T.has(i.key))); // lignes générées devenues inutiles
   s.shop.forEach(i=>{if(i.auto&&!T.has(i.key)){i.q='';delete i.auto;delete i.key}});
   T.forEach((t,k)=>{const q=qstr(t),a=s.shop.find(i=>i.auto&&i.key===k);
    if(a){a.q=q;upd++;return}
    const m=s.shop.find(i=>!i.auto&&!i.key&&same(stem(i.n),k));
    if(m){if(!m.q){m.q=q;m.auto=true;m.key=k;upd++}return}
    s.shop.push({id:uid(),g:'Depuis le planning',n:t.name[0].toUpperCase()+t.name.slice(1),q,done:false,auto:true,key:k});add++});
  });
  toast(add+' article(s) ajouté(s), '+upd+' quantité(s) calculée(s)',1)},
 scopy:()=>{const gs=[...new Set(S.shop.map(i=>i.g))],txt=gs.map(g=>g+'\n'+S.shop.filter(i=>i.g===g).map(i=>(i.done?'[x] ':'[ ] ')+i.n+(i.q?' ('+i.q+')':'')).join('\n')).join('\n\n');
  navigator.clipboard?.writeText(txt).then(()=>toast('Liste copiée'),()=>toast('Copie impossible'))},
 suncheck:()=>commit(s=>s.shop.forEach(i=>i.done=false)),
 undo:()=>{$('#toast').hidden=true;doUndo()},
 tv:()=>setView(view==='tv'?prev:'tv'),
 fs:()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.(),
 set:openSet,dclose:()=>$('#dlg').close(),
 sset:()=>{localStorage.setItem(CK,JSON.stringify({id:$('#gid').value.trim(),token:$('#gtk').value.trim()}));
  const n={slots:S.slots.map((x,i)=>({time:$('#st'+i).value||x.time,label:$('#sl'+i).value||x.label})),excl:L($('#ex').value),white:L($('#wh').value)};
  if(JSON.stringify(n)!==JSON.stringify({slots:S.slots,excl:S.settings.excl,white:S.settings.white}))commit(s=>{s.slots=n.slots;s.settings.excl=n.excl;s.settings.white=n.white},'Paramètres enregistrés'); // sans changement réel, pas de nouvel updatedAt : l'appareil reçoit au lieu d'envoyer
  $('#dlg').close();ss.t=cfg().id?'Synchro configurée':'Local uniquement';paintSync();poll();sync()},
 exp:()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,1)],{type:'application/json'}));a.download='planning-repas.json';a.click()},
 cpj:()=>{const j=JSON.stringify(S,null,1);$('#js').value=j;navigator.clipboard?.writeText(j);toast('JSON copié')},
 imp:()=>importJSON($('#js').value),
 nw:()=>commit(s=>Object.values(s.meals).forEach(m=>{m.status='todo';m.datePrep=null}),'Nouvelle semaine : statuts remis à zéro'),
 gimp:()=>{ // ajoute des repas (modèles) et des articles de courses sans toucher au reste
  let o;try{o=JSON.parse($('#gj').value.replace(/```(?:json)?/g,'').trim())||{}}catch{return toast('JSON invalide')}
  const ms=(Array.isArray(o)?o:o.meals||[]).filter(m=>m&&m.title&&Array.isArray(m.ingredients)),sh=(o.shop||[]).filter(i=>i&&i.name);
  // "week" : repas placés directement dans les cases du planning (jour + créneau)
  const wk=(o.week||[]).filter(w=>w&&w.title&&Array.isArray(w.ingredients)).map(w=>({d:dayIdx(w.day),s:slotIdx(w.slot),m:mk({title:String(w.title),ingredients:w.ingredients.map(String),prepNote:String(w.prepNote||''),storage:['frigo','congelo','placard','minute'].includes(w.storage)?w.storage:'minute',prepTimeMin:+w.prepTimeMin||0})})).filter(w=>w.d>=0&&w.s>=0);
  if(!ms.length&&!sh.length&&!wk.length)return toast('Aucun repas, semaine ni article trouvé');
  const bad=[...ms,...wk.map(w=>w.m)].filter(m=>hits(m.title+'\n'+m.ingredients.join('\n')).length).length;
  commit(s=>{wk.forEach(w=>{s.meals[w.d+'_'+w.s]=w.m});ms.forEach(m=>s.templates.push({id:uid(),title:String(m.title),ingredients:m.ingredients.map(String),prepNote:String(m.prepNote||''),storage:['frigo','congelo','placard','minute'].includes(m.storage)?m.storage:'minute',prepTimeMin:+m.prepTimeMin||0}));
   sh.forEach(i=>s.shop.push({id:uid(),g:String(i.group||'Depuis le planning'),n:String(i.name),q:String(i.qty||''),done:false}))},
   [wk.length&&wk.length+' case(s) du planning',ms.length&&ms.length+' modèle(s)',sh.length&&sh.length+' article(s)'].filter(Boolean).join(', ')+' importé(s)'+(bad?' ('+bad+' avec un ingrédient exclu)':''));
  $('#dlg').close()},
 rst:async()=>{if(!confirm('Réinitialiser toutes les données ?'))return;const d=await defaults();commit(s=>{Object.keys(s).forEach(k=>delete s[k]);Object.assign(s,d)},'Données par défaut restaurées');$('#dlg').close()},
 tvl:()=>{navigator.clipboard?.writeText(location.origin+location.pathname+'?mode=tv');toast('Lien TV copié')}
};
document.addEventListener('click',e=>{const t=e.target.closest('[data-act]');if(t&&A[t.dataset.act])A[t.dataset.act](t)});
document.addEventListener('input',e=>{if(e.target.id==='f-t'||e.target.id==='f-i')alertUpd()});
document.addEventListener('change',e=>{if(e.target.id==='fi'&&e.target.files[0])e.target.files[0].text().then(importJSON)});

/* drag & drop : déplace ou échange deux repas */
document.addEventListener('dragstart',e=>{const t=e.target.closest?.('td[data-k]');if(t)e.dataTransfer.setData('text/plain',t.dataset.k)});
document.addEventListener('dragover',e=>{if(e.target.closest?.('td[data-k]'))e.preventDefault()});
document.addEventListener('drop',e=>{
 const t=e.target.closest?.('td[data-k]'),a=e.dataTransfer.getData('text/plain');if(!t||!a||a===t.dataset.k)return;
 e.preventDefault();const b=t.dataset.k;
 commit(s=>{const x=s.meals[a],y=s.meals[b];y?s.meals[a]=y:delete s.meals[a];x?s.meals[b]=x:delete s.meals[b]},'Repas déplacé');
});

/* raccourcis clavier */
document.addEventListener('keydown',e=>{
 const typing=/INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
 if(e.key.toLowerCase()==='z'&&(e.ctrlKey||e.metaKey)&&!typing){e.preventDefault();return doUndo()}
 if(e.key==='Escape'){if($('#dlg').open)return;if(editing)return closePanel();if(view==='tv')setView(prev);return}
 if(typing||e.ctrlKey||e.metaKey||e.altKey||$('#dlg').open)return;
 const k=e.key.toLowerCase();
 if(k==='j')setView('day');else if(k==='w')setView('week');else if(k==='t')setView(view==='tv'?prev:'tv');
 else if(e.key==='ArrowRight'){day=(day+1)%7;render()}else if(e.key==='ArrowLeft'){day=(day+6)%7;render()}
 else if(e.key==='Enter'&&e.target.dataset?.act==='edit')openPanel(e.target.dataset.k);
});

/* ---------- plein écran & veille ---------- */
async function wake(on){try{if(on){if(navigator.wakeLock)wl=await navigator.wakeLock.request('screen')}else if(wl){await wl.release();wl=null}}catch{}}

/* ---------- synchro Gist (le plus récent gagne) ---------- */
const cfg=()=>{try{return JSON.parse(localStorage.getItem(CK))||{}}catch{return{}}};
const H=c=>({Authorization:'Bearer '+c.token,Accept:'application/vnd.github+json'});
const paintSync=()=>document.querySelectorAll('.sy').forEach(e=>e.textContent=ss.t+(ss.at?' à '+ss.at:''));
const setSync=t=>{ss.t=t;paintSync()};
const queuePush=()=>{if(!cfg().id)return;clearTimeout(pt);pt=setTimeout(sync,1500)};
function poll(){clearInterval(pi);if(cfg().id)pi=setInterval(sync,(view==='tv'?15:60)*1000)}
async function sync(){
 const c=cfg();if(!c.id||!c.token||busy)return;busy=true;setSync('Sync en cours…');
 try{
  const url='https://api.github.com/gists/'+encodeURIComponent(c.id),r=await fetch(url,{headers:H(c),cache:'no-store'});if(!r.ok)throw r.status;
  const f=(await r.json()).files[FILE];let rem=null;
  if(f)rem=JSON.parse(f.truncated?await(await fetch(f.raw_url)).text():f.content);
  if(rem&&!rem.slots)rem=null;
  if(rem&&rem.updatedAt>S.updatedAt){S=rem;save();dirty=false;render();toast('Version plus récente reçue du cloud')}
  else if(dirty||!rem||rem.updatedAt<S.updatedAt){
   const v=S.updatedAt,p=await fetch(url,{method:'PATCH',headers:{...H(c),'Content-Type':'application/json'},body:JSON.stringify({files:{[FILE]:{content:JSON.stringify(S)}}})});
   if(!p.ok)throw p.status;if(S.updatedAt===v)dirty=false}
  ss.at=new Date().toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'});setSync('Synchronisé');
 }catch(e){setSync('Erreur de synchro')}finally{busy=false}
}
addEventListener('focus',sync);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(view==='tv')wake(true);sync()}});

/* ---------- démarrage ---------- */
(async()=>{
 try{S=JSON.parse(localStorage.getItem(KEY))}catch{}
 if(!S||!S.slots)S=await defaults();
 const wide=matchMedia('(min-width:768px)').matches;prev=wide?'week':'day';
 view=new URLSearchParams(location.search).get('mode')==='tv'?'tv':prev;
 if(cfg().id)ss.t='Synchro configurée';
 if(view==='tv')wake(true);
 render();poll();sync();
 setInterval(()=>{clock();if(new Date().getSeconds()===0&&(view==='tv'||view==='day'))render()},1000);
})();
