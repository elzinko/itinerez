/* Tournées : un seul écran pour préparer, planifier et suivre (ancien Planning + ancienne liste).
   Bandeau de dates en pleine largeur, affichage Jour / Semaine / Sans date / Toutes, mêmes filtres partout.
   Les actions secondaires passent par des menus (bouton ▾) pour garder l'écran lisible. */

const MODES_T=[["jour","Jour"],["semaine","Semaine"],["sansdate","Sans date"],["toutes","Toutes"]];
/** Jour proposé pour une nouvelle tournée : le jour affiché, sinon aucun (tournée à planifier). */
const jourCourant=()=>S.view==="tournees"&&(S.tmode||"jour")==="jour"?S.pday:"";
function filtreTour(t){const q=(S.tq||"").toLowerCase();
 return(!q||(tName(t)+" "+CAMn(t.cam)+" "+equipe(t).join(" ")+" "+t.ids.map(i=>G(i)?fullName(G(i)):"").join(" ")).toLowerCase().includes(q))
  &&(!S.tch||t.ch===S.tch)&&(!S.tcam||t.cam===S.tcam)&&(!S.tst||statut(t)[0]===S.tst)}

/** Petit menu déroulant : un bouton, une liste d'actions. Fermé par un clic ailleurs. */
function menuBtn(cle,label,items,cls=""){const o=S.menu===cle;
 return `<div class="mwrap"><button class="btn ${cls}" data-act="menu" data-m="${cle}" aria-haspopup="menu" aria-expanded="${o}">${label}<span class="caret">▾</span></button>
 ${o?`<div class="menu" role="menu">${items.filter(Boolean).map(x=>x==="-"?'<hr>':`<button role="menuitem" data-act="${x.act}"${x.d?` data-d="${esc(x.d)}"`:""}${x.id?` data-id="${esc(x.id)}"`:""}${x.m?` data-m="${esc(x.m)}"`:""}${x.off?" disabled":""}>${x.ic||""}<span>${x.l}</span>${x.sub?`<small>${x.sub}</small>`:""}</button>`).join("")}</div>`:""}</div>`}

function bandeauDates(){
 const m=S.tmode||"jour",d=S.pday,nsd=TOURS.filter(t=>!t.date).length;
 const titre=m==="semaine"?`Semaine du ${new Date(S.pstart+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"long"})}`
  :new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 const avecJours=m==="jour"||m==="semaine";
 return `<div class="card pday"><div class="phead">
  <div class="seg tmode" role="group" aria-label="Affichage">${MODES_T.map(([k,l])=>`<button data-act="tmode" data-m="${k}" aria-pressed="${m===k}">${l}${k==="sansdate"&&nsd?` <span class="badge">${nsd}</span>`:""}</button>`).join("")}</div>
  ${avecJours?`${m==="semaine"?`<span class="wnav"><button class="btn ghost sm" data-act="pwk" data-n="-7" aria-label="Semaine précédente">${I.prev}</button><b>${titre}</b><button class="btn ghost sm" data-act="pwk" data-n="7" aria-label="Semaine suivante">${I.next}</button></span><span class="grow"></span>`:`<b class="dname">${titre}</b>`}<button class="btn sm ghost" data-act="pday" data-d="${TODAY}" ${(m==="jour"?d===TODAY:monday(TODAY)===S.pstart)?'style="visibility:hidden"':""}>Aujourd'hui</button>
  <button class="btn sm" data-act="cal" aria-expanded="${!!S.cal}" aria-label="Calendrier">${I.cal}<span class="lbl">Calendrier</span></button>${S.cal?calPop(d):""}`:`<span class="grow"></span>`}</div>
  ${m==="jour"?`<div class="strip"><button class="btn ghost sar" data-act="pwk" data-n="-7" aria-label="Semaine précédente">${I.prev}</button>
  <div class="days">${[0,1,2,3,4,5,6].map(n=>{const x=addDays(S.pstart,n),dt=new Date(x+"T12:00:00"),c=TOURS.filter(t=>t.date===x&&filtreTour(t)).length;
   return `<button class="dcell ${m==="jour"&&x===d?"on":""} ${x===TODAY?"today":""}" data-act="pday" data-d="${x}"><span class="wd">${dt.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".","")}</span><b>${dt.getDate()}</b><span class="mo2">${dt.toLocaleDateString("fr-FR",{month:"short"}).replace(".","")}</span><span class="dots">${c?Array(Math.min(c,4)).fill('<i></i>').join(""):""}</span></button>`}).join("")}</div>
  <button class="btn ghost sar" data-act="pwk" data-n="7" aria-label="Semaine suivante">${I.next}</button></div>`:""}</div>`}

function outilsTournees(n){const nf=[S.tch,S.tcam,S.tst].filter(Boolean).length;
 return `<div class="tool"><div class="search">${I.search}<input type="search" id="tq" placeholder="Commune, chauffeur, camion, client…" value="${esc(S.tq)}" autocomplete="off"></div>
 <div class="fwrap"><button class="btn ${nf?"on":""}" data-act="tfilt" aria-expanded="${!!S.tfo}">${I.sort}Filtres${nf?`<span class="badge">${nf}</span>`:""}</button>
 ${S.tfo?`<div class="fpop"><label class="f">Chauffeur<select id="tch"><option value="">Tous</option>${CH.map(c=>`<option value="${c.id}" ${S.tch===c.id?"selected":""}>${esc(c.nom)}</option>`).join("")}</select></label>
  <label class="f">Camion<select id="tcam"><option value="">Tous</option>${CAM.map(c=>`<option value="${c.id}" ${S.tcam===c.id?"selected":""}>${esc(c.nom)}</option>`).join("")}</select></label>
  <div class="f"><span>Statut</span><div class="chips">${["Non planifiée","Brouillon","Programmée","Envoyée","En cours","Terminée"].map(x=>`<button class="chip ${S.tst===x?"sp":""}" data-act="tstat" data-v="${x}">${x}</button>`).join("")}</div></div>
  <div class="between"><button class="btn ghost sm" data-act="tclear" ${nf?"":"disabled"}>Tout effacer</button><button class="btn pri sm" data-act="tfilt">Voir ${n} tournée${n>1?"s":""}</button></div></div>`:""}</div></div>`}

function tournees(){
 const m=S.tmode||"jour",d=S.pday,past=m==="jour"&&d<TODAY;
 const nouv=menuBtn("nouv",`${I.plus}Nouvelle tournée`,[
  {act:"newTour",l:m==="jour"?`Nouvelle tournée le ${fdate(d)}`:"Nouvelle tournée sans date",ic:I.plus},
  ...MODELES.map(x=>({act:"lancerModele",id:x.id,l:`Lancer « ${esc(nomModele(x))} »`,sub:`${x.ids.length} client${x.ids.length>1?"s":""}${m==="jour"?" · le "+fdate(d):""}`,ic:I.route})),
  "-",{act:"newModele",l:"Nouvelle tournée type",ic:I.copy}],"pri");
 let rows,corps;
 if(m==="jour"){rows=dayTours(d).filter(filtreTour);corps=vueJour(d,rows,past)}
 else if(m==="semaine"){rows=TOURS.filter(t=>t.date>=S.pstart&&t.date<=addDays(S.pstart,6)&&filtreTour(t));corps=vueSemaine()}
 else{rows=TOURS.filter(t=>(m==="toutes"||!t.date)&&filtreTour(t)).sort((a,b)=>(!a.date?-1:!b.date?1:b.date.localeCompare(a.date)));corps=tableTournees(rows,m==="sansdate")}
 return `<div class="head"><div><h2>Tournées</h2><p class="lead small">Préparez les tournées, posez-les sur un jour, puis envoyez-les aux chauffeurs.</p></div>${nouv}</div>
 ${chargeCarte()}${bandeauDates()}${outilsTournees(rows.length)}${corps}
 ${m==="sansdate"||m==="toutes"?carteModeles():""}`}

/* ---------- Jour ---------- */
function vueJour(d,ts,past){
 const tous=dayTours(d),unp=TOURS.filter(t=>!t.date&&filtreTour(t)),todo=tous.filter(t=>!partie(t)),rdy=todo.filter(t=>t.ch&&t.cam),prog=todo.filter(t=>t.prog),iss=dayIssues(tous);
 const people=new Set(tous.flatMap(t=>[t.ch,...(t.eq||[])])),freeCh=CH.filter(c=>!people.has(c.id)),freeEq=EQ.filter(x=>!people.has(x.id)),freeCam=CAM.filter(c=>!tous.some(t=>t.cam===c.id));
 const veille=d>TODAY,jourj=d>=TODAY,n=rdy.length,s=n>1?"s":"";
 const envoi=past||!todo.length?"":menuBtn("envoi",`Envoyer${n?` ${n} tournée${s}`:""}`,[
  {act:"launchDay",m:"now",l:"Envoyer maintenant",sub:"Chaque chauffeur reçoit la sienne",off:!n},
  veille&&{act:"launchDay",m:"veille",l:"Programmer la veille à 18 h",off:!n},
  jourj&&{act:"launchDay",m:"jourj",l:"Programmer le jour même à 6 h",off:!n},
  prog.length&&"-",prog.length&&{act:"unprog",l:`Annuler la programmation (${prog.length})`}],n?"pri":"");
 const resume=`<span>${ts.length} tournée${ts.length>1?"s":""}</span><span>${ts.reduce((a,t)=>a+t.ids.length,0)} clients</span><span>${nb(ts.reduce((a,t)=>a+km(seq(t)),0))} km</span><span>${people.size} personne${people.size>1?"s":""}</span>`;
 const etat=todo.length?`${todo.length} pas encore envoyée${todo.length>1?"s":""}${prog.length?`, ${prog.length} programmée${prog.length>1?"s":""}`:""}${n<todo.length?` · ${todo.length-n} sans camion ou chauffeur`:""}`:tous.length?"Toutes envoyées":"";
 return `<div class="jbar"><div class="jres">${tous.length?resume:'<span class="muted">Aucune tournée ce jour.</span>'}${etat?`<span class="muted">${etat}</span>`:""}</div>${envoi}</div>
 ${iss.length?`<details class="card warnc" ${iss.length<=3?"open":""}><summary><b>${I.warn}${iss.length} point${iss.length>1?"s":""} à vérifier</b></summary><ul>${iss.map(x=>`<li>${x}</li>`).join("")}</ul></details>`:""}
 <div class="jgrid"><div class="pgrid">${ts.map(carteTour).join("")}${ts.length?"":`<div class="empty small">${tous.length?"Aucune tournée ne correspond aux filtres.":past?"Aucune tournée ce jour.":"Rien de prévu ce jour. Utilisez « Nouvelle tournée » ou posez une tournée sans date ci-contre."}</div>`}</div>
 <aside class="jside">
  ${unp.length&&!past?`<div class="card"><div class="between"><h3>Sans date</h3><span class="chip">${unp.length}</span></div>
   <ul class="unp">${unp.map(t=>`<li><button class="go" data-tour="${t.id}"><b>${esc(tName(t))}</b><span>${t.ids.length} client${t.ids.length>1?"s":""} · ${nb(km(seq(t)))} km${t.ch?" · "+esc(CHn(t.ch)):""}</span></button><button class="btn sm" data-act="planOn" data-id="${t.id}" title="Poser cette tournée le ${fdate(d)}">${I.plus}${fdate(d)}</button></li>`).join("")}</ul></div>`:""}
  <div class="card"><h3>Disponibles</h3><p class="small dispo"><span>${I.users}${freeCh.length?freeCh.map(c=>esc(c.nom)).join(", "):"Tous les chauffeurs sont pris"}</span>
   <span>${I.users}${freeEq.length?freeEq.map(c=>esc(c.nom)).join(", "):"Tous les équipiers sont pris"}</span><span>${I.truck}${freeCam.length?freeCam.map(c=>esc(c.nom)).join(", "):"Tous les camions sont pris"}</span></p></div>
 </aside></div>`}
function carteTour(t){const [l,c]=statut(t);
 return `<button class="fitem tcard" data-tour="${t.id}"><span class="between" style="color:var(--ink)"><b>${typeChip(t.type,true)} ${esc(tName(t))}</b>${importChip(t)||`<span class="chip ${c}">${l}</span>`}</span>
  <span class="crew">${I.truck}<b>${esc(CAMn(t.cam))}</b>${t.cam&&CAM.find(x=>x.id===t.cam)?`<span>${esc(CAM.find(x=>x.id===t.cam).desc||"")}</span>`:""}</span>
  <span class="crew">${I.users}<span><b>${esc(CHn(t.ch))}</b>${t.eq&&t.eq.length?" + "+t.eq.map(PN).map(esc).join(", "):' <span class="chip warn">sans équipier</span>'}</span></span>
  <span class="small muted">${t.ids.length} client${t.ids.length>1?"s":""} · ${nb(km(seq(t)))} km · ${fdur(duree(seq(t)))}${t.dech&&D(t.dech)?" · fin : "+esc(D(t.dech).nom):""}</span>
  ${t.prog&&!partie(t)?`<span class="crew" style="color:var(--warn)">${I.clock}Envoi programmé : ${PROG[t.prog].toLowerCase()}</span>`:""}${partie(t)?progBar(t):""}</button>`}

/* ---------- Semaine : coup d'œil du planning ---------- */
function vueSemaine(){
 return `<div class="semaine">${[0,1,2,3,4,5,6].map(n=>{const x=addDays(S.pstart,n),dt=new Date(x+"T12:00:00"),ts=dayTours(x).filter(filtreTour);
  return `<div class="scol ${x===TODAY?"today":""}"><button class="shead" data-act="voirJour" data-d="${x}" title="Voir ce jour"><span>${dt.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".","")}</span><b>${dt.getDate()}</b></button>
  ${ts.map(t=>{const [l,c]=statut(t);return `<button class="smini ${c}" data-tour="${t.id}" title="${esc(l)}"><b>${esc(tName(t))}</b><span>${esc(CHn(t.ch))} · ${esc(CAMn(t.cam))}</span><span>${t.ids.length} cl. · ${l}</span></button>`}).join("")||'<span class="small muted svide">—</span>'}</div>`}).join("")}</div>`}

/* ---------- Sans date / Toutes : tableau ---------- */
function tableTournees(rows,sansDate){
 return rows.length?`<div class="tblw"><table class="dt"><thead><tr>${sansDate?"":"<th>Date</th>"}<th>Communes</th><th>Camion</th><th>Équipe</th><th>Clients</th><th class="hm">Distance</th><th>Statut</th>${sansDate?"<th></th>":'<th class="hm">Avancement</th>'}</tr></thead>
 <tbody>${rows.map(t=>{const [l,c]=statut(t);return `<tr data-tour="${t.id}">${sansDate?"":`<td class="nw mono small">${fdate(t.date)}</td>`}<td class="lead1">${typeChip(t.type,true)} <b>${esc(tName(t))}</b></td><td><span class="chip">${esc(CAMn(t.cam))}</span></td><td>${crewCell(t)}</td><td class="mono">${t.ids.length}<span class="mo"> clients</span></td><td class="hm mono nw">${nb(km(seq(t)))} km</td><td>${importChip(t)||`<span class="chip ${c}">${l}</span>`}</td>
 ${sansDate?`<td class="nw small muted">Ouvrir pour choisir le jour</td>`:`<td class="hm"><div class="bar">${progBar(t)}</div></td>`}</tr>`}).join("")}</tbody></table></div>
 <span class="foot-count">${rows.length} tournée${rows.length>1?"s":""}</span>`
 :`<div class="empty">${sansDate?"Aucune tournée sans date.":"Aucune tournée ne correspond."}</div>`}

async function actionTournees(a,el){
 switch(a){
  case "menu":S.menu=S.menu===el.dataset.m?null:el.dataset.m;render();return true;
  case "tmode":S.tmode=el.dataset.m;S.cal=null;S.menu=null;if(S.tmode==="semaine")S.pstart=monday(S.pday);render();return true;
  case "voirJour":S.pday=el.dataset.d;S.tmode="jour";render();return true;
 }
 return false}
document.addEventListener("click",e=>{if(S.menu&&!e.target.closest(".mwrap")){S.menu=null;render()}},true);
