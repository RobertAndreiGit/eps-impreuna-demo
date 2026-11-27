import {invitationURL,readInvitation,matchingEvent} from './invitatie.mjs';
const main=document.querySelector('main'), notice=document.querySelector('#notice');
let snapshot,act,S, busy=false,syncing=false,version=0,noticeTimer,deskEvent='',resetOpen=false,showNew=false,names=['Tu','Mara','Vlad'],draft={},renderedRoute='',clockDiff=0;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ref=v=>encodeURIComponent(v), date=(d)=>new Intl.DateTimeFormat('ro-RO',{day:'numeric',month:'long',year:'numeric'}).format(new Date(d+'T12:00:00'));
const byId=id=>S.events.find(e=>e.id===id), group=id=>S.groups.find(g=>g.id===id);
const shot=e=>e.id==='ecou'?'ponton':'ritm', index=e=>String(S.events.indexOf(e)+1).padStart(2,'0');
const link=(to,text,cl='btn')=>`<a class="${cl}" href="#${to}">${text}</a>`;
const go=to=>{if(location.hash==='#'+to) render(); else location.hash=to};
const alertText=t=>{notice.textContent=t;notice.classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>notice.classList.remove('show'),5500)};
const live=e=>`<span class="stock"><i></i>${e.available===0?'Fără locuri libere':e.available===1?'1 loc liber':e.available+' locuri libere'}</span>`;
const meta=e=>`<p class="meta">${esc(e.city)} <span> / </span> ${esc(date(e.date))}</p>`;
const eyebrow=t=>`<p class="eyebrow">${t}</p>`;
const back=(to,t)=>link(to,`← ${t}`,'back');
function art(e,small=false){return `<div class="art ${small?'small':''}"><img src="./assets/${shot(e)}.svg" alt="" ${small?'loading="lazy"':''}><div class="plate"><span>EPS — AFIȘ ${index(e)}</span><span>RO / ${esc(e.date.slice(0,4))}</span></div></div>`}
function agenda(){
 const e=S.events[0]; if(!e)return '<h1>Agenda este goală</h1>';
 return `<div class="sectionline"><span>EDIȚIE DEMO · ÎN ACEST BROWSER</span><span>AGENDA DE IEȘIT <b>✳</b></span></div>
 <section class="hero"><div class="heroCopy">${eyebrow('● &nbsp; EVENIMENT ÎN PRIM-PLAN')}<h1>${esc(e.title)}</h1>${meta(e)}<p class="intro">${e.id==='ecou'?'Un apus pe ponton, un concert la malul mării. Adună-ți gașca și păstrați-vă locurile împreună.':'Alege-ți gașca și păstrați-vă locurile împreună.'}</p><div class="heroCta">${link('eveniment/'+ref(e.id),'Vezi evenimentul <span>↗</span>')}<b>${e.price} lei <small>/ persoană</small></b></div></div>${art(e)}</section>
 <div class="sectionTitle"><div>${eyebrow('PROGRAM / DESCOPERĂ')}<h2>Toate evenimentele</h2></div><span class="edition">${String(S.events.length).padStart(2,'0')} ÎN AGENDĂ</span></div>
 <div class="catalog">${S.events.map(ev=>`<a class="eventCard" data-event="${esc(ev.id)}" href="#eveniment/${ref(ev.id)}">${art(ev,true)}<div class="cardcopy">${live(ev)}<h3>${esc(ev.title)}</h3>${meta(ev)}<p class="sub">de ${esc(ev.organizer)}</p><div class="cardfoot"><b>${ev.price} lei</b><span>Detalii ↗</span></div></div></a>`).join('')}</div>`}
function eventPage(e){
 return `${back('agenda','Toate evenimentele')}<div class="split"><section>${art(e)}<div class="detail">${eyebrow('PROGRAM / EVENIMENT '+index(e))}<h1>${esc(e.title)}</h1>${meta(e)}<p>Organizator: <strong>${esc(e.organizer)}</strong></p></div></section><section class="panel">${eyebrow('REZERVARE DE GRUP')}<h2>Cu cine mergi?</h2><div class="price"><b>${e.price} lei <small>/ persoană</small></b>${live(e)}</div><p class="sub">Păstrăm locurile 2 minute. Fiecare persoană își plătește separat biletul.</p>
 <form data-form="reserve" data-event="${esc(e.id)}"><fieldset><legend>Nume pe bilete</legend>${names.map((n,i)=>`<div class="name"><label for="mem${i}">${String(i+1).padStart(2,'0')}</label><input id="mem${i}" name="member" aria-label="Nume persoana ${i+1}" maxlength="60" required value="${esc(n)}">${names.length>1?`<button type="button" data-remove="${i}" aria-label="Elimină persoana ${i+1}">×</button>`:''}</div>`).join('')}</fieldset>${names.length<4?'<button type="button" class="textBtn" data-add>+ Adaugă o persoană</button>':''}
 <p class="total"><span>Total grup</span><b>${e.price*names.length} lei</b></p><button class="btn full" data-reserve ${e.available<names.length?'disabled':''}>Rezervă ${names.length===1?'1 loc':names.length+' locuri'} →</button>${e.available<names.length?'<p class="sub">Nu sunt suficiente locuri pentru acest grup.</p>':''}</form></section></div>`}
const badges={held:'În așteptare',failed:'Plată refuzată',paid:'Bilet emis',expired:'Loc eliberat'};
const unpaid=m=>['held','failed'].includes(m.status);
function voucher(g,m,e){return `<div class="voucher"><div class="barcode" aria-hidden="true"></div><div><small>BILET DEMO · ${esc(e.city)}</small><strong>${esc(m.ticketId)}</strong></div></div>`}
function groupPage(g){const e=byId(g.eventId),open=g.members.some(unpaid);
 return `${back('bilete','Biletele mele')}<div class="pageTitle">${eyebrow('REZERVARE / PLĂȚI SIMULATE')}<h1>${esc(e.title)}</h1>${meta(e)}</div><div class="split membersplit"><section><div class="slimTitle"><h2>Grupul tău</h2><span class="edition">${g.members.length} PERS.</span></div>
 ${g.members.map((m,i)=>`<article class="person" data-member="${esc(m.id)}" data-status="${esc(m.status)}"><div class="personTop"><span class="num">${String(i+1).padStart(2,'0')}</span><h3>${esc(m.name)}</h3><span class="badge ${esc(m.status)}">${badges[m.status]}</span></div>
 ${m.status==='paid'?voucher(g,m,e):unpaid(m)?`<div class="actions"><button class="btn mini" data-pay="ok" data-id="${esc(m.id)}">${m.status==='failed'?'Reîncearcă plata':'Plătește'} · ${e.price} lei</button>${m.status==='held'?`<button class="textBtn" data-pay="declined" data-id="${esc(m.id)}">Simulează refuz</button>`:''}</div>`:'<p class="sub">Intervalul de plată s-a încheiat. Locul a revenit în stoc.</p>'}</article>`).join('')}</section>
 <aside class="panel">${eyebrow('FIȘA REZERVĂRII')}<h2>${open?'Timp de plată':'Rezervare încheiată'}</h2>${open?`<div class="timer" data-clock="${g.deadline}">02:00</div>`:''}<p>${g.members.filter(m=>m.status==='paid').length} din ${g.members.length} bilete emise</p><p class="sub">${open?'Locurile neplătite se eliberează la expirare. Biletele emise rămân valabile.':'Biletele emise rămân disponibile în „Biletele mele”.'}</p><div class="rule">${live(e)}</div>${open?'<button class="textBtn" data-expire>Simulează expirarea →</button>':link('eveniment/'+ref(e.id),'Înapoi la eveniment →','textBtn')}</aside></div>`}
function tickets(){return `<div class="pageTitle">${eyebrow('PARTICIPANT / PORTOFEL LOCAL')}<h1>Biletele mele</h1><p>Rezervările și biletele salvate în acest browser.</p></div>${S.groups.length?S.groups.map(g=>{const e=byId(g.eventId);return `<a class="groupLink" href="#grup/${ref(g.id)}"><div>${eyebrow(esc(e.city))}<h3>${esc(e.title)}</h3><p class="sub">${g.members.map(m=>esc(m.name)).join(' · ')}</p></div><b>${g.members.filter(m=>m.status==='paid').length}/${g.members.length} emise ↗</b></a>`}).join(''):`<div class="panel"><h2>Primul bilet începe în agendă.</h2><p>Alege un eveniment și rezervă un loc pentru tine sau gașca ta.</p>${link('agenda','Descoperă evenimentele ↗')}</div>`}`}
function desk(){const e=byId(deskEvent)||S.events[0], log=S.log.filter(l=>l.eventId===e.id);
 return `<div class="pageTitle deskTitle"><div>${eyebrow('ORGANIZATOR / SPAȚIU DEMO')}<h1>Birou organizator</h1><p>Publică evenimente și urmărește fiecare loc din sală.</p></div><button class="btn" data-new aria-expanded="${showNew}">${showNew?'Închide formularul':'＋ Creează eveniment'}</button></div>
 ${showNew?`<form class="panel newForm" data-form="create"><h2>Publică un eveniment</h2><div class="formGrid">${[['title','Titlu','text'],['organizer','Organizator','text'],['city','Oraș','text'],['date','Data','date'],['price','Preț / persoană (lei)','number'],['capacity','Capacitate (locuri)','number']].map(([k,l,t])=>`<label>${l}<input name="${k}" type="${t}" ${t==='number'?`min="${k==='price'?0:1}" step="1"`:''} required value="${esc(draft[k]??'')}"></label>`).join('')}</div><button class="btn" data-publish>Publică în agendă ↗</button></form>`:''}
 <section class="panel deskPanel"><label class="eyebrow" for="deskEvent">EVENIMENT URMĂRIT</label><select id="deskEvent" data-desk-event>${S.events.map(v=>`<option value="${esc(v.id)}" ${v.id===e.id?'selected':''}>${esc(v.title)}</option>`).join('')}</select>${meta(e)}<div class="metrics">${[[e.available,'Locuri libere'],[e.held,'Rezervate'],[e.issued,'Bilete emise'],[e.issued*e.price+' lei','Vânzări simulate']].map(([n,l])=>`<div><b>${n}</b><span>${l}</span></div>`).join('')}</div><div class="balance">Inventar: ${e.available} libere + ${e.held} rezervate + ${e.issued} emise = ${e.capacity} locuri</div></section>
 <div class="sectionTitle"><div>${eyebrow('REGISTRU / ÎN ORDINE INVERSĂ')}<h2>Activitate recentă</h2></div></div><ol class="timeline">${log.map(l=>`<li><time>${new Date(l.at).toLocaleTimeString('ro-RO',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</time><span>${esc(l.text)}</span></li>`).join('')||'<li>Nu există încă activitate.</li>'}</ol><div class="reset">${resetOpen?'<p>Se vor șterge toate rezervările și evenimentele create în acest browser.</p><button class="textBtn" data-confirm-reset>Confirmă resetarea</button> · <button class="textBtn" data-reset>Anulează</button>':'<button class="textBtn" data-reset>Resetează demonstrația</button>'}</div>`}
function route(){const [p='agenda',raw='']=location.hash.slice(1).split('/');let id;try{id=decodeURIComponent(raw)}catch{id=''}return [p||'agenda',id]}
function render(){if(!S)return;const [p,id]=route(), k=p+'/'+id,changed=k!==renderedRoute;
 if(changed&&p==='eveniment'){names=['Tu','Mara','Vlad'].slice(0,Math.max(1,byId(id)?.available??3))}
 const focused=document.activeElement;const focusKey=!changed&&main.contains(focused)?focused.outerHTML?.split('>')[0]:null;
 const selection=focusKey&&focused.tagName==='INPUT'&&focused.type==='text'?[focused.selectionStart,focused.selectionEnd]:null;
 let content=p==='agenda'?agenda():p==='eveniment'&&byId(id)?eventPage(byId(id)):p==='grup'&&group(id)?groupPage(group(id)):p==='bilete'?tickets():p==='birou'?desk():`<h1>Pagina nu a fost găsită.</h1>${link('agenda','Înapoi la agendă')}`;
 main.innerHTML=content;
 if(p==='birou'){
   const e=byId(deskEvent)||S.events[0], box=document.createElement('div');box.className='shareBox';
   box.innerHTML=`<button class="textBtn" data-share>Copiază invitația ↗</button> · ${link('eveniment/'+ref(e.id),'Vezi fișa publică →','textBtn')}<p class="sub">Invitația distribuie fișa evenimentului. Stocul este simulat separat în fiecare browser.</p><input data-invite-url hidden readonly aria-label="Adresa invitației">`;
   box.querySelector('input').value=invitationURL(e);main.querySelector('.deskPanel').append(box);
   main.querySelector('.deskPanel').insertAdjacentHTML('beforeend','<div class="rule"><a class="textBtn" href="./repetitie.html"><u>Repetiție de on-sale</u></a><p class="sub">Simulează deschiderea vânzărilor și vezi câte bilete se emit dacă plățile se întrerup.</p></div>')
 }
 document.querySelectorAll('[data-nav]').forEach(a=>{if(a.dataset.nav===({eveniment:'agenda',grup:'bilete'}[p]||p))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')});
 if(changed){window.scrollTo(0,0);main.focus({preventScroll:true})}else if(focusKey){const el=[...main.querySelectorAll('a,button,input,select')].find(x=>x.outerHTML.split('>')[0]===focusKey)||(focused.name&&[...main.querySelectorAll('input')].find(x=>x.name===focused.name&&x.id===focused.id));el?.focus({preventScroll:true});if(el&&selection)el.setSelectionRange(...selection)}
 document.title=(main.querySelector('h1')?.textContent||'Agendă')+' · EPS Împreună';renderedRoute=k;tick(false)}
function tick(refresh=true){if(!S)return;const now=Date.now()+clockDiff;
 for(const el of main.querySelectorAll('[data-clock]')){const t=Math.max(0,Math.ceil((+el.dataset.clock-now)/1000));el.textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')}
 if(refresh&&!document.hidden&&S.groups.some(g=>g.deadline<=now&&g.members.some(unpaid)))sync()}
async function sync(){if(!snapshot||busy||syncing)return;syncing=true;const v=version;try{const n=await snapshot();if(v!==version||busy)return;const changed=!S||JSON.stringify([S.events,S.groups,S.log])!==JSON.stringify([n.events,n.groups,n.log]);S=n;clockDiff=n.now-Date.now();if(changed)render()}catch(err){alertText(err.message)}finally{syncing=false}}
async function command(type,payload,done){if(busy)return;busy=true;version++;main.setAttribute('aria-busy','true');try{S=await act(type,payload);clockDiff=S.now-Date.now();done?.();render()}catch(e){alertText(e.message)}finally{busy=false;main.removeAttribute('aria-busy');sync()}}
main.addEventListener('input',e=>{if(e.target.name==='member') names=[...main.querySelectorAll('[name=member]')].map(i=>i.value);if(e.target.closest('[data-form=create]'))draft[e.target.name]=e.target.value});
main.addEventListener('change',e=>{if(e.target.matches('[data-desk-event]')){deskEvent=e.target.value;render()}});
main.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||busy)return;const d=b.dataset,[,id]=route();
 if('add'in d){names.push('');render();main.querySelector('#mem'+(names.length-1)).focus()}
 if('remove'in d){names.splice(+d.remove,1);render();main.querySelector('#mem'+Math.min(+d.remove,names.length-1)).focus()}
 if('pay'in d) command('pay',{groupId:id,memberId:d.id,outcome:d.pay},()=>alertText(d.pay==='ok'?'Plată acceptată. Biletul a fost emis.':'Plată refuzată. Poți reîncerca înainte de expirare.'));
 if('expire'in d)command('expire',{groupId:id},()=>alertText('Timp expirat. Locurile neplătite au revenit în stoc.'));
 if('share'in d){const input=main.querySelector('[data-invite-url]');input.hidden=false;input.focus();input.select();(async()=>{try{await navigator.clipboard.writeText(input.value);alertText('Invitație copiată. Trimite linkul grupului tău.')}catch{alertText('Copiază adresa selectată pentru a trimite invitația.')}})()}
 if('new'in d){showNew=!showNew;render();if(showNew)main.querySelector('[name=title]').focus()}
 if('reset'in d){resetOpen=!resetOpen;render()}
 if('confirmReset'in d)command('reset',{},()=>{resetOpen=showNew=false;draft={};deskEvent='';alertText('Demonstrația a fost resetată.')})});
main.addEventListener('submit',e=>{e.preventDefault();const f=e.target,fd=new FormData(f);if(f.dataset.form==='reserve'){command('reserve',{eventId:f.dataset.event,names:fd.getAll('member')},()=>{go('grup/'+ref(S.groups[0].id));alertText('Locurile sunt rezervate pentru 2 minute.')})}
 else{const before=new Set(S.events.map(e=>e.id));command('createEvent',{...Object.fromEntries(fd),price:+fd.get('price'),capacity:+fd.get('capacity')},()=>{deskEvent=S.events.find(e=>!before.has(e.id))?.id;draft={};showNew=false;alertText('Eveniment publicat în agendă.')})}});
window.addEventListener('hashchange',render);window.addEventListener('focus',sync);window.addEventListener('storage',sync);document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
document.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus()};
try{({snapshot,act}=await import('./engine.mjs'));S=await snapshot();
 if(new URL(location.href).searchParams.has('inv')){
   const spec=readInvitation(), url=new URL(location.href);url.searchParams.delete('inv');
   try{if(!spec)throw Error('Invitația nu mai este disponibilă. Poți alege un eveniment din agendă.');
     let e=matchingEvent(S.events,spec);if(!e){S=await act('createEvent',spec);e=matchingEvent(S.events,spec)}
     url.hash='eveniment/'+ref(e.id);alertText('Ai deschis o invitație. Alege persoanele pentru rezervare.')
   }catch(err){alertText(err.message)}
   history.replaceState(null,'',url)
 }
 clockDiff=S.now-Date.now();render();setInterval(tick,500);setInterval(()=>{if(!document.hidden)sync()},4000)}catch(e){main.innerHTML='<h1>Agenda nu a putut fi deschisă.</h1><p>Reîncarcă pagina și permite stocarea locală în browser.</p>';alertText(e.message)}
