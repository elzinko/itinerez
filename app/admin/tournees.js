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
 const titre=new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
 return `<div class="card pday"><div class="phead">
  <div class="seg tmode" role="group" aria-label="Tournées affichées">${MODES_T.map(([k,l])=>`<button data-act="tmode" data-m="${k}" aria-pressed="${m===k}">${l}${k==="sansdate"&&nsd?` <span class="badge">${nsd}</span>`:""}</button>`).join("")}</div>
  <b class="dname">${titre}</b><button class="btn sm ghost" data-act="pday" data-d="${TODAY}" ${d===TODAY?'style="visibility:hidden"':""}>Aujourd'hui</button>
  <button class="btn sm" data-act="cal" aria-expanded="${!!S.cal}" aria-label="Calendrier">${I.cal}<span class="lbl">Calendrier</span></button>${S.cal?calPop(d):""}</div>
  <div class="strip"><button class="btn ghost sar" data-act="pwk" data-n="-7" aria-label="Semaine précédente">${I.prev}</button>
  <div class="days ${m==="semaine"?"wk":""}">${[0,1,2,3,4,5,6].map(n=>{const x=addDays(S.pstart,n),dt=new Date(x+"T12:00:00"),c=TOURS.filter(t=>t.date===x&&filtreTour(t)).length;
   return `<button class="dcell ${x===d?"on":""} ${x===TODAY?"today":""}" data-act="pday" data-d="${x}"><span class="wd">${dt.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".","")}</span><b>${dt.getDate()}</b><span class="mo2">${dt.toLocaleDateString("fr-FR",{month:"short"}).replace(".","")}</span><span class="dots">${c?Array(Math.min(c,4)).fill('<i></i>').join(""):""}</span></button>`}).join("")}</div>
  <button class="btn ghost sar" data-act="pwk" data-n="7" aria-label="Semaine suivante">${I.next}</button></div></div>`}

function outilsTournees(n){const nf=[S.tch,S.tcam,S.tst].filter(Boolean).length;
 return `<div class="tool"><div class="search">${I.search}<input type="search" id="tq" placeholder="Commune, chauffeur, véhicule, client…" value="${esc(S.tq)}" autocomplete="off"></div>
 <div class="fwrap"><button class="btn ${nf?"on":""}" data-act="tfilt" aria-expanded="${!!S.tfo}">${I.sort}Filtres${nf?`<span class="badge">${nf}</span>`:""}</button>
 ${S.tfo?`<div class="fpop"><label class="f">Chauffeur<select id="tch"><option value="">Tous</option>${CH.map(c=>`<option value="${c.id}" ${S.tch===c.id?"selected":""}>${esc(c.nom)}</option>`).join("")}</select></label>
  <label class="f">Véhicule<select id="tcam"><option value="">Tous</option>${CAM.map(c=>`<option value="${c.id}" ${S.tcam===c.id?"selected":""}>${esc(c.nom)}</option>`).join("")}</select></label>
  <div class="f"><span>Statut</span><div class="chips">${["Non planifiée","Brouillon","Programmée","Envoyée","En cours","Terminée"].map(x=>`<button class="chip ${S.tst===x?"sp":""}" data-act="tstat" data-v="${x}">${x}</button>`).join("")}</div></div>
  <div class="between"><button class="btn ghost sm" data-act="tclear" ${nf?"":"disabled"}>Tout effacer</button><button class="btn pri sm" data-act="tfilt">Voir ${n} tournée${n>1?"s":""}</button></div></div>`:""}</div></div>`}

/** Tournées affichées : le sélecteur ne fait que filtrer, la mise en page ne change jamais. */
function tourneesAffichees(){const m=S.tmode||"jour",fin=addDays(S.pstart,6);
 return TOURS.filter(t=>filtreTour(t)&&(m==="jour"?t.date===S.pday:m==="semaine"?t.date>=S.pstart&&t.date<=fin:m==="sansdate"?!t.date:true))
  .sort((a,b)=>(!a.date?-1:!b.date?1:m==="toutes"?b.date.localeCompare(a.date):a.date.localeCompare(b.date))||CHn(a.ch).localeCompare(CHn(b.ch)))}
const LIB_MODE={jour:d=>"le "+fdate(d),semaine:()=>"cette semaine",sansdate:()=>"sans date",toutes:()=>"au total"};

function tournees(){
 const m=S.tmode||"jour",d=S.pday,rows=tourneesAffichees();
 // Nouvelle tournée : au jour affiché (Jour), sans date sinon ; la date se change ensuite dans la tournée.
 const nouv=MODELES.length?menuBtn("nouv",`${I.plus}Nouvelle tournée`,[
  {act:"newTour",l:"Nouvelle tournée",ic:I.plus},"-",
  ...MODELES.map(x=>({act:"lancerModele",id:x.id,l:`Lancer « ${esc(nomModele(x))} »`,sub:`${x.ids.length} client${x.ids.length>1?"s":""}`,ic:I.route}))],"pri")
  :`<button class="btn pri" data-act="newTour">${I.plus}Nouvelle tournée</button>`;
 // Envoi : toujours pour le jour choisi dans le bandeau.
 const tous=dayTours(d),todo=tous.filter(t=>!partie(t)),rdy=todo.filter(t=>t.ch&&t.cam),prog=todo.filter(t=>t.prog),n=rdy.length,past=d<TODAY;
 const envoi=menuBtn("envoi",`Envoyer le ${fdate(d)}${n?` (${n})`:""}`,[
  {act:"launchDay",m:"now",l:"Envoyer maintenant",sub:"Chaque chauffeur reçoit la sienne",off:!n||past},
  {act:"launchDay",m:"veille",l:"Programmer la veille à 18 h",off:!n||d<=TODAY},
  {act:"launchDay",m:"jourj",l:"Programmer le jour même à 6 h",off:!n||past},
  "-",{act:"unprog",l:`Annuler la programmation${prog.length?` (${prog.length})`:""}`,off:!prog.length}],n&&!past?"pri":"");
 const iss=dayIssues(tous),people=new Set(tous.flatMap(t=>[t.ch,...(t.eq||[])]));
 const freeCh=CH.filter(c=>!people.has(c.id)),freeEq=EQ.filter(x=>!people.has(x.id)),freeCam=CAM.filter(c=>!tous.some(t=>t.cam===c.id));
 const nb2=(k,l)=>`${k} ${l}${k>1?"s":""}`;
 return `<div class="head"><div><h2>Tournées</h2><p class="lead small">Préparez les tournées, posez-les sur un jour, puis envoyez-les aux chauffeurs.</p></div><div class="row"><label class="btn" for="phTour" title="Chaque fiche lue devient un client de la nouvelle tournée">${I.cam}Importer<span class="pc"> une tournée</span></label><input type="file" id="phTour" accept="image/*,application/pdf" multiple hidden>${nouv}</div></div>
 ${chargeCarte()}${bandeauDates()}${outilsTournees(rows.length)}
 <div class="jbar"><div class="jres"><span>${nb2(rows.length,"tournée")} ${LIB_MODE[m](d)}</span><span>${nb2(rows.reduce((a,t)=>a+t.ids.length,0),"client")}</span><span>${nb(rows.reduce((a,t)=>a+km(seq(t)),0))} km</span></div>${envoi}</div>
 <div class="jgrid"><div>${tableTournees(rows,m)}</div>
 <aside class="jside">
  <div class="card"><h3>Le ${fdate(d)}</h3><p class="small dispo"><span>${I.route}${nb2(tous.length,"tournée")}${todo.length?`, ${todo.length} à envoyer${prog.length?` dont ${prog.length} programmée${prog.length>1?"s":""}`:""}`:tous.length?", toutes envoyées":""}</span>
   <span>${I.users}${freeCh.length?"Libres : "+freeCh.map(c=>esc(c.nom)).join(", "):"Tous les chauffeurs sont pris"}</span>
   <span>${I.users}${freeEq.length?"Équipiers libres : "+freeEq.map(c=>esc(c.nom)).join(", "):"Tous les équipiers sont pris"}</span>
   <span>${I.truck}${freeCam.length?"Véhicules libres : "+freeCam.map(c=>esc(c.nom)).join(", "):"Tous les véhicules sont pris"}</span></p>
   ${iss.length?`<details class="warnc"><summary><b>${I.warn}${iss.length} point${iss.length>1?"s":""} à vérifier</b></summary><ul class="small">${iss.map(x=>`<li>${x}</li>`).join("")}</ul></details>`:""}</div>
  ${carteModeles()}
 </aside></div>`}

/* ---------- liste unique (même tableau quel que soit le filtre) ---------- */
function tableTournees(rows,m){
 return rows.length?`<div class="tblw"><table class="dt"><thead><tr><th>Date</th><th>Tournée</th><th>Véhicule</th><th>Équipe</th><th>Clients</th><th class="hm">Distance</th><th>Statut</th><th></th></tr></thead>
 <tbody>${rows.map(t=>{const [l,c]=statut(t);return `<tr data-tour="${t.id}"><td class="nw mono small">${t.date?fdate(t.date):'<span class="muted">—</span>'}</td><td class="lead1">${typeChip(t.type,true)} <b>${esc(tName(t))}</b></td><td><span class="chip">${esc(CAMn(t.cam))}</span></td><td>${crewCell(t)}</td><td class="mono">${t.ids.length}<span class="mo"> clients</span></td><td class="hm mono nw">${nb(km(seq(t)))} km</td><td>${importChip(t)||`<span class="chip ${c}">${l}</span>`}</td>
 <td class="nw">${!t.date?`<button class="btn sm" data-act="planOn" data-id="${t.id}" title="Poser cette tournée le ${fdate(S.pday)}">${I.plus}${fdate(S.pday)}</button>`:partie(t)?`<div class="bar">${progBar(t)}</div>`:""}</td></tr>`}).join("")}</tbody></table></div>`
 :`<div class="empty">${m==="jour"?`Aucune tournée le ${fdate(S.pday)}. « Nouvelle tournée », ou posez une tournée sans date sur ce jour.`:m==="semaine"?"Aucune tournée cette semaine.":m==="sansdate"?"Aucune tournée sans date.":"Aucune tournée ne correspond."}</div>`}

async function actionTournees(a,el){
 switch(a){
  case "menu":S.menu=S.menu===el.dataset.m?null:el.dataset.m;render();return true;
  case "tmode":S.tmode=el.dataset.m;S.cal=null;S.menu=null;render();return true;
 }
 return false}
document.addEventListener("click",e=>{if(S.menu&&!e.target.closest(".mwrap")){S.menu=null;render()}},true);
