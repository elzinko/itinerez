/* Appli chauffeur : connexion par code entreprise + nom + code, uniquement ses tournées.
   Les données passent par les fonctions chauffeur_* de la base (jamais les fiches complètes). */
const LS={get:k=>{try{return localStorage.getItem(k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}};
const sb=CONFIG.supabaseUrl&&typeof supabase!=="undefined"?supabase.createClient(CONFIG.supabaseUrl,CONFIG.supabaseCle,{auth:{persistSession:false}}):null;
const S={me:null,jeton:LS.get("ch-jeton"),ent:LS.get("ch-entreprise")||"",noms:null,pick:LS.get("ch-nom")||"",tour:null,mode:"un",entNom:"",charge:false};
const CT=()=>T(S.tour);
function render(){
 $("#sub").textContent=S.me?`${S.entNom?S.entNom+" · ":""}${CHn(S.me)}`:"Appli chauffeur";
 $("#topR").innerHTML=S.me?`<button class="btn ghost sm" data-act="logout">${I.out}Sortir</button>`:"";
 $("#main").innerHTML=!sb?`<div class="empty">Service pas encore configuré.</div>`:!S.me?(S.jeton&&!S.charge?`<div class="empty">Chargement…</div>`:login()):CT()?(S.synth?synthView():tourView()):S.past?pastView():S.pageCreation&&typeof pageCreation==="function"?pageCreation():home();
 $("#bottom").innerHTML=!(S.me&&CT()&&!S.synth&&S.mode==="un"&&seq(CT()).length)?"":CT().pointe&&!CT().parti?dockDep():dock();
 ajusterArret();monterCartes();
}
/* Fiche d'arrêt « Un par un » : même hauteur quel que soit le volet, jusqu'à la barre du bas ; le volet défile dedans s'il le faut. */
function ajusterArret(){const c=document.querySelector(".stepcard.plein");if(!c)return;const d=document.querySelector(".dock");
 const bas=innerHeight-(d?d.offsetHeight:0),h=Math.floor(bas-(c.getBoundingClientRect().top+scrollY)-10);c.style.height=Math.max(320,h)+"px"}
addEventListener("resize",()=>ajusterArret());
function login(){
 if(!S.noms)return `<div class="login"><h2>Connexion</h2><p class="lead">Tapez le code de votre entreprise. Le bureau vous l'a donné.</p>
  <label class="f">Code entreprise<input type="text" id="ent" class="mono" value="${esc(S.ent)}" autocomplete="organization" autocapitalize="characters" placeholder="ex. DUPONT-042" style="text-transform:uppercase;font-size:1.3rem"></label>
  <button class="btn pri full" data-act="ent">Continuer</button></div>`;
 return `<div class="login"><h2>Connexion</h2><p class="lead">Choisissez votre nom puis tapez votre code.</p>
 ${S.noms.length?`<div class="people">${S.noms.map(c=>`<button data-act="pick" data-id="${c.id}" aria-pressed="${S.pick===c.id}"><span class="av">${esc(c.nom[0]||"?")}</span>${esc(c.nom)}</button>`).join("")}</div>`:`<div class="empty">Aucun chauffeur dans cette entreprise pour l'instant.</div>`}
 <label class="f">Code à 4 chiffres<input type="password" id="pin" class="pin" inputmode="numeric" maxlength="6" autocomplete="off"></label>
 <button class="btn pri full" data-act="login" ${S.pick?"":"disabled"}>Se connecter</button>
 <button class="btn ghost sm" data-act="chEnt" style="align-self:center">Entreprise ${esc(S.ent)} · changer</button></div>`}
const longDate=d=>new Date(d+"T12:00:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
function card(t){const [l,c]=statut(t),d=Object.keys(t.st).length,o=(t.eq||[]).map(PN);
 return `<button class="tc" data-act="open" data-id="${t.id}">
 <span class="between"><span class="tdate">${longDate(t.date)}</span><span class="chip ${c}">${l}</span></span>
 ${t.nom?`<span class="tname">${esc(t.nom)}</span>`:""}
 <span class="kv"><span><b>${t.ids.length}</b>client${t.ids.length>1?"s":""}</span><span><b>${nb(km(seq(t)))}</b>km</span><span><b>${fdur(duree(seq(t),t))}</b>estimées</span></span>
 <span class="tl">${I.truck}<span>Véhicule <b>${esc(CAMn(t.cam))}</b></span></span>
 <span class="tl">${I.users}<span>${o.length?`Avec <b>${o.map(esc).join("</b> et <b>")}</b>`:"Seul à bord"}</span></span>
 ${d?`${progBar(t)}<span class="mono small muted">${d} / ${seq(t).length} étapes faites</span>`:""}</button>`}
function home(){
 const mine=TOURS.filter(t=>t.ch===S.me&&t.envoyee).sort((a,b)=>a.date.localeCompare(b.date));
 const todo=mine.filter(t=>statut(t)[0]!=="Terminée"),done=mine.filter(t=>statut(t)[0]==="Terminée");
 return `<h2>Mes tournées</h2>
 ${(()=>{const cr=typeof blocCreation==="function"?blocCreation():"";
  return todo.length||cr?`<ul class="flist">${cr?`<li>${cr}</li>`:""}${todo.map(t=>`<li>${card(t)}</li>`).join("")}</ul>`:`<div class="empty">Aucune tournée à faire.</div>`})()}
 ${done.length?`<button class="btn full" data-act="past">${I.clock}Tournées passées (${done.length})</button>`:""}`}
function pastView(){const done=TOURS.filter(t=>t.ch===S.me&&t.envoyee&&statut(t)[0]==="Terminée").sort((a,b)=>b.date.localeCompare(a.date));
 return `<button class="btn ghost sm" style="padding-left:2px;align-self:flex-start" data-act="home">← Mes tournées</button><h2>Tournées passées</h2>
 <ul class="flist">${done.map(t=>`<li>${card(t)}</li>`).join("")}</ul>`}
/* Étapes avant le départ en « Un par un » : Chargement (s'il y a du matériel) puis Départ. */
function etapesDep(t){const aCharger=!!chargement(t).length,et=[...(aCharger?["Chargement"]:[]),"Parcours","Départ"];
 return {aCharger,et,k:S.etapeDep&&S.etapeDep.id===t.id?Math.min(S.etapeDep.k,et.length-1):0}}
/* Barre du bas avant le départ, comme celle des fiches : précédent, action de l'étape, suivant. */
function dockDep(){const t=CT(),{et,k}=etapesDep(t),der=k===et.length-1;
 return `<div class="dock"><div class="dock-in">
 <button class="btn" data-act="etapeDep" data-k="${k-1}" aria-label="Étape précédente" ${k===0?"disabled":""}>${I.prev}</button>
 ${der?`<button class="btn pri large" data-act="pointer" data-q="depart">${I.truck}Je pars</button>`
  :`<button class="btn pri large" data-act="etapeDep" data-k="${k+1}">Suivant : ${et[k+1]}</button>`}
 <button class="btn" data-act="etapeDep" data-k="${k+1}" aria-label="Étape suivante" ${der?"disabled":""}>${I.next}</button>
 </div></div>`}
function tourView(){
 const t=CT();if(!seq(t).length)return `<button class="btn ghost sm" style="padding-left:2px;align-self:flex-start" data-act="home">← Mes tournées</button><div class="empty">Cette tournée ne contient aucun arrêt.</div>`;
 t.i=Math.min(Math.max(0,t.i||0),seq(t).length-1);const i=t.i,f=G(seq(t)[i]),st=t.st[f.id],done=Object.keys(t.st).length;
 /* « Un par un » avant le départ : chargement puis départ, un écran chacun. */
 if(S.mode==="un"&&t.pointe&&!t.parti){const {aCharger,et,k}=etapesDep(t),nomEt=et[k];
  return `<div class="entete-court"><button class="btn ghost sm" style="padding-left:2px" data-act="home" aria-label="Mes tournées">${I.prev}</button>
   <span class="small muted">${longDate(t.date)} · ${seq(t).length} arrêt${seq(t).length>1?"s":""}</span><button class="btn ghost sm" data-act="mode" data-m="tout">Parcours</button></div>
   ${et.length>1?`<div class="volets" role="tablist">${et.map((x,j)=>`<button role="tab" aria-selected="${j===k}" data-act="etapeDep" data-k="${j}">${j+1}. ${x}</button>`).join("")}</div>`:""}
   ${nomEt==="Chargement"?blocChargement(t,true)
    :nomEt==="Parcours"?`<div class="card parcours-dep"><span class="mono small muted">${seq(t).length} ARRÊTS · ${nb(km(seq(t)))} KM · ${fdur(duree(seq(t),t))}</span>
      <div class="map" style="flex:1 1 auto;min-height:200px">${mapSVG(seq(t),{h:"p",st:t.st})}</div>
      <ol class="mini-arrets">${seq(t).map((id,j)=>{const g=G(id);return `<li><b>${j+1}</b> ${esc(g.isDech?g.nom:fullName(g))} <span class="muted">· ${esc(g.ville||"")}</span></li>`}).join("")}</ol></div>`
    :`<div class="card" style="display:flex;flex-direction:column;gap:10px"><div class="crew">${I.truck}<span><b>${esc(CAMn(t.cam))}</b></span>${I.users}<span><b>${equipe(t).map(esc).join("</b>, <b>")}</b></span></div>
      ${aCharger?`<p class="small muted" style="margin:0">Chargement : ${(()=>{const l=chargement(t).filter(e=>e.sens==="l"),n=l.filter(e=>(t.charge||{})[e.k]).length;return n===l.length?"tout est coché":`${n} sur ${l.length} coché${n>1?"s":""}`})()}</p>`:""}
      ${blocDepart(t,true)}<p class="small muted" style="margin:0">La première fiche s'affichera quand vous toucherez « Je pars », en bas.</p></div>`}
   ${popupCharge(t)}`}
 /* « Un par un » une fois parti : en-tête réduit à une ligne, pour que chaque volet de l'arrêt tienne sur l'écran. */
 const seg=`<div class="seg" role="group" aria-label="Affichage"><button data-act="mode" data-m="un" aria-pressed="${S.mode==="un"}">Étape par étape</button><button data-act="mode" data-m="tout" aria-pressed="${S.mode==="tout"}">Parcours</button></div>`;
 if(S.mode==="un"&&t.pointe&&t.parti&&!t.rentre){
  const ouvert=S.corrDep===t.id||S.imprevu===t.id||retoursDe(t).some(r=>!r.fin);
  var head=`<div class="entete-court"><button class="btn ghost sm" style="padding-left:2px" data-act="home" aria-label="Mes tournées">${I.prev}</button>
   <span class="small muted"><b class="mono">${(t.i||0)+1}/${seq(t).length}</b> · ${esc(CAMn(t.cam))}${t.kmDep==null?` · <button class="lien-mini" data-act="corrDep">km ?</button>`:""}</span>
   <span class="grp"><button class="btn ghost sm" data-act="imprevu" aria-label="Retour au dépôt imprévu" title="Retour au dépôt imprévu">${I.truck}</button><button class="btn ghost sm" data-act="mode" data-m="tout">Parcours</button></span></div>
   ${ouvert?blocDepart(t)+blocImprevu(t):""}`;
 }else var head=`<div class="between"><button class="btn ghost sm" style="padding-left:2px" data-act="home">← Mes tournées</button><span class="small muted" style="text-align:right">${longDate(t.date)}</span></div>
 <div class="crew">${I.truck}<span><b>${esc(CAMn(t.cam))}</b></span>${I.users}<span><b>${equipe(t).map(esc).join("</b>, <b>")}</b></span></div>
 ${blocChargement(t)}${blocDepart(t)}${blocImprevu(t)}${popupCharge(t)}
 ${seg}`;
 if(S.mode==="tout")return `<button class="btn pri full" data-act="mode" data-m="un">${I.prev}Revenir étape par étape</button>${head}
 <div class="between"><span class="mono small muted">${t.ids.length} CLIENTS${t.dech?" + DÉCHETTERIE":""} · ${nb(km(seqFaite(t)))} KM</span><span class="mono small muted">${done} traité${done>1?"s":""} sur ${seq(t).length}</span></div>
 ${progBar(t,i)}
 <div class="map stick" style="height:260px">${mapSVG(seq(t),{h:260,st:t.st,cur:i,act:"goto",fitCur:true})}</div>
 <ul class="steps">${seq(t).map((id,j)=>{const g=G(id),s=t.st[id];return `<li class="${j===i?"here":""}"><span class="k ${stCl(s)||(j===i?"cur":"")}">${j+1}</span><button class="go" data-act="goto" data-i="${j}"><b>${esc(fullName(g))}</b><span>${s==="saute"?`<b>Pas allé</b>${t.motifs[id]?" · "+esc(t.motifs[id]):""} · `:""}${esc(g.adr)}, ${esc(g.ville)}</span></button><span class="qa"><button class="y" aria-label="Fait" aria-pressed="${s==="ok"}" data-act="mark" data-id="${id}" data-v="ok">${I.check}</button><button class="n" aria-label="Pas fait" aria-pressed="${s==="ko"}" data-act="mark" data-id="${id}" data-v="ko">${I.x}</button></span></li>`}).join("")}</ul>
 ${blocRetour(t)}
 <p class="note">Touchez un client pour le repérer sur la carte. « Un par un » ouvre sa fiche. ✓ et ✗ se corrigent à tout moment.</p>`;
 if(t.pointe&&!t.parti)return `${head}<div class="empty">La première fiche s'affichera quand vous toucherez « Je pars ».<br><span class="small">${seq(t).length} arrêt${seq(t).length>1?"s":""} prévu${seq(t).length>1?"s":""}. « Parcours » montre la liste et la carte.</span></div>`;
 /* Un arrêt = une seule page : l'essentiel à lire, la carte du trajet, et une rangée de boutons à icône
    (matériel, règlement, à remplir, photo…) qui ouvrent chacun une fenêtre de saisie. */
 const court=t.pointe&&t.parti&&!t.rentre;
 return `${head}${court?"":`<div class="between"><span class="mono small muted">ÉTAPE ${i+1} / ${seq(t).length}</span><span class="mono small muted">${done} traitée${done>1?"s":""} sur ${seq(t).length}</span></div>`}
 ${progBar(t,i)}
 ${pageArret(t,f,st,court)}${i===seq(t).length-1||done===seq(t).length?blocRetour(t):""}`}
/** Enregistre les champs affichés de l'arrêt (seulement ceux à l'écran : les autres volets gardent leurs valeurs). */
function enregistrerSaisie(t,f,discret){const d={},present=c=>document.getElementById("cx-"+c.id)||(c.type==="multiple"&&document.getElementById(`cx-${c.id}-0`));
 champsDe(f.type_id||t.type).filter(champAFaire).filter(present).forEach(c=>{const v=lireChamp(c,"cx-");if(v!==undefined)d[c.id]=vide(v)?null:v});
 const avant=JSON.stringify(sansVide(t.saisies[f.id]||{})),apres={...(t.saisies[f.id]||{}),...d};if(discret&&JSON.stringify(sansVide(apres))===avant)return;
 t.saisies[f.id]=sansVide(apres);const anc=fileDonnees(),q=anc.filter(x=>!(x.t===t.id&&x.f===f.id));q.push({t:t.id,f:f.id,d:{...(anc.find(x=>x.t===t.id&&x.f===f.id)||{}).d,...d},le:Date.now()});LS.set("ch-donnees",JSON.stringify(q));
 toast(navigator.onLine?"Enregistré":"Gardé sur le téléphone : envoi au retour du réseau");if(!discret)render();viderDonnees().then(render)}
/** Volets d'un arrêt : « Client » toujours, puis ce qu'il y a à faire sur place. */
function voletsArret(t,f,st){const court=t.pointe&&t.parti&&!t.rentre;const out=[],cs=f.isDech?[]:champsDe(f.type_id||t.type),sx=(t.saisies||{})[f.id]||{},d={...(f.donnees||{}),...sx},prevu=f.donnees||{};
 const vus=cs.filter(c=>c.qui==="voit"&&!vide(prevu[c.id])),aFaire=cs.filter(champAFaire),mat=aFaire.filter(c=>c.type==="materiel"),autres=aFaire.filter(c=>c.type!=="materiel");
 const fait=c=>c.type==="materiel"?estRealise(sx[c.id]):!vide(d[c.id]),att=fileDonnees().some(x=>x.t===t.id&&x.f===f.id);
 const p=passages(seq(t),t)[f.id],y=!f.isDech&&(TY(f.type_id)||TY(t.type));
 out.push({titre:"Client",html:`${f.isDech?`<span class="chip info" style="align-self:flex-start">${I.bin} Fin de tournée : déchetterie</span>`:""}
  ${st==="saute"||st==="ko"?`<p class="small" style="margin:0;color:var(--bad)"><b>${st==="saute"?"Pas allé":"Pas fait"}</b>${t.motifs[f.id]?` : ${esc(t.motifs[f.id])}`:""}${st==="saute"?". Touchez « Fait » si vous y passez finalement.":""}</p>`:""}
  ${court?`<span class="between small">${p?`<span class="muted">Arrivée vers <b class="mono" style="color:var(--ink)">${hfr(p.arrivee)}</b></span>`:"<span></span>"}${t.pointe&&!st&&S.saut!==f.id?`<button class="lien-mini" data-act="sautOui" data-id="${esc(f.id)}">Je n'y vais pas</button>`:""}</span>
  <p style="color:var(--ink);margin:0;font-weight:600">${esc(f.adr)}, ${esc(f.cp)} ${esc(f.ville)}</p>`
  :`${p||y?`<span class="row small" style="gap:8px">${y?typeChip(y.id):""}${p?`<span class="muted">Arrivée prévue vers <b class="mono" style="color:var(--ink)">${hfr(p.arrivee)}</b></span>`:""}</span>`:""}
  <p class="lead" style="color:var(--ink);margin:0">${esc(f.adr)}<br>${esc(f.cp)} ${esc(f.ville)}</p>`}
  ${f.infos?`<div class="infos"><b>${f.isDech?"Horaires et consignes":"Infos"}</b>${esc(f.infos)}</div>`:""}
  ${vus.filter(c=>!(mat.includes(c)&&st!=="saute")).length?`<dl class="champs-ch">${vus.filter(c=>!(mat.includes(c)&&st!=="saute")).map(c=>`<div><dt>${esc(c.libelle)}${c.type==="materiel"?" prévu":""}</dt><dd>${esc(valeurLisible(c,prevu[c.id]))}</dd></div>`).join("")}</dl>`:""}
  <div class="two">${f.tel?`<a class="btn call" href="tel:${esc(String(f.tel).replace(/[^\d+]/g,""))}">${I.phone}Appeler</a>`:`<span></span>`}<a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=${aPos(f)?f.lat+","+f.lon:encodeURIComponent([f.adr,f.cp,f.ville].join(" "))}&travelmode=driving" target="_blank" rel="noopener">${I.nav}Itinéraire</a></div>
  ${t.pointe&&!st?S.saut===f.id?`<div class="saut"><label class="f">Pourquoi ? (facultatif)<input type="text" id="motif" maxlength="300" placeholder="ex. route barrée, client absent prévenu"></label>
   <div class="row"><button class="btn" data-act="sautNon">Retour</button><button class="btn pri" data-act="sauter" data-id="${esc(f.id)}">Confirmer : je n'y vais pas</button></div></div>`
   :court?"":`<button class="btn ghost sm" style="align-self:flex-start" data-act="sautOui" data-id="${esc(f.id)}">${I.next}Je n'y vais pas</button>`:""}
  ${t.parti&&!t.rentre&&aPos(f)?(()=>{const j=seq(t).indexOf(f.id),pr=j>0?G(seq(t)[j-1]):null,de=pr&&aPos(pr)?pr:DEPOT;
   return aPos(de)?`<div class="map troncon">${mapSVG([f.id],{h:"t",cur:0,no:j+1,st:t.st,depuis:de,depuisNo:j})}</div>`:""})():""}`});
 const saisie=(liste,titre)=>({titre,fait:liste.every(fait),html:`<div class="champs-saisie">${liste.map(c=>c.type==="materiel"?saisieMatCh(c,prevu[c.id],sx[c.id]):saisieChamp(c,d[c.id],"cx-")).join("")}</div>
`,save:`<button class="btn sm${att?"":" pri"}" data-act="saveDonnees" data-id="${esc(f.id)}">${I.check}${att?"En attente":"Enregistrer"}</button>`});
 const P=paiementDe(autres);
 if(st!=="saute"){if(mat.length)out.push(saisie(mat,"Matériel"));
  if(P)out.push({titre:"Sur place",fait:autres.every(fait),html:`<div class="champs-saisie">${blocPaiement(t,f,P,d)}${autres.filter(c=>!P.liste.includes(c)).map(c=>saisieChamp(c,d[c.id],"cx-")).join("")}</div>`,
   save:`<button class="btn sm${att?"":" pri"}" data-act="saveDonnees" data-id="${esc(f.id)}">${I.check}${att?"En attente":"Enregistrer"}</button>`});
  else if(autres.length)out.push(saisie(autres,"Sur place"));
  if(S.base12){const ph=blocPhoto(t,f.id)+(f.isDech?"":blocDoc(t,f.id));if(ph.trim())out.push({titre:"Photos",fait:!!(t.preuves||{})[f.id],html:ph})}}
 return out}
/* ---------- champs du type : montrés, ou à remplir sur place ---------- */
const sansVide=o=>Object.fromEntries(Object.entries(o).filter(([,v])=>!vide(v)));
const fileDonnees=()=>{try{return JSON.parse(LS.get("ch-donnees")||"[]")}catch(e){return[]}};
function blocChamps(t,f){const cs=champsDe(f.type_id||t.type);if(!cs.length)return"";const sx=(t.saisies||{})[f.id]||{},d={...(f.donnees||{}),...sx};
 const fait=c=>c.type==="materiel"?estRealise(sx[c.id]):!vide(d[c.id]);
 const prevu=f.donnees||{},vus=cs.filter(c=>c.qui==="voit"&&!vide(prevu[c.id])),aRemplir=cs.filter(champAFaire),att=fileDonnees().some(x=>x.t===t.id&&x.f===f.id);
 return `${vus.length?`<dl class="champs-ch">${vus.map(c=>`<div><dt>${esc(c.libelle)}${c.type==="materiel"?" prévu":""}</dt><dd>${esc(valeurLisible(c,prevu[c.id]))}</dd></div>`).join("")}</dl>`:""}
 ${aRemplir.length?`<details class="a-remplir" ${aRemplir.some(c=>!fait(c))?"open":""}><summary>À remplir sur place${aRemplir.every(fait)?" · rempli":""}</summary>
  <div class="champs-saisie">${aRemplir.map(c=>c.type==="materiel"?saisieMatCh(c,prevu[c.id],sx[c.id]):saisieChamp(c,d[c.id],"cx-")).join("")}</div>
  <button class="btn pri full" data-act="saveDonnees" data-id="${esc(f.id)}">${I.check}Enregistrer${att?" (en attente d'envoi)":""}</button></details>`:""}`}
let envoiDonnees=false;
async function viderDonnees(){if(envoiDonnees||!S.jeton||!sb)return;envoiDonnees=true;
 try{for(const x of fileDonnees()){const {error}=await sb.rpc("chauffeur_donnees",{p_jeton:S.jeton,p_tournee:x.t,p_fiche:x.f,p_donnees:x.d});
   if(error&&(!navigator.onLine||/fetch|network|function|schema cache/i.test(error.message)))break;if(error)console.warn(error);
   LS.set("ch-donnees",JSON.stringify(fileDonnees().filter(y=>!(y.t===x.t&&y.f===x.f&&y.le===x.le))))}}
 finally{envoiDonnees=false}}

/* ---------- départ et retour au dépôt ----------
   Heures réelles pointées par le chauffeur (servent au bilan). Hors réseau, le pointage attend sur le téléphone avec son heure. */
const filePointages=()=>{try{return JSON.parse(LS.get("ch-pointages")||"[]")}catch(e){return[]}};
const pointagesEnAttente=tid=>{const o={};filePointages().filter(x=>x.t===tid).forEach(x=>{if(x.q==="remarque"){o.remarque=x.txt;return}if(x.q==="chargement"){o.charge=x.c;return}if(x.q==="retours"){o.retours=x.r;return}const d=x.q==="depart";o[d?"parti":"rentre"]=x.le;if(!x.le)o[d?"kmDep":"kmRet"]=null;else if(x.km!=null)o[d?"kmDep":"kmRet"]=x.km});return o};
function pointer(t,q,le,km){const d=q==="depart";t[d?"parti":"rentre"]=le;if(!le)t[d?"kmDep":"kmRet"]=null;else if(km!=null)t[d?"kmDep":"kmRet"]=km;
 const f=filePointages().filter(x=>!(x.t===t.id&&x.q===q));f.push({t:t.id,q,le,km:le?t[d?"kmDep":"kmRet"]:null});LS.set("ch-pointages",JSON.stringify(f));viderPointages().then(render)}
function cocherCharge(t,k,v){t.charge={...(t.charge||{})};if(v)t.charge[k]=true;else delete t.charge[k];
 const f=filePointages().filter(x=>!(x.t===t.id&&x.q==="chargement"));f.push({t:t.id,q:"chargement",c:t.charge});LS.set("ch-pointages",JSON.stringify(f));viderPointages().then(render)}
function noterRetours(t){const f=filePointages().filter(x=>!(x.t===t.id&&x.q==="retours"));f.push({t:t.id,q:"retours",r:t.retours});LS.set("ch-pointages",JSON.stringify(f));viderPointages().then(render)}
function remarquer(t,txt){t.remarque=txt;const f=filePointages().filter(x=>!(x.t===t.id&&x.q==="remarque"));f.push({t:t.id,q:"remarque",txt});LS.set("ch-pointages",JSON.stringify(f));viderPointages().then(render)}
let envoiPointages=false;
async function viderPointages(){if(envoiPointages||!S.jeton||!sb)return;envoiPointages=true;
 try{for(const x of filePointages()){const {error}=x.q==="retours"?await sb.rpc("chauffeur_retours",{p_jeton:S.jeton,p_tournee:x.t,p_retours:x.r}):x.q==="chargement"?await sb.rpc("chauffeur_chargement",{p_jeton:S.jeton,p_tournee:x.t,p_coches:x.c}):x.q==="remarque"?await sb.rpc("chauffeur_remarque",{p_jeton:S.jeton,p_tournee:x.t,p_texte:x.txt}):await sb.rpc("chauffeur_pointer",{p_jeton:S.jeton,p_tournee:x.t,p_quoi:x.q,p_quand:x.le,p_compteur:x.km??null});
   if(error&&(!navigator.onLine||/fetch|network|function|schema cache/i.test(error.message)))break;if(error)console.warn(error);
   LS.set("ch-pointages",JSON.stringify(filePointages().filter(y=>JSON.stringify(y)!==JSON.stringify(x))))}}
 finally{envoiPointages=false}}
const enAttenteP=(t,q)=>filePointages().some(x=>x.t===t.id&&x.q===q);
const champCompteur=(q,val,ph)=>`<label class="f compteur">Compteur du véhicule (km)<input type="text" inputmode="numeric" id="cpt-${q}" value="${val!=null?val:""}" placeholder="${ph!=null?"au moins "+ph:"ex. 123456"}" autocomplete="off"></label>`;
/* ---------- chargement au dépôt ----------
   Le matériel à livrer de toute la tournée, à cocher dans le camion avant de partir. */
const manqueCharge=t=>chargement(t).filter(e=>e.sens==="l"&&!(t.charge||{})[e.k]);
function blocChargement(t,ouvert){const ch=chargement(t),l=ch.filter(e=>e.sens==="l"),r=ch.filter(e=>e.sens==="r");if(!l.length&&!r.length)return"";
 const c=t.charge||{},n=l.filter(e=>c[e.k]).length,fini=n===l.length,att=enAttenteP(t,"chargement");
 const nom=x=>{const g=G(x.id);return g?fullName(g):"?"};
 return `<details class="card charge${ouvert?" compacte":""}" ${ouvert||(!t.parti&&!fini)?"open":""}><summary><b>${I.truck} Chargement</b> <span class="chip ${fini?"ok":"warn"}">${fini?"tout est chargé":`${n}/${l.length} chargé${n>1?"s":""}`}</span>${att?' <span class="small muted">en attente d\'envoi</span>':""}</summary>
  ${l.length?`<p class="small muted" style="margin:4px 0">Cochez chaque article une fois dans le camion.</p><ul class="charge-l">${l.map(e=>`<li><label><input type="checkbox" data-charge="${esc(e.k)}" ${c[e.k]?"checked":""}><span><b class="mono">${qteCharge(e)}</b> × <b>${esc(e.a)}</b>${e.inconnu?` <span class="chip warn">quantité à vérifier avec le bureau</span>`:""}<br><span class="small muted">${e.clients.map(x=>`${esc(nom(x))} (${x.q==null?"?":nb(x.q)})`).join(", ")}</span></span></label></li>`).join("")}</ul>`:""}
  ${r.length?`<p class="small" style="margin:8px 0 0"><b>À reprendre, place à garder :</b> ${r.map(e=>`${qteCharge(e)} × ${esc(e.a)}`).join(", ")}</p>`:""}</details>`}
/* Départ avec du matériel pas coché : fenêtre qui liste ce qui manque ; on peut partir quand même. */
function popupCharge(t){if(S.confCharge!==t.id&&S.confCharge!==t.id+":etape")return"";const m=manqueCharge(t);if(!m.length)return"";
 return `<div class="voile" role="dialog" aria-modal="true" aria-labelledby="pc-t"><div class="card voile-in">
  <h3 id="pc-t">${I.warn} Tout n'est pas chargé</h3>
  <p class="small muted" style="margin:0">Pas encore coché au chargement :</p>
  <ul class="charge-l">${m.map(e=>`<li><b class="mono">${qteCharge(e)}</b> × <b>${esc(e.a)}</b></li>`).join("")}</ul>
  <div class="row" style="gap:8px;justify-content:flex-end;flex-wrap:wrap"><button class="btn" data-act="fermerCharge">Revoir le chargement</button>${S.confCharge===t.id+":etape"?`<button class="btn pri" data-act="etapeDep" data-k="${S.etapeVise}" data-ok="1">Continuer quand même</button>`:`<button class="btn pri" data-act="pointer" data-q="depart" data-force="1">Partir quand même</button>`}</div>
 </div></div>`}
function blocDepart(t,sansBouton){if(!t.pointe)return"";
 if(t.parti)return `<p class="small muted pointage">${I.clock}<span>Parti du dépôt à <b>${heureDe(t.parti)}</b>${t.kmDep!=null?` · compteur <b>${nb(t.kmDep)} km</b>`:""}${enAttenteP(t,"depart")?" · en attente d'envoi":""}</span></p>
  ${(t.kmDep==null||S.corrDep===t.id)&&!t.rentre?`<div class="pointer petit">${champCompteur("depart",t.kmDep??t.compteur,null)}<button class="btn" data-act="pointer" data-q="depart">Noter</button></div>`
   :t.kmDep!=null&&!t.rentre?`<button class="btn ghost sm lien" data-act="corrDep">Corriger le compteur de départ</button>`:""}`;
 return `<div class="pointer"><span>${I.truck}<span><b>Au départ du dépôt</b><br><span class="small muted">L'heure et le compteur sont notés pour le bilan.</span></span></span>
  <div class="pointer-f">${champCompteur("depart",t.compteur,null)}${sansBouton?"":`<button class="btn pri" data-act="pointer" data-q="depart">Je pars</button>`}</div></div>`}
const boutonSynth=t=>t.pointe?`<button class="btn full" data-act="synth">${I.doc}Fiche de synthèse et remarque</button>`:"";
function blocRetour(t){if(!t.pointe)return"";return blocRetour0(t)+boutonSynth(t)}
/* ---------- retour au dépôt imprévu ----------
   Matériel oublié, erreur sur un bon… : on note quand et pourquoi, puis quand on repart (servent au bilan et au rapport d'anomalies). */
function blocImprevu(t){if(!t.pointe||!t.parti||t.rentre)return"";const rs=retoursDe(t),enCours=rs.find(r=>!r.fin),att=enAttenteP(t,"retours");
 if(enCours)return `<div class="pointer imprevu"><span>${I.truck}<span><b>Retour au dépôt depuis ${heureDe(enCours.le)}</b><br><span class="small muted">${esc(enCours.motif||"")}${att?" · en attente d'envoi":""}</span></span></span>
  <button class="btn pri" data-act="repars">Je repars du dépôt</button></div>`;
 if(S.imprevu===t.id)return `<div class="card imprevu"><b>Retour au dépôt imprévu</b>
  <label class="f">Pourquoi ?<select id="imp-motif">${MOTIFS_RETOUR.map(m=>`<option>${esc(m)}</option>`).join("")}<option value="">Autre</option></select></label>
  <input type="text" id="imp-detail" maxlength="200" placeholder="Précisez (ex. 29 bioseaux, 1 bac 500 OM)" autocomplete="off">
  <div class="row"><button class="btn" data-act="imprevu" data-v="0">Annuler</button><button class="btn pri" data-act="partDepot">J'y vais maintenant</button></div></div>`;
 return `${rs.length?`<p class="small muted" style="margin:0">${rs.length} retour${rs.length>1?"s":""} au dépôt imprévu${rs.length>1?"s":""} : ${rs.map(r=>esc(retourLisible(r))).join(" ; ")}</p>`:""}
 <button class="btn ghost sm" style="align-self:flex-start" data-act="imprevu">${I.truck}Retour au dépôt imprévu</button>`}
function blocRetour0(t){
 if(t.rentre)return `<div class="pointer fait"><span>${I.check}<span><b>Rentré au dépôt à ${heureDe(t.rentre)}</b>${tempsReel(t)||kmReel(t)!=null?`<br><span class="small muted">Tournée faite${tempsReel(t)?` en ${fdur(tempsReel(t))}`:""}${kmReel(t)!=null?`, ${nb(kmReel(t))} km au compteur`:""}</span>`:""}${enAttenteP(t,"retour")?`<br><span class="small muted">En attente d'envoi</span>`:""}</span></span><button class="btn ghost sm" data-act="pointer" data-q="retour" data-v="0">Annuler</button></div>`;
 return `<div class="pointer"><span>${I.truck}<span><b>Retour au dépôt</b><br><span class="small muted">Touchez en arrivant : l'heure et le compteur sont notés.</span></span></span>
  <div class="pointer-f">${champCompteur("retour",null,t.kmDep)}<button class="btn pri" data-act="pointer" data-q="retour">Je suis rentré</button></div></div>`}

/* ---------- fiche de synthèse (à montrer à la déchetterie) ---------- */
function synthView(){const t=CT(),s=synthese(t),D_=t.dech&&D(t.dech),nom=id=>{const g=G(id);return g?(g.isDech?g.nom:fullName(g)):""};
 return `<button class="btn ghost sm" style="padding-left:2px;align-self:flex-start" data-act="synth" data-v="0">← La tournée</button>
 <h2>Fiche de synthèse</h2>
 <p class="small muted" style="margin:0">${longDate(t.date)} · ${esc(CAMn(t.cam))} · ${equipe(t).map(esc).join(", ")}${D_?` · ${esc(D_.nom)}`:""}</p>
 <div class="card synth"><h3>Ramassé</h3>
  ${s.cats.length?`<table class="syn">${s.cats.map(e=>`<tr><th>${esc(e.lib)}</th><td>${valUnite(e)}</td></tr>`).join("")}</table>`:`<p class="small muted">Aucune quantité saisie sur les étapes faites.</p>`}
  ${s.autres.length?`<table class="syn petit">${s.autres.map(e=>`<tr><th>${esc(e.lib)}</th><td>${valUnite(e)}</td></tr>`).join("")}</table>`:""}</div>
 <div class="card"><div class="kv"><span><b>${s.faits.length}</b>fait${s.faits.length>1?"s":""}</span><span><b>${s.pasFaits.length}</b>pas fait${s.pasFaits.length>1?"s":""}</span><span><b>${s.sautes.length}</b>pas allé${s.sautes.length>1?"s":""}</span>${s.restants.length?`<span><b>${s.restants.length}</b>à traiter</span>`:""}</div>
  ${[...s.pasFaits,...s.sautes].length?`<ul class="small" style="margin:8px 0 0;padding-left:18px">${[...s.pasFaits,...s.sautes].map(id=>`<li>${esc(nom(id))} : ${ST_LIB[t.st[id]]}${t.motifs[id]?` (${esc(t.motifs[id])})`:""}</li>`).join("")}</ul>`:""}
  ${retoursDe(t).length?`<p class="small" style="margin:8px 0 0">Retours au dépôt imprévus : ${retoursDe(t).map(r=>esc(retourLisible(r))).join(" ; ")}</p>`:""}
  <p class="small" style="margin:8px 0 0">${t.parti?`Départ ${heureDe(t.parti)}`:"Départ non noté"}${t.rentre?` · retour ${heureDe(t.rentre)}`:""}${t.kmDep!=null?` · compteur ${nb(t.kmDep)}${t.kmRet!=null?` → ${nb(t.kmRet)} km (${nb(kmReel(t)??0)} km)`:" km"}`:""}</p></div>
 <div class="card"><label class="f">Remarque<textarea id="remarque" rows="4" maxlength="2000" placeholder="ex. bac cassé rue Grande, client absent, benne pleine…">${esc(t.remarque||"")}</textarea></label>
  <button class="btn pri" style="align-self:flex-start" data-act="saveRemarque">Enregistrer la remarque</button></div>`}

/* ---------- photo de preuve ----------
   Prise au passage, réduite et horodatée sur l'image, puis envoyée ; hors réseau, elle attend sur le téléphone. */
const filePhotos=()=>{try{return JSON.parse(LS.get("ch-photos")||"[]")}catch(e){return[]}};
const photosEnvoyees=tid=>{const o={};filePhotos().filter(x=>x.t===tid).forEach(x=>o[x.a]=x.le);return o};
/* Deuxième photo d'un arrêt : document remis ou signé sur place (chèque, attestation, bon signé). Rangée sous « <arrêt>#doc ». */
function blocDoc(t,id){const k=id+"#doc",le=t.preuves&&t.preuves[k],att=filePhotos().some(x=>x.t===t.id&&x.a===k);
 return `<div class="photo-preuve"><label class="btn" for="photoDoc">${I.doc}${le?"Reprendre la photo du document":"Photo d'un document (chèque, attestation…)"}</label><input type="file" id="photoDoc" accept="image/*" capture="environment" hidden data-id="${esc(k)}">
 ${le?`<span class="small ${att?"muted":""}">${att?"En attente d'envoi · ":""}Prise le ${new Date(le).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</span>`:""}</div>`}
function blocPhoto(t,id){const le=t.preuves&&t.preuves[id],att=filePhotos().some(x=>x.t===t.id&&x.a===id);
 return `<div class="photo-preuve"><label class="btn ${le?"":"pri"}" for="photoPreuve">${I.cam}${le?"Reprendre la photo":"Photo de preuve"}</label><input type="file" id="photoPreuve" accept="image/*" capture="environment" hidden data-id="${esc(id)}">
 ${le?`<span class="small ${att?"muted":""}">${att?"En attente d'envoi · ":""}Prise le ${new Date(le).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</span>`:`<span class="small muted">Horodatée, visible au bureau.</span>`}</div>`}
async function reduirePhoto(file,le){const url=URL.createObjectURL(file);
 try{const img=await new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ko(new Error("Photo illisible"));i.src=url});
  for(const [max,q] of [[1280,.62],[1024,.55],[800,.5],[640,.45]]){const k=Math.min(1,max/Math.max(img.width,img.height)),w=Math.round(img.width*k),h=Math.round(img.height*k);
   const c=document.createElement("canvas");c.width=w;c.height=h;const x=c.getContext("2d");x.drawImage(img,0,0,w,h);
   const txt=new Date(le).toLocaleString("fr-FR",{day:"2-digit",month:"2-digit",year:"numeric",hour:"2-digit",minute:"2-digit"}),fs=Math.max(14,Math.round(w/32));
   x.font=`600 ${fs}px sans-serif`;const tw=x.measureText(txt).width;x.fillStyle="rgba(0,0,0,.55)";x.fillRect(w-tw-fs*1.2,h-fs*1.9,tw+fs*1.2,fs*1.9);
   x.fillStyle="#fff";x.textBaseline="middle";x.fillText(txt,w-tw-fs*.6,h-fs*.95);
   const d=c.toDataURL("image/jpeg",q);if(d.length<850000)return d}
  throw new Error("Photo trop lourde")}finally{URL.revokeObjectURL(url)}}
let envoiPhotos=false;
async function viderPhotos(){if(envoiPhotos||!S.jeton||!sb)return;envoiPhotos=true;
 try{for(const x of filePhotos()){const {error}=await sb.rpc("chauffeur_preuve",{p_jeton:S.jeton,p_tournee:x.t,p_arret:x.a,p_image:x.img,p_prise:x.le});
   if(error&&(!navigator.onLine||/fetch|network|function|schema cache/i.test(error.message)))break;
   if(error)console.warn(error);  // refusée (tournée retirée, base pas à jour) : abandonnée pour ne pas bloquer la file
   LS.set("ch-photos",JSON.stringify(filePhotos().filter(y=>!(y.t===x.t&&y.a===x.a&&y.le===x.le))))}}
 finally{envoiPhotos=false;render()}}
document.addEventListener("change",e=>{const k=e.target.dataset&&e.target.dataset.charge;if(k==null)return;const t=CT();if(!t)return;cocherCharge(t,k,e.target.checked)});
document.addEventListener("change",async e=>{if((e.target.id!=="photoPreuve"&&e.target.id!=="photoDoc"&&e.target.id!=="photoAttest"&&e.target.id!=="photoMotif")||!e.target.files.length)return;const t=CT();if(!t)return;
 const ch=e.target.dataset.champ;
 const file=e.target.files[0],id=e.target.dataset.id;e.target.value="";const le=new Date().toISOString();
 try{const img=await reduirePhoto(file,le);const f=filePhotos().filter(x=>!(x.t===t.id&&x.a===id));f.push({t:t.id,a:id,img,le});
  try{localStorage.setItem("ch-photos",JSON.stringify(f))}catch(_){toast("Mémoire du téléphone pleine : reconnectez-vous pour envoyer les photos en attente.",5000);return}
  t.preuves={...(t.preuves||{}),[id]:le};Suivi.evenement("photo_preuve");if(ch){const f=G(id.split("#")[0]);if(f)sauverDonnees(t,f,{[ch]:true})}toast(navigator.onLine?"Photo enregistrée":"Photo gardée sur le téléphone : envoi au retour du réseau");render();viderPhotos()}
 catch(err){toast(err.message,4000)}});
function dock(){const t=CT(),id=seq(t)[t.i],s=t.st[id];
 return `<div class="dock"><div class="dock-in">
 <button class="btn" data-act="prev" aria-label="Étape précédente" ${t.i===0?"disabled":""}>${I.prev}</button>
 ${s?`<button class="btn pri large" data-act="ouvrir" data-id="${id}">${I_LISTE}Fiche du client</button>`
  :`<button class="btn n off" data-act="motif" data-q="saute" data-id="${id}">${I_SAUT}Ne pas s'y rendre</button>
 <button class="btn pri" data-act="ouvrir" data-id="${id}">${I_OEIL}Voir</button>`}
 <button class="btn" data-act="next" aria-label="Étape suivante" ${t.i===seq(t).length-1?"disabled":""}>${I.next}</button>
 </div></div>`}
/* ---------- données ---------- */
function appliquer(d){
 S.me=d.chauffeur.id;S.entNom=d.entreprise?.nom||"";const dep=d.entreprise?.depot||{};DEPOT={lat:dep.lat,lon:dep.lon,adr:dep.adr||"Dépôt"};
 CH=[{id:d.chauffeur.id,nom:d.chauffeur.nom}];TYPES=d.types||[];S.base12="types" in d;/* base à jour : photos et champs */const fm=new Map(),dm=new Map();CAM=[];EQ=[];LEGS.clear();
 const anc=new Map(TOURS.map(t=>[t.id,t]));
 TOURS=d.tournees.map(x=>{x.arrets.forEach(a=>fm.set(a.id,a));if(x.dech)dm.set(x.dech.id,x.dech);
  const cam=x.camion?{id:"k"+x.id,nom:x.camion.nom,desc:x.camion.descr}:null;if(cam)CAM.push(cam);
  const eq=(x.equipiers||[]).map((n,i)=>{const e={id:`e${i}-${x.id}`,nom:n};EQ.push(e);return e.id});retenirTrace(x.trace);
  const a=anc.get(x.id),st={...(x.statuts||{}),...attente(x.id)};
  return{id:x.id,nom:"",type:x.type||"",depart:x.depart||"",preuves:{...(x.preuves||{}),...photosEnvoyees(x.id)},pointe:"parti_le" in x,parti:x.parti_le||null,rentre:x.rentre_le||null,kmDep:x.km_depart??null,kmRet:x.km_retour??null,remarque:x.remarque||"",saisies:{...(x.saisies||{})},charge:{...(x.chargement||{})},retours:[...(x.retours||[])],compteur:x.camion&&x.camion.compteur||null,motifs:{...(x.motifs||{}),...motifsEnAttente(x.id)},...pointagesEnAttente(x.id),date:x.date,ch:d.chauffeur.id,cam:cam?cam.id:"",eq,dech:x.dech?x.dech.id:"",ids:x.arrets.map(a=>a.id),envoyee:true,prog:"",st,i:a?a.i:(x.etape||0),trace:x.trace}});
 F=[...fm.values()];fileDonnees().forEach(x=>{const t=TOURS.find(y=>y.id===x.t);if(t)t.saisies[x.f]=sansVide({...(t.saisies[x.f]||{}),...x.d})});DECH=[...dm.values()];if(S.tour&&!CT())S.tour=null}
async function charger(){if(!S.jeton||!sb)return;if(typeof chargerReglages==="function")chargerReglages();
 const {data,error}=await sb.rpc("chauffeur_tournees",{p_jeton:S.jeton});
 if(error){if(/Session expirée/.test(error.message)||error.code==="28000"){deconnecter();toast("Session expirée, reconnectez-vous.")}else toast(navigator.onLine?error.message:"Hors connexion : affichage de la dernière version.");
  const c=LS.get("ch-cache");if(c&&!S.me)try{appliquer(JSON.parse(c))}catch(e){}}
 else{appliquer(data);LS.set("ch-cache",JSON.stringify(data))}
 S.charge=true;render()}
function deconnecter(){if(S.jeton&&sb)sb.rpc("chauffeur_deconnexion",{p_jeton:S.jeton});S.jeton=null;S.me=null;S.tour=null;LS.set("ch-jeton",null);LS.set("ch-cache",null);LS.set("ch-file",null);LS.set("ch-photos",null);LS.set("ch-donnees",null);LS.set("ch-pointages",null);S.charge=true}

/* Marquages en attente (hors connexion) : renvoyés dès que le réseau revient. */
const fileAttente=()=>{try{return JSON.parse(LS.get("ch-file")||"[]")}catch(e){return[]}};
function attente(tid){const o={};fileAttente().filter(x=>x.t===tid&&x.a).forEach(x=>{if(x.v)o[x.a]=x.v;else delete o[x.a]});return o}
function motifsEnAttente(tid){const o={};fileAttente().filter(x=>x.t===tid&&x.a).forEach(x=>{if(x.v==="saute"&&x.m)o[x.a]=x.m;else delete o[x.a]});return o}
let envoi=false;
async function vider(){if(envoi||!S.jeton)return;envoi=true;try{let f=fileAttente();
 while(f.length){const x=f[0];const {error}=await sb.rpc("chauffeur_marquer",{p_jeton:S.jeton,p_tournee:x.t,p_arret:x.a||null,p_valeur:x.v||"",p_etape:x.e??null,...(x.v==="saute"||x.v==="ko"?{p_motif:x.m||null}:{})});
  if(error){if(!navigator.onLine||/fetch|network/i.test(error.message))break;console.warn(error)}
  else if(x.v==="ok")try{sb.functions.invoke("courriels",{body:{}}).then(()=>{},()=>{})}catch(_){}  // client venu d'une demande en ligne : mail « intervention faite »
  f=fileAttente().slice(1);LS.set("ch-file",JSON.stringify(f))}}finally{envoi=false}}
function pousser(x){const f=fileAttente();if(x.a==null){const k=f.findIndex(y=>y.t===x.t&&y.a==null);if(k>=0)f.splice(k,1)}f.push(x);LS.set("ch-file",JSON.stringify(f));vider()}
let etapeT=null;const noterEtape=t=>{clearTimeout(etapeT);etapeT=setTimeout(()=>pousser({t:t.id,e:t.i}),800)};

function go(fn){fn();render();scrollTo({top:0})}
document.addEventListener("carte-choix",e=>{const t=CT();if(!t||e.detail.act!=="goto")return;t.i=e.detail.i;noterEtape(t);render();if(S.mode==="un")scrollTo({top:0,behavior:"smooth"})});
document.addEventListener("click",async e=>{
 const el=e.target.closest("[data-act]");if(!el)return;const a=el.dataset.act,t=CT();
 switch(a){
  case "ent":{const c=$("#ent").value.trim().toUpperCase();if(!c){toast("Tapez le code entreprise.");return}
   const {data,error}=await sb.rpc("chauffeur_noms",{p_code:c});if(error){toast(navigator.onLine?error.message:"Pas de connexion Internet.");return}
   if(!data.length){toast("Code entreprise inconnu, ou aucun chauffeur.");return}
   S.ent=c;LS.set("ch-entreprise",c);S.noms=data;if(!data.some(x=>x.id===S.pick))S.pick=data.length===1?data[0].id:"";render();setTimeout(()=>$("#pin")?.focus(),0);break}
  case "chEnt":S.noms=null;render();break;
  case "pick":S.pick=el.dataset.id;LS.set("ch-nom",S.pick);render();setTimeout(()=>$("#pin")?.focus(),0);break;
  case "login":{const v=$("#pin").value.trim();if(!v){toast("Tapez votre code.");return}
   const {data,error}=await sb.rpc("chauffeur_connexion",{p_code_entreprise:S.ent,p_chauffeur:S.pick,p_code:v});
   if(error){toast(error.message,4000);return}if(!data){toast("Code incorrect");$("#pin").value="";return}
   S.jeton=data;LS.set("ch-jeton",data);Suivi.evenement("chauffeur_connexion");S.charge=false;render();await charger();break}
  case "logout":go(deconnecter);break;
  case "open":go(()=>{S.tour=el.dataset.id;S.mode="un";S.synth=false});break;
  case "home":go(()=>{S.tour=null;S.past=false;S.synth=false;S.pageCreation=false});charger();break;
  case "synth":go(()=>S.synth=el.dataset.v!=="0");break;
  case "saveRemarque":{const txt=($("#remarque")?.value||"").trim().slice(0,2000);remarquer(t,txt);toast(navigator.onLine?"Remarque enregistrée":"Gardée sur le téléphone : envoi au retour du réseau");render();break}
  case "corrDep":S.corrDep=t.id;render();setTimeout(()=>$("#cpt-depart")?.focus(),0);break;
  case "past":go(()=>S.past=true);break;
  case "creer":go(()=>S.pageCreation=true);break;
  case "mode":go(()=>S.mode=el.dataset.m);break;
  case "etapeDep":{const {et,k}=etapesDep(t),v=Math.max(0,Math.min(+el.dataset.k,et.length-1));if(v===k&&!el.dataset.ok)return;
   // En quittant le chargement : la fenêtre « Tout n'est pas chargé » vient tout de suite, pas au moment de partir.
   if(et[k]==="Chargement"&&v>k&&!el.dataset.ok&&manqueCharge(t).length){S.confCharge=t.id+":etape";S.etapeVise=v;render();return}
   if(el.dataset.ok)S.chargeVu=t.id;S.confCharge=null;S.etapeDep={id:t.id,k:v};render();scrollTo({top:0});break}
  case "volet":{const f=G(seq(t)[t.i]);if(f&&document.querySelector(".champs-saisie"))enregistrerSaisie(t,f,true);S.volet={id:f&&f.id,k:+el.dataset.k};render();scrollTo({top:0});break}
  case "prev":if(t.i>0){t.i--;noterEtape(t)}render();break;
  case "next":if(t.i<seq(t).length-1){t.i++;noterEtape(t)}render();break;
  case "goto":t.i=+el.dataset.i;noterEtape(t);render();if(S.mode==="un")scrollTo({top:0,behavior:"smooth"});break;
  case "paie":{const f=G(seq(t)[t.i]);if(!f)return;if(document.querySelector(".champs-saisie"))enregistrerSaisie(t,f,true);
   if(el.dataset.v)S.paie={...(S.paie||{}),[f.id]:el.dataset.v};render();
   if(el.dataset.photo){const i=document.getElementById("photoCheque");i.dataset.id=f.id;i.click()}break}
  case "fen":{const f=G(seq(t)[t.i]);S.fen=el.dataset.m?{id:f&&f.id,m:el.dataset.m}:null;S.chequeLu=null;render();break}
  case "saveFen":{const f=G(el.dataset.id);if(!f)return;const n=document.getElementById("cx-_note");S.fen=null;
   if(n){sauverDonnees(t,f,{_note:n.value.trim()||null});toast("Note enregistrée");render();break}enregistrerSaisie(t,f,false);break}
  case "saveDonnees":{const f=G(el.dataset.id);if(!f)return;enregistrerSaisie(t,f,false);break}
  case "pointer":{const q=el.dataset.q,efface=el.dataset.v==="0",champ=$("#cpt-"+q);let k=null;
   if(champ&&champ.value.trim()!==""){k=Math.round(+champ.value.replace(/\s/g,"").replace(",","."));if(!Number.isFinite(k)||k<0||k>9999999){toast("Compteur illisible.");champ.focus();return}}
   if(k!=null&&q==="retour"&&t.kmDep!=null&&k<t.kmDep){toast(`Le compteur au retour doit être au moins celui du départ (${nb(t.kmDep)} km).`,4500);champ.focus();return}
   if(k!=null&&q==="depart"&&t.kmRet!=null&&k>t.kmRet){toast(`Le compteur au départ dépasse celui du retour (${nb(t.kmRet)} km).`,4500);champ.focus();return}
   // Plus bas que le dernier relevé du véhicule : accepté après confirmation (le relevé précédent était peut-être faux).
   if(k!=null&&q==="depart"&&t.compteur!=null&&k<t.compteur&&S.confCpt!==t.id+":"+k){S.confCpt=t.id+":"+k;toast(`Plus bas que le dernier relevé de ce véhicule (${nb(t.compteur)} km). Touchez encore pour confirmer.`,5000);return}
   // Matériel pas coché au chargement : on le rappelle avant de partir (deuxième touche pour partir quand même).
   if(q==="depart"&&!efface&&!t.parti){
    if(el.dataset.force==="1"){if(S.cptAttente!=null)k=S.cptAttente}
    else if(S.chargeVu!==t.id){const m=manqueCharge(t);if(m.length){S.confCharge=t.id;S.cptAttente=k;render();return}}}
   S.confCharge=null;S.cptAttente=null;
   S.confCpt=null;if(q==="depart")S.corrDep=null;
   const deja=q==="depart"?t.parti:t.rentre,le=efface?null:(deja||new Date().toISOString());pointer(t,q,le,efface?null:k);
   toast(efface?(q==="retour"?"Retour annulé":"Départ annulé"):deja?"Compteur noté":q==="retour"?`Retour au dépôt noté à ${heureDe(le)}`:`Départ noté à ${heureDe(le)}`);render();break}
  case "fermerCharge":S.confCharge=null;S.cptAttente=null;S.etapeDep={id:t.id,k:0};render();document.querySelector(".charge")?.scrollIntoView({behavior:"smooth",block:"start"});break;
  case "imprevu":S.imprevu=el.dataset.v==="0"?null:t.id;render();break;
  case "partDepot":{const m=$("#imp-motif")?.value||"",d=($("#imp-detail")?.value||"").trim(),faits=seq(t).filter(id=>t.st[id]);
   t.retours=[...retoursDe(t),{le:new Date().toISOString(),motif:[m,d].filter(Boolean).join(" : ")||"Autre",apres:faits[faits.length-1]||null}];S.imprevu=null;noterRetours(t);toast("Retour au dépôt noté");render();break}
  case "repars":{t.retours=retoursDe(t).map(r=>r.fin?r:{...r,fin:new Date().toISOString()});noterRetours(t);toast("Reprise de la tournée notée");render();break}
  case "motif":{const id=el.dataset.id;if(t.st[id]===el.dataset.q){t.st[id]&&delete t.st[id];delete t.motifs[id];pousser({t:t.id,a:id,v:"",e:t.i});render();break}
   S.motif={id,q:el.dataset.q,txt:""};render();setTimeout(()=>$("#motif")?.focus(),0);break}
  case "ouvrir":S.ouvert=el.dataset.id;if(t.pointe&&!t.parti)pointer(t,"depart",new Date().toISOString());render();break;
  case "fermerFiche":S.ouvert=null;S.fen=null;S.manque=null;S.etape=null;render();break;
  case "manqueFermer":S.manque=null;render();break;
  case "etape":S.etape={id:el.dataset.id,c:el.dataset.c,non:false,txt:""};render();break;
  case "etapeNon":S.etape={...S.etape,non:true};render();setTimeout(()=>$("#etape-raison")?.focus(),0);break;
  case "etapeAnnuler":S.etape=null;render();break;
  case "etapeOui":case "etapeOk":{const E=S.etape,f=E&&G(E.id);if(!f)return;let v={ok:true};
   if(a==="etapeOk"){const m=($("#etape-raison")?.value||"").trim();if(!m){toast("Indiquez pourquoi ça n'a pas pu être fait.");$("#etape-raison")?.focus();return}v={ok:false,raison:m.slice(0,300)}}
   S.etape=null;sauverDonnees(t,f,{[E.c]:v});toast(v.ok?"Étape validée":"Noté : pas fait");render();break}
  case "finir":{const id=el.dataset.id,fx=G(id);if(fx&&manquesArret(t,fx).n){S.manque=id;render();return}S.manque=null;S.ouvert=null;S.fen=null;t.st[id]="ok";delete t.motifs[id];Suivi.evenement("arret_marque",{resultat:"ok"});
   const nx=seq(t).findIndex((x,j)=>j>t.i&&!t.st[x]);if(nx>=0)t.i=nx;else if(t.i<seq(t).length-1)t.i++;
   pousser({t:t.id,a:id,v:"ok",e:t.i});toast(nx>=0?"Fait. Client suivant":"Fait");render();scrollTo({top:0});break}
  case "motifNon":S.motif=null;render();break;
  case "motifOk":{const M=S.motif;if(!M)return;const id=M.id,f=G(id),m=($("#motif")?.value||"").trim();
   if(!m){toast("Indiquez la raison.");$("#motif")?.focus();return}
   if(f&&motifPhoto(f,t)&&!(t.preuves||{})[id+"#motif"]){M.txt=m;toast("Prenez la photo : elle est demandée pour ce type d'intervention.",4500);return}
   S.motif=null;S.ouvert=null;S.fen=null;if(t.pointe&&!t.parti)pointer(t,"depart",new Date().toISOString());
   t.st[id]=M.q;t.motifs[id]=m;Suivi.evenement("arret_marque",{resultat:M.q});
   const nx=seq(t).findIndex((x,j)=>j>t.i&&!t.st[x]);if(nx>=0)t.i=nx;else if(t.i<seq(t).length-1)t.i++;
   pousser({t:t.id,a:id,v:M.q,e:t.i,m});toast(M.q==="saute"?"Pas allé, noté. Étape suivante":"Pas fait, noté. Étape suivante");render();scrollTo({top:0,behavior:"smooth"});break}
  case "sautOui":S.saut=el.dataset.id;render();setTimeout(()=>$("#motif")?.focus(),0);break;
  case "sautNon":S.saut=null;render();break;
  case "sauter":{const id=el.dataset.id,m=($("#motif")?.value||"").trim();S.saut=null;if(t.pointe&&!t.parti)pointer(t,"depart",new Date().toISOString());
   t.st[id]="saute";if(m)t.motifs[id]=m;else delete t.motifs[id];Suivi.evenement("arret_marque",{resultat:"saute"});
   const nx=seq(t).findIndex((x,j)=>j>t.i&&!t.st[x]);if(nx>=0)t.i=nx;else if(t.i<seq(t).length-1)t.i++;
   pousser({t:t.id,a:id,v:"saute",e:t.i,m:m||null});toast(nx>=0?"Étape passée. Direction l'étape suivante":"Étape passée");render();scrollTo({top:0,behavior:"smooth"});break}
  case "mark":{const id=el.dataset.id,v=el.dataset.v,adv=!!el.dataset.adv,fx=G(id);
   if(v==="ok"&&t.st[id]!=="ok"&&fx&&manquesArret(t,fx).n){t.i=seq(t).indexOf(id);S.mode="un";S.ouvert=id;S.manque=id;noterEtape(t);render();scrollTo({top:0});return}if(t.pointe&&!t.parti)pointer(t,"depart",new Date().toISOString());  // 1re étape traitée sans départ pointé
   if(t.st[id]===v&&!adv)delete t.st[id];else{t.st[id]=v;Suivi.evenement("arret_marque",{resultat:v})}delete t.motifs[id];
   if(adv&&t.i<seq(t).length-1){t.i++;toast(v==="ok"?"Fait. Étape suivante":"Pas fait. Étape suivante")}
   else if(adv&&Object.keys(t.st).length===seq(t).length)toast("Toutes les étapes sont traitées");
   pousser({t:t.id,a:id,v:t.st[id]||"",e:t.i});render();break}
 }
});
document.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.id==="pin")$('[data-act="login"]').click();if(e.key==="Enter"&&e.target.id==="ent")$('[data-act="ent"]').click()});
addEventListener("online",()=>{vider();viderPhotos();viderDonnees();viderPointages();charger()});
/* Au retour sur l'appli : on renvoie ce qui attend et on recharge. Sauf juste après l'ouverture du choix de fichiers
   (photo, PDF) : Android rend la main avant de livrer le fichier, et un rechargement de l'écran perdrait le choix. */
let choixFichierJusqua=0;
document.addEventListener("click",e=>{const l=e.target.closest&&e.target.closest("label[for],input[type=file]");
 const inp=l&&(l.tagName==="INPUT"?l:document.getElementById(l.htmlFor));if(inp&&inp.type==="file")choixFichierJusqua=Date.now()+120000},true);
document.addEventListener("change",e=>{if(e.target.type==="file")choixFichierJusqua=0},true);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState!=="visible"||!S.jeton)return;
 const go=()=>{vider();viderPhotos();viderDonnees();viderPointages();charger()};
 if(Date.now()<choixFichierJusqua){const t0=Date.now(),att=setInterval(()=>{if(Date.now()>=choixFichierJusqua||Date.now()-t0>120000){clearInterval(att);if(!S.creation)go()}},500)}else go()});
setInterval(()=>{if(document.visibilityState==="visible"&&S.jeton&&!CT())charger()},120000);

/* ---------- matériel sur place, version chauffeur ----------
   Juste le nécessaire : une ligne par article prévu (quantité faite, jamais plus que le prévu pour une livraison,
   puisque le camion n'a chargé que ça) et ses numéros. Une reprise en plus ou un écart passent par un bouton qui ouvre une fenêtre.
   Même structure de lignes que la saisie complète (.matl), lue par lireMateriel. */
const I_REPRISE=sv('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>');
/* Article à numéroter (bac) ? Réglé dans le type : « Articles qui portent un numéro » (début ou mot de l'intitulé) ; vide = tous. */
const numerote=(c,a)=>!(c.numerotes||[]).length||c.numerotes.some(m=>new RegExp("(^|\\s)"+m.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"i").test(a||""));
function ligneMatCh(x,max,extra,num=true){const sel=x.q==null?"":x.q;
 const qte=max!=null?`<select class="mat-q" aria-label="Quantité">${Array.from({length:max+1},(_,k)=>max-k).map(k=>`<option ${+sel===k?"selected":""}>${k}</option>`).join("")}</select>`
  :`<input type="text" class="mat-q" inputmode="numeric" value="${esc(sel)}" placeholder="Qté" aria-label="Quantité">`;
 return `<div class="matl ch${extra?" extra":""}">${qte}<span class="mat-lib"><b>${esc(x.a)}</b><small>${extra?"reprise en plus":x.sens==="r"?"à reprendre":"à livrer"}${max!=null&&!extra?` · prévu ${max}`:""}</small></span>
 ${extra?`<button type="button" class="btn ghost sm" data-mc="del" aria-label="Retirer">${I.x}</button>`:"<span></span>"}
 <input type="hidden" class="mat-a" value="${esc(x.a)}"><input type="hidden" class="mat-s" value="${x.sens}">
 ${num?`<input type="text" class="mat-n" value="${esc(x.n||"")}" placeholder="N° bac (n° étiquette)" aria-label="Numéros des bacs" autocomplete="off">`:""}</div>`}
function saisieMatCh(c,prevu,fait){const id="cx-"+c.id,pv=lignesMat(prevu).filter(x=>x.a),fv=estRealise(fait)?fait:null,fl=fv?lignesMat(fv):[],r=fv||{};
 const pris=new Set();const lignes=pv.map(x=>{const j=fl.findIndex((y,k)=>!pris.has(k)&&cleCharge(y)===cleCharge(x));if(j>=0)pris.add(j);
  const y=j>=0?fl[j]:null;return ligneMatCh({...x,q:y?y.q:x.q,n:y&&y.n||""},x.q,false,numerote(c,x.a))});
 const extras=fl.filter((y,k)=>!pris.has(k)&&y.a).map(y=>ligneMatCh(y,null,true,numerote(c,y.a)));
 const dl=(c.options||[]).length?id+"-cat":"";
 return `<div class="f mat ch" id="${id}" data-num="1" data-champ="${esc(c.id)}">${dl?`<datalist id="${dl}">${c.options.map(o=>`<option value="${esc(o)}">`).join("")}</datalist>`:""}
 <div class="matls">${lignes.join("")}${extras.join("")}${!pv.length&&!extras.length?`<p class="small muted" style="margin:0">Rien de prévu sur le bon.</p>`:""}</div>
 <input type="hidden" class="mat-vu"><input type="checkbox" class="mat-etiq" hidden ${r.etiq?"checked":""}><input type="hidden" class="mat-note" value="${esc(r.note||"")}">
 <div class="row mat-actions"><button type="button" class="btn sm" data-mc="reprise">${I_REPRISE}Reprise</button><button type="button" class="btn sm ghost" data-mc="note">${I.pen}${r.note||r.etiq?"Remarque ✓":"Remarque"}</button></div>
 <div class="mc-voile" hidden></div></div>`}
const champMatDe=box=>{const t=CT(),f=t&&G(seq(t)[t.i]);return (f&&champsDe(f.type_id||t.type).find(c=>c.id===box.dataset.champ))||{}};
function fenetreMat(box,quoi){const v=box.querySelector(".mc-voile"),dl=box.querySelector("datalist")?.id||"";v.hidden=false;
 v.innerHTML=quoi==="reprise"?`<div class="voile" role="dialog" aria-modal="true"><div class="card voile-in"><h3>${I_REPRISE} Reprise en plus</h3>
  <p class="small muted" style="margin:0">Un bac ou un composteur repris alors que le bon ne le prévoyait pas.</p>
  <div class="two"><label class="f">Quantité<input type="text" class="rp-q" inputmode="numeric" value="1"></label><label class="f">Article<input type="text" class="rp-a" ${dl?`list="${dl}"`:""} autocomplete="off" placeholder="ex. BAC 240 OM"></label></div>
  <label class="f">N° bac (n° étiquette)<input type="text" class="rp-n" autocomplete="off"></label>
  <div class="row" style="gap:8px;justify-content:flex-end"><button type="button" class="btn" data-mc="fermer">Annuler</button><button type="button" class="btn pri" data-mc="ajouter">Ajouter</button></div></div></div>`
 :`<div class="voile" role="dialog" aria-modal="true"><div class="card voile-in"><h3>${I.pen} Remarque</h3>
  <label class="f ck"><input type="checkbox" class="rq-e" ${box.querySelector(".mat-etiq").checked?"checked":""}> Étiquette d'adresse corrigée sur place</label>
  <label class="f">Écart ou remarque<textarea class="rq-n" maxlength="300" placeholder="ex. ancien bac HS repris, client absent">${esc(box.querySelector(".mat-note").value)}</textarea></label>
  <div class="row" style="gap:8px;justify-content:flex-end"><button type="button" class="btn" data-mc="fermer">Annuler</button><button type="button" class="btn pri" data-mc="noter">OK</button></div></div></div>`;
 setTimeout(()=>v.querySelector(quoi==="reprise"?".rp-a":".rq-n")?.focus(),0)}
document.addEventListener("click",e=>{const b=e.target.closest("[data-mc]");if(!b)return;const box=b.closest(".mat.ch");if(!box)return;e.preventDefault();
 const v=box.querySelector(".mc-voile"),fermer=()=>{v.hidden=true;v.innerHTML=""};
 switch(b.dataset.mc){
  case "reprise":case "note":fenetreMat(box,b.dataset.mc);break;
  case "fermer":fermer();break;
  case "del":b.closest(".matl").remove();break;
  case "ajouter":{const a=v.querySelector(".rp-a").value.trim(),q=parseFloat(v.querySelector(".rp-q").value.replace(",","."));
   if(!a){toast("Indiquez l'article repris.");v.querySelector(".rp-a").focus();return}
   box.querySelector(".matls").insertAdjacentHTML("beforeend",ligneMatCh({a,q:Number.isFinite(q)?q:1,sens:"r",n:v.querySelector(".rp-n").value.trim()},null,true,numerote(champMatDe(box),a)));
   box.querySelector(".matls>p")?.remove();fermer();toast("Reprise ajoutée : touchez « Enregistrer »");break}
  case "noter":{box.querySelector(".mat-etiq").checked=v.querySelector(".rq-e").checked;box.querySelector(".mat-note").value=v.querySelector(".rq-n").value.trim();
   const n=box.querySelector('[data-mc="note"]');n.innerHTML=I.pen+(box.querySelector(".mat-note").value||box.querySelector(".mat-etiq").checked?"Remarque ✓":"Remarque");fermer();break}}});

/* ---------- encaissement : un chèque se prend en photo ----------
   Repéré d'après les champs du type : une liste dont une option est « Chèque », un nombre en € (montant), un texte « … chèque » (numéro).
   Le chauffeur touche le mode ; « Chèque » ouvre l'appareil photo : la photo est gardée comme document, et le montant
   et le numéro sont lus sur le téléphone (à vérifier). En espèces, seul le montant est demandé. */
const I_EURO=sv('<path d="M17 6.5A7 7 0 1 0 17 17.5"/><path d="M4 10h9M4 14h9"/>');
function paiementDe(cs){const mode=cs.find(c=>(c.type==="choix"||c.type==="multiple")&&(c.options||[]).some(o=>/ch[eè]que/i.test(o)));if(!mode)return null;
 const euros=cs.filter(c=>c.type==="nombre"&&(/€|eur/i.test(c.unite||"")||/montant/i.test(c.libelle))),numero=cs.find(c=>c!==mode&&c.type==="texte"&&/ch[eè]que/i.test(c.libelle));
 const montant=euros.find(c=>/ch[eè]que/i.test(c.libelle))||euros[0],multi=mode.type==="multiple";
 /* Plusieurs moyens cochables (ex. espèces et chèque, chacun son montant) : les cases et les montants restent comme sur la fiche. */
 return {mode,montant,numero,multi,liste:multi?[mode,numero].filter(Boolean):[mode,montant,numero].filter(Boolean)}}
const estCheque=v=>/ch[eè]que/i.test(v||""),sansMontant=v=>/rien|aucun|gratuit/i.test(v||"");
function blocPaiement(t,f,P,d){if(P.multi){const lu=S.chequeLu&&S.chequeLu.f===f.id?S.chequeLu:null;
  return `${saisieChamp(P.mode,d[P.mode.id],"cx-")}${P.mode.ordre?`<span class="small">Chèque à l'ordre de <b>${esc(P.mode.ordre)}</b></span>`:""}
  ${lu&&lu.etat?`<p class="small" style="margin:0;color:var(--muted)">${esc(lu.etat)}</p>`:""}
  <button type="button" class="btn sm" style="align-self:flex-start" data-act="paie" data-v="" data-photo="1">${I.cam}${(t.preuves||{})[f.id+"#doc"]?"Reprendre la photo du chèque":"Photo du chèque"}</button>
  ${P.numero?saisieChamp(P.numero,d[P.numero.id],"cx-"):""}`}
 const v=(S.paie||{})[f.id]??d[P.mode.id]??"",lu=S.chequeLu&&S.chequeLu.f===f.id?S.chequeLu:null;
 return `<div class="f paie"><span>${esc(P.mode.libelle)}</span>
 <div class="paie-modes">${P.mode.options.map(o=>`<button type="button" class="btn sm${o===v?" pri":""}" data-act="paie" data-v="${esc(o)}" ${estCheque(o)?'data-photo="1"':""}>${estCheque(o)?I.cam:""}${esc(o)}</button>`).join("")}</div>
${P.mode.ordre&&(estCheque(v)||!v)?`<span class="small" style="text-transform:none;letter-spacing:0;font-weight:500">Chèque à l'ordre de <b>${esc(P.mode.ordre)}</b>${P.mode.options.filter(o=>!sansMontant(o)).length===1?" uniquement":""}</span>`:""}
 <input type="hidden" id="cx-${esc(P.mode.id)}" value="${esc(v)}"></div>
 ${lu&&lu.etat&&estCheque(v)?`<p class="small" style="margin:0;color:var(--muted)">${esc(lu.etat)}</p>`:""}
 ${v&&!sansMontant(v)&&P.montant?saisieChamp(P.montant,d[P.montant.id],"cx-"):""}
 ${estCheque(v)&&P.numero?saisieChamp(P.numero,d[P.numero.id],"cx-"):""}
 ${estCheque(v)?`<button type="button" class="btn ghost sm" style="align-self:flex-start" data-act="paie" data-v="${esc(v)}" data-photo="1">${I.cam}${(t.preuves||{})[f.id+"#doc"]?"Reprendre la photo du chèque":"Photo du chèque"}</button>`:""}`}
if(!document.getElementById("photoCheque")){const i=document.createElement("input");Object.assign(i,{type:"file",id:"photoCheque",accept:"image/*",hidden:true});i.setAttribute("capture","environment");document.body.appendChild(i)}
/** Montant et numéro lus sur un chèque (texte de l'OCR). Le numéro : 7 chiffres (ligne du bas ou « N° »). */
function lireCheque(txt){const s=String(txt||"").replace(/[Oo](?=\d)|(?<=\d)[Oo]/g,"0");
 const num=(/N[°o]\s*(?:de\s*ch[eè]que)?\s*:?\s*(\d{7})\b/i.exec(s)||/(?:^|\D)(\d{7})(?!\d)/m.exec(s)||[])[1]||"";
 const ms=[...s.matchAll(/(?:€\s*)?(\d{1,3}(?:[ .]\d{3})*|\d{1,5})[,.](\d{2})(?!\d)\s*(€|EUR)?/g)].map(m=>({v:+(m[1].replace(/[ .]/g,"")+"."+m[2]),e:/€/.test(m[0])||!!m[3]})).filter(m=>m.v>0&&m.v<100000);
 const m=ms.find(x=>x.e)||ms[0];return {montant:m?m.v:null,numero:num}}
/** Range des valeurs saisies pour un arrêt (même file d'envoi que « Enregistrer »). */
function sauverDonnees(t,f,d){t.saisies[f.id]=sansVide({...(t.saisies[f.id]||{}),...d});const anc=fileDonnees(),q=anc.filter(x=>!(x.t===t.id&&x.f===f.id));
 q.push({t:t.id,f:f.id,d:{...(anc.find(x=>x.t===t.id&&x.f===f.id)||{}).d,...d},le:Date.now()});LS.set("ch-donnees",JSON.stringify(q));viderDonnees().then(render)}
document.addEventListener("change",async e=>{if(e.target.id!=="photoCheque"||!e.target.files.length)return;const t=CT();if(!t)return;
 const file=e.target.files[0],fid=e.target.dataset.id,f=G(fid);e.target.value="";if(!f)return;const k=fid+"#doc",le=new Date().toISOString();
 const P=paiementDe(champsDe(f.type_id||t.type).filter(champAFaire).filter(c=>c.type!=="materiel"));if(!P)return;
 S.chequeLu={f:fid,etat:"Lecture du chèque…"};render();
 try{const img=await reduirePhoto(file,le);const q=filePhotos().filter(x=>!(x.t===t.id&&x.a===k));q.push({t:t.id,a:k,img,le});
  try{localStorage.setItem("ch-photos",JSON.stringify(q))}catch(_){toast("Mémoire du téléphone pleine : reconnectez-vous pour envoyer les photos en attente.",5000)}
  t.preuves={...(t.preuves||{}),[k]:le};viderPhotos()}catch(x){toast(x.message,4000)}
 try{const {texte}=await ocrDetail(await imagePourOcr(file)),r=lireCheque(texte),oc=P.mode.options.find(estCheque),av=(t.saisies[fid]||{})[P.mode.id],d={[P.mode.id]:P.multi?[...new Set([...[].concat(av||[]),oc])]:(S.paie||{})[fid]||oc};
  if(r.montant!=null&&P.montant)d[P.montant.id]=r.montant;if(r.numero&&P.numero)d[P.numero.id]=r.numero;
  sauverDonnees(t,f,d);if(S.paie)delete S.paie[fid];
  S.chequeLu={f:fid,etat:r.montant!=null||r.numero?"Lu sur la photo : vérifiez le montant et le numéro.":"Photo gardée. Montant et numéro pas lus : tapez-les."}}
 catch(x){console.warn(x);S.chequeLu={f:fid,etat:"Photo gardée. Lecture impossible : tapez le montant et le numéro."}}
 render()});

/* ---------- page d'un arrêt ---------- */
const I_EUR=sv('<path d="M17 6.5A7 7 0 1 0 17 17.5"/><path d="M4 10h9M4 14h9"/>'),I_BOX=sv('<path d="M3 7l9-4 9 4v10l-9 4-9-4z"/><path d="M3 7l9 4 9-4M12 11v10"/>'),
 I_LISTE=sv('<path d="M9 4h6v3H9z"/><path d="M8 5H6v15h12V5h-2"/><path d="M9 12h6M9 16h4"/>'),I_SAUT=sv('<circle cx="12" cy="12" r="9"/><path d="M6 6l12 12"/>');
function partsArret(t,f){const cs=f.isDech?[]:champsDe(f.type_id||t.type),sx=(t.saisies||{})[f.id]||{},d={...(f.donnees||{}),...sx},prevu=f.donnees||{};
 const aFaire=cs.filter(champAFaire).filter(c=>siPrevu(c,f)),mat=aFaire.filter(c=>c.type==="materiel"),etapes=aFaire.filter(c=>c.type==="etape"),autres=aFaire.filter(c=>c.type!=="materiel"&&c.type!=="etape"),P=paiementDe(autres);
 /* Règlement : le mode, le montant (ou les montants), le numéro du chèque et l'attestation signée. */
 const regl=P?autres.filter(c=>P.liste.includes(c)||c===P.montant||(c.type==="nombre"&&/€|eur/i.test(c.unite||""))||(c.type==="case"&&/attest|sign|re[çc]u/i.test(c.libelle))):[];
 const reste=autres.filter(c=>!regl.includes(c));
 return {cs,sx,d,prevu,mat,etapes,regl,reste,P,vus:cs.filter(c=>c.qui==="voit"&&!vide(prevu[c.id])&&c.type!=="materiel")}}
function pageArret(t,f,st,court){const A=partsArret(t,f),{sx,d,prevu,mat,regl,reste,P}=A;
 const prevuMat=mat.flatMap(c=>lignesMat(prevu[c.id]).filter(x=>x.a));
 const j=seq(t).indexOf(f.id),pr=j>0?G(seq(t)[j-1]):null,de=pr&&aPos(pr)?pr:DEPOT;
 /* Pastille : nombre d'articles à livrer ou reprendre (quantité inconnue comptée pour 1). */
 const somme=k=>prevuMat.filter(x=>x.sens===k).reduce((n,x)=>n+(x.q==null?1:Number(x.q)||0),0),nL=somme("l"),nR=somme("r"),nbInter=nL+nR;
 const titreInter=[nL?nL+" à livrer":"",nR?nR+" à reprendre":""].filter(Boolean).join(", ");
 /* Avant d'y aller : le strict minimum (quoi, où) et la carte entière. La fiche complète s'ouvre avec « S'y rendre ». */
 return `<div class="stepcard ${stCl(st)}${court?" plein":""}">
  <div class="between"><p class="who">${esc(f.nom)} ${esc(f.prenom)}${nbInter?`<span class="pastille" title="${esc(titreInter)}">${nbInter}</span>`:""}</p>${st?`<span class="chip ${stCl(st)}">${ST_LIB[st]}</span>`:""}</div>
  <div class="volet-corps">
  ${f.isDech?`<span class="chip info" style="align-self:flex-start">${I.bin} Fin de tournée : déchetterie</span>`:""}
  ${st==="saute"||st==="ko"?`<p class="small" style="margin:0;color:var(--bad)"><b>${st==="saute"?"Pas allé":"Pas fait"}</b>${t.motifs[f.id]?` : ${esc(t.motifs[f.id])}`:""}</p>`:""}
  <p style="color:var(--ink);margin:0;font-weight:600">${I.pin||""}${esc(f.adr)}, ${esc(f.cp)} ${esc(f.ville)}</p>
  ${aPos(f)&&aPos(de)&&(t.parti||!t.pointe)?`<div class="map troncon">${mapSVG([f.id],{h:"t",cur:0,no:j+1,st:t.st,depuis:de,depuisNo:j})}</div>`:""}
  <div class="two">${f.tel?`<a class="btn call" href="tel:${esc(String(f.tel).replace(/[^\d+]/g,""))}">${I.phone}Appeler</a>`:`<span></span>`}<a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=${aPos(f)?f.lat+","+f.lon:encodeURIComponent([f.adr,f.cp,f.ville].join(" "))}&travelmode=driving" target="_blank" rel="noopener">${I.nav}S'y rendre</a></div>
  </div>
 </div>${ficheClient(t,f,st,A)}${fenetreArret(t,f,A)}`}
/* Fiche du client, plein écran, ouverte par « S'y rendre » : tout ce qu'il faut pour traiter l'arrêt, puis Fait / Pas fait. */
function ficheClient(t,f,st,A){if(S.ouvert!==f.id)return"";const {sx,d,prevu,mat,regl,reste,P}=A;
 const fait=c=>c.type==="materiel"?estRealise(sx[c.id]):!vide(d[c.id]),preuve=!!(t.preuves||{})[f.id];
 const outil=(act,ic,lib,ok,extra="")=>`<button type="button" class="outil${ok?" ok":""}" data-act="${act}" ${extra}>${ic}<span>${lib}</span></button>`;
 const outils=[
  f.tel?`<a class="outil" href="tel:${esc(String(f.tel).replace(/[^\d+]/g,""))}">${I.phone}<span>Appeler</span></a>`:"",
  `<a class="outil" href="https://www.google.com/maps/dir/?api=1&destination=${aPos(f)?f.lat+","+f.lon:encodeURIComponent([f.adr,f.cp,f.ville].join(" "))}&travelmode=driving" target="_blank" rel="noopener">${I.nav}<span>Itinéraire</span></a>`,
  mat.length?outil("fen",I_BOX,"Matériel",mat.every(fait),'data-m="mat"'):"",
  regl.length?outil("fen",I_EUR,"Règlement",!!(P&&!vide(d[P.mode.id]))&&!controlesArret(t,f,A).some(x=>x.cle==="regl"&&!x.ok),'data-m="regl"'):"",
  reste.length?outil("fen",I_LISTE,"À remplir",reste.every(fait),'data-m="reste"'):"",
  !f.isDech?outil("fen",I.pen,"Note",!!sx._note,'data-m="note"'):"",
  S.base12&&!f.isDech?`<label class="outil${preuve?" ok":""}" for="photoPreuve">${I.cam}<span>Photo</span></label><input type="file" id="photoPreuve" accept="image/*" capture="environment" hidden data-id="${esc(f.id)}">`:""].filter(Boolean);
 return `<div class="plein-ecran" role="dialog" aria-modal="true">
  <div class="pe-tete"><button class="btn ghost sm" data-act="fermerFiche" aria-label="Fermer">${I.x}</button><p class="who">${esc(f.nom)} ${esc(f.prenom)}</p>${st?`<span class="chip ${stCl(st)}">${ST_LIB[st]}</span>`:"<span></span>"}</div>
  <div class="pe-corps">
   <p style="margin:0;font-weight:600">${esc(f.adr)}, ${esc(f.cp)} ${esc(f.ville)}</p>
   ${f.infos?`<div class="infos"><b>${f.isDech?"Horaires et consignes":"Infos"}</b>${esc(f.infos)}</div>`:""}
   ${A.vus.length?`<dl class="champs-ch">${A.vus.map(c=>`<div><dt>${esc(c.libelle)}</dt><dd>${esc(valeurLisible(c,prevu[c.id]))}</dd></div>`).join("")}</dl>`:""}
   <div class="outils n${outils.length}">${outils.join("")}</div>
   ${sx._note?`<p class="small" style="margin:0"><b>Note :</b> ${esc(sx._note)}</p>`:""}
   ${listeCoches(t,f,A)}
  </div>
  <div class="pe-pied"><button class="btn n${st==="ko"?"":" off"}" data-act="motif" data-q="ko" data-id="${esc(f.id)}">${I.x}Pas fait</button><button class="btn y" data-act="finir" data-id="${esc(f.id)}">${I.check}Fait</button></div>
 </div>`}
function fenetreArret(t,f,A){
 if(S.motif&&S.motif.id===f.id){const q=S.motif.q,photo=motifPhoto(f,t),k=f.id+"#motif",le=(t.preuves||{})[k];
  return `<div class="voile" role="dialog" aria-modal="true"><div class="card voile-in"><h3>${q==="saute"?I_SAUT:I.x} ${q==="saute"?"Ne pas s'y rendre":"Pas fait"}</h3>
  <p class="small muted" style="margin:0">${q==="saute"?"Vous n'y allez pas : l'arrêt sort du trajet du jour.":"Vous y êtes allé, mais l'intervention n'a pas pu se faire."}</p>
  <label class="f">Pourquoi ?<input type="text" id="motif" maxlength="300" value="${esc(S.motif.txt||"")}" list="motifs-l" placeholder="${q==="saute"?"ex. route barrée, plus le temps":"ex. client absent, accès fermé"}" autocomplete="off"></label>
  <datalist id="motifs-l">${(q==="saute"?["Route barrée","Plus le temps","Client a annulé","Véhicule en panne"]:["Client absent","Accès fermé","Bac introuvable","Matériel manquant","Refus du client"]).map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  ${photo?`<div class="f"><span>Photo${photo?" (obligatoire)":""}</span><label class="btn ${le?"":"pri"}" for="photoMotif" style="align-self:flex-start">${I.cam}${le?"Reprendre la photo":"Prendre en photo"}</label>
   <input type="file" id="photoMotif" accept="image/*" capture="environment" hidden data-id="${esc(k)}">${le?`<p class="small muted" style="margin:0">✓ Photo prise</p>`:""}</div>`:""}
  <div class="row" style="gap:8px;justify-content:flex-end"><button class="btn" data-act="motifNon">Annuler</button><button class="btn pri" data-act="motifOk">Confirmer</button></div></div></div>`}
 if(S.etape&&S.etape.id===f.id)return fenetreEtape(f);
 const m=S.fen&&S.fen.id===f.id?S.fen.m:"";if(!m)return S.manque===f.id&&S.ouvert===f.id?fenetreManques(t,f):"";const {sx,d,prevu,P}=A;
 const tit={mat:[I_BOX,"Matériel"],regl:[I_EUR,"Règlement"],reste:[I_LISTE,"À remplir"],note:[I.pen,"Note"]}[m];if(!tit)return"";
 const corps=m==="note"?`<label class="f">Votre note sur ce passage<textarea id="cx-_note" maxlength="500" rows="5" placeholder="ex. bac posé derrière le portail, voisin prévenu">${esc(sx._note||"")}</textarea></label>`
  :m==="mat"?A.mat.map(c=>saisieMatCh(c,prevu[c.id],sx[c.id])).join("")
  :m==="regl"?(()=>{const a=attenduReglement(A);return a&&a.vol?`<p class="small" style="margin:0">Montant attendu : <b>${euro(a.montant)}</b> (${nb(a.vol)} m³ × ${euro(a.prix)}${a.manut?` + manutention ${euro(a.manut)}`:""}). Gratuit avec un bon de gratuité.</p>`:a?`<p class="small muted" style="margin:0">${euro(+P.mode.tarif_m3)} le m³${+P.mode.tarif_manut>0?`, plus ${euro(+P.mode.tarif_manut)} de manutention`:""} : saisissez les volumes pour voir le montant.</p>`:""})()+blocPaiement(t,f,P,d)+A.regl.filter(c=>!P.liste.includes(c)&&!(c===P.montant&&!P.multi)).map(c=>champCh(t,f,c,d)).join("")
  :A.reste.map(c=>champCh(t,f,c,d)).join("");
 return `<div class="voile" role="dialog" aria-modal="true"><div class="card voile-in fen"><h3>${tit[0]} ${tit[1]}</h3>
  <div class="champs-saisie">${corps}</div>
  <div class="row" style="gap:8px;justify-content:flex-end"><button class="btn" data-act="fen" data-m="">Fermer</button><button class="btn pri" data-act="saveFen" data-id="${esc(f.id)}">${I.check}Enregistrer</button></div></div></div>`}

/* Fiche du client : ce qui est « À valider », dans n'importe quel ordre.
   Une case par ligne de matériel prévue (cocher = ligne faite à la quantité prévue, décocher = 0 ; la fenêtre Matériel enregistrée vaut aussi validation),
   puis les étapes du type (ex. saisie dans l'appli de la déchetterie) : « Fait », ou « Pas fait » avec la raison. */
function lignesCoches(A){const {mat,prevu,sx}=A;return mat.flatMap(c=>{const fl=estRealise(sx[c.id])?lignesMat(sx[c.id]):null,vu=!!(fl&&sx[c.id].vu);
  return lignesMat(prevu[c.id]).filter(x=>x.a).map((x,i)=>{const y=fl&&fl.find(z=>cleCharge(z)===cleCharge(x));return {c,i,x,ok:!!(y&&y.q!=null&&y.q>0&&(x.q==null||y.q>=x.q)),vu}})})}
/* ---------- contrôles tirés des champs du type, vérifiés avant « Fait » ----------
   Règlement selon les modalités (moyen, montants, n° de chèque, attestation, montant attendu d'après les m³ si un prix est réglé),
   récépissé remis s'il y a un règlement ou un bon de gratuité, n° des bacs livrés. Chaque contrôle : { cle, titre, ok, detail, fen }. */
const euro=v=>(Math.round(v*100)/100).toLocaleString("fr-FR")+" €";
const estRecepisse=c=>c.type!=="etape"&&/r[ée]c[ée]piss/i.test(c.libelle||"");
/** Montant attendu d'après les volumes saisis : prix au m³ réglé sur le champ « moyen de paiement », plus un supplément fixe si la manutention est cochée. */
function attenduReglement(A){const P=A.P;if(!P||!(+P.mode.tarif_m3>0))return null;const modes=[].concat(A.d[P.mode.id]||[]).filter(Boolean);
 const vols=A.cs.filter(c=>c.type==="nombre"&&c.qui==="remplit"&&/m³|m3/i.test(c.unite||"")),vol=vols.reduce((n,c)=>n+(+A.d[c.id]||0),0);
 const prix=+P.mode.tarif_m3,manut=modes.some(m=>/manut/i.test(m))&&+P.mode.tarif_manut>0?+P.mode.tarif_manut:0;
 return{vol,prix,manut,montant:Math.round((vol*prix+manut)*100)/100,vols:vols.length}}
function controlesArret(t,f,A){const out=[],{P,d,sx}=A;
 if(P){const modes=[].concat(d[P.mode.id]||[]).filter(Boolean),gratuit=modes.some(sansMontant),payes=modes.filter(m=>!sansMontant(m)&&!/manut/i.test(m)),manque=[];
  const euros=A.regl.filter(c=>c.type==="nombre"),encaisse=euros.reduce((n,c)=>n+(+d[c.id]||0),0);
  if(!modes.length)manque.push("moyen de paiement à choisir");
  payes.forEach(m=>{const c=P.multi?euros.find(x=>x.libelle.toLowerCase().includes(m.toLowerCase().slice(0,5)))||P.montant:P.montant;if(c&&!(+d[c.id]>0))manque.push("montant "+(P.multi?m.toLowerCase():"encaissé")+" à saisir")});
  if(payes.some(estCheque)&&P.numero&&vide(d[P.numero.id]))manque.push("n° de chèque à saisir");
  A.regl.filter(c=>c.type==="case"&&vide(d[c.id])).forEach(c=>manque.push(c.libelle.toLowerCase()+(c.photo?" (photo)":"")));
  const att=attenduReglement(A);
  if(att&&modes.length&&!gratuit){if(att.vols&&!att.vol)manque.push("volumes (m³) à saisir pour calculer le montant");
   else if(att.vol&&Math.abs(encaisse-att.montant)>0.01&&!manque.length&&vide(sx._note))manque.push(`attendu ${euro(att.montant)} (${nb(att.vol)} m³ × ${euro(att.prix)}${att.manut?" + manutention "+euro(att.manut):""}), encaissé ${euro(encaisse)} : corrigez, ou expliquez l'écart dans la Note`)}
  out.push({cle:"regl",titre:"Règlement fait selon les modalités",ok:!manque.length,detail:manque.join(" · "),fen:manque.length===1&&/^volumes/.test(manque[0])?"reste":"regl"});
  const rec=A.cs.find(c=>c.qui==="remplit"&&estRecepisse(c));
  if(rec&&modes.length)out.push({cle:"rec",titre:gratuit&&!payes.length?"Bon de gratuité remis au client":"Récépissé remis au client",ok:!vide(d[rec.id]),detail:vide(d[rec.id])?"notez son n° ("+rec.libelle+")":"",fen:"reste"})}
 A.mat.filter(c=>(c.numerotes||[]).length).forEach(c=>{const fl=estRealise(sx[c.id])?lignesMat(sx[c.id]):[],manque=[];
  lignesMat(A.prevu[c.id]).filter(x=>x.a&&x.sens==="l"&&numerote(c,x.a)).forEach(x=>{const y=fl.find(z=>cleCharge(z)===cleCharge(x)),q=y?y.q:x.q;
   if(q>0&&numerosMat(y&&y.n).length<q)manque.push(`${nb(q)} × ${x.a}`)});
  if(manque.length||fl.some(y=>y.sens==="l"&&numerote(c,y.a)&&y.n))out.push({cle:"num-"+c.id,titre:"N° des bacs livrés",ok:!manque.length,detail:manque.length?"à saisir : "+manque.join(", "):"",fen:"mat"})});
 return out}
/** Ce qui reste à valider avant « Fait » : lignes de matériel ni cochées ni revues, étapes sans réponse, contrôles pas bons. */
function manquesArret(t,f){if(f.isDech)return{lignes:[],etapes:[],ctrl:[],n:0};const A=partsArret(t,f),lignes=lignesCoches(A).filter(l=>!l.ok&&!l.vu),etapes=A.etapes.filter(c=>!etapeFaite(A.sx[c.id])),ctrl=controlesArret(t,f,A).filter(x=>!x.ok);
 return{A,lignes,etapes,ctrl,n:lignes.length+etapes.length+ctrl.length}}
const ctrlHtml=x=>`<button type="button" class="coche etape${x.ok?" ok":""}" data-act="fen" data-m="${x.fen}"><span class="case">${x.ok?I.check:""}</span>
  <span class="sens">Contrôle</span><span class="lib">${esc(x.titre)}${!x.ok&&x.detail?`<small>${esc(x.detail)}</small>`:""}</span></button>`;
const cocheHtml=(f,l)=>`<label class="coche${l.ok?" ok":""}"><input type="checkbox" data-coche="${esc(l.c.id)}" data-i="${l.i}" data-id="${esc(f.id)}" ${l.ok?"checked":""}>
  <span class="sens ${l.x.sens}">${l.x.sens==="r"?"Reprendre":"Livrer"}</span><span>${l.x.q==null?"?":nb(l.x.q)} × ${esc(l.x.a)}</span></label>`;
function etapeHtml(f,c,v){const ok=etapeFaite(v),ko=ok&&v.ok===false;
 return `<button type="button" class="coche etape${ok?ko?" ko":" ok":""}" data-act="etape" data-c="${esc(c.id)}" data-id="${esc(f.id)}"><span class="case">${ok?ko?I.x:I.check:""}</span>
  <span class="sens">Étape</span><span class="lib">${esc(c.libelle)}${ko?`<small>Pas fait : ${esc(v.raison)}</small>`:""}</span></button>`}
function listeCoches(t,f,A){const lignes=lignesCoches(A),ctrl=f.isDech?[]:controlesArret(t,f,A);if(!lignes.length&&!A.etapes.length&&!ctrl.length)return"";
 return `<div class="coches"><b class="small">À valider</b>${lignes.map(l=>cocheHtml(f,l)).join("")}${A.etapes.map(c=>etapeHtml(f,c,A.sx[c.id])).join("")}${ctrl.map(ctrlHtml).join("")}</div>`}
/* Fenêtre d'une étape : « C'est fait ? » Oui, ou Non avec la raison (obligatoire). */
function fenetreEtape(f){const E=S.etape,c=champsDe(f.type_id||(CT()||{}).type).find(x=>x.id===E.c);if(!c)return"";const v=((CT().saisies||{})[f.id]||{})[c.id],raison=E.txt||(v&&v.ok===false?v.raison||"":"");
 return `<div class="voile" role="dialog" aria-modal="true"><div class="card voile-in"><h3>${I_LISTE} ${esc(c.libelle)}</h3>
  ${E.non?`<label class="f">Pourquoi ça n'a pas pu être fait ?<input type="text" id="etape-raison" maxlength="300" value="${esc(raison)}" list="etape-l" placeholder="ex. appli en panne, pas de réseau" autocomplete="off"></label>
  <datalist id="etape-l">${["Pas de réseau","Appli en panne","Client inconnu dans l'appli","Volume non mesurable"].map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
  <div class="row" style="gap:8px;justify-content:flex-end"><button class="btn" data-act="etapeAnnuler">Annuler</button><button class="btn pri" data-act="etapeOk">Confirmer</button></div>`
  :`<p style="margin:0">C'est fait ?</p>
  <div class="row" style="gap:8px;justify-content:flex-end"><button class="btn" data-act="etapeAnnuler">Plus tard</button><button class="btn n" data-act="etapeNon">${I.x}Non</button><button class="btn y" data-act="etapeOui">${I.check}Oui, c'est fait</button></div>`}</div></div>`}
/* Fenêtre « Il reste à valider » : montrée quand on touche « Fait » alors que tout n'est pas validé. On valide dedans, puis « Terminer ». */
function fenetreManques(t,f){const M=manquesArret(t,f);
 return `<div class="voile" role="dialog" aria-modal="true"><div class="card voile-in"><h3>${M.n?I_LISTE+" Il reste à valider":I.check+" Tout est validé"}</h3>
  ${M.n?`<p class="small muted" style="margin:0">Chaque étape doit être faite, dans l'ordre que vous voulez. Si une étape n'a pas pu se faire, répondez « Non » et donnez la raison.</p>
  <div class="coches">${M.lignes.map(l=>cocheHtml(f,l)).join("")}${M.etapes.map(c=>etapeHtml(f,c,M.A.sx[c.id])).join("")}${M.ctrl.map(ctrlHtml).join("")}</div>
  ${M.lignes.length?`<p class="small muted" style="margin:0">Pas tout livré ou repris ? Corrigez les quantités dans <button type="button" class="lien-mini" data-act="fen" data-m="mat">Matériel</button>.</p>`:""}`:""}
  <div class="row" style="gap:8px;justify-content:flex-end"><button class="btn" data-act="manqueFermer">Retour</button><button class="btn y" data-act="finir" data-id="${esc(f.id)}" ${M.n?"disabled":""}>${I.check}Terminer</button></div></div></div>`}
document.addEventListener("change",e=>{const cid=e.target.dataset&&e.target.dataset.coche;if(cid==null)return;const t=CT(),f=t&&G(e.target.dataset.id);if(!f)return;
 const pv=lignesMat((f.donnees||{})[cid]).filter(x=>x.a),av=(t.saisies[f.id]||{})[cid],fl=estRealise(av)?lignesMat(av):[],x=pv[+e.target.dataset.i];if(!x)return;
 const pris=new Set(),lignes=pv.map(p=>{const j=fl.findIndex((y,k)=>!pris.has(k)&&cleCharge(y)===cleCharge(p));if(j>=0)pris.add(j);const y=j>=0?fl[j]:null;
  const q=p===x?(e.target.checked?(p.q==null?1:p.q):0):(y?y.q:0);return {...p,q,...(y&&y.n?{n:y.n}:{})}});
 fl.forEach((y,k)=>{if(!pris.has(k))lignes.push(y)});
 sauverDonnees(t,f,{[cid]:{...(estRealise(av)?av:{}),lignes}})});
/* Champ montré seulement si le matériel prévu contient un article (ex. l'attestation : composteurs seulement). Réglé dans le type. */
function siPrevu(c,f){if(!c.si)return true;const m=String(c.si).toLowerCase();
 return champsDe(f.type_id).filter(x=>x.type==="materiel").some(x=>lignesMat((f.donnees||{})[x.id]).some(l=>(l.a||"").toLowerCase().includes(m)))}
/* Case à prouver par une photo (ex. attestation signée) : la photo coche la case. */
function champCh(t,f,c,d){if(!(c.type==="case"&&c.photo))return saisieChamp(c,d[c.id],"cx-");const k=f.id+"#"+c.id,le=(t.preuves||{})[k];
 return `<div class="f"><span>${esc(c.libelle)}</span><input type="checkbox" id="cx-${esc(c.id)}" hidden ${d[c.id]?"checked":""}>
 <label class="btn ${le||d[c.id]?"":"pri"}" for="photoAttest" style="align-self:flex-start">${I.cam}${le?"Reprendre la photo":"Prendre en photo"}</label>
 <input type="file" id="photoAttest" accept="image/*" capture="environment" hidden data-id="${esc(k)}" data-champ="${esc(c.id)}">
 ${le?`<p class="small muted" style="margin:0">✓ Photo prise le ${new Date(le).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}</p>`:""}</div>`}

/* Photo exigée avec la raison d'un « pas fait » / « pas allé » : réglé par type dans l'admin (lu dans les réglages du chauffeur). */
const motifPhoto=(f,t)=>(S.motifPhoto||[]).includes(f.type_id||t.type);

/* Démarrage : en fin de fichier, une fois toutes les icônes et fonctions définies. */
const I_OEIL=sv('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>');
render();if(S.jeton){vider().then(charger);viderPhotos();viderDonnees();viderPointages()}else S.charge=true;
