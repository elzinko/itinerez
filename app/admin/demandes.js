/* Demandes en ligne : formulaire public de l'entreprise, demandes reçues (accepter = créer le client, refuser = prévenir
   le client), mails envoyés aux clients (confirmation, passage prévu, intervention faite, refus).
   Le client n'a pas de compte : il suit sa demande avec le lien reçu par mail (demande.html?s=…). */
const DEM_ST={nouvelle:["Nouvelle","info"],acceptee:["Acceptée","ok"],refusee:["Refusée","bad"],faite:["Faite","ok"],annulee:["Annulée par le client","warn"]};
const MAIL_MOTIF={confirmation:"Demande reçue",passage:"Passage prévu",fait:"Intervention faite",refus:"Demande refusée"};
const MAIL_ST={attente:["En attente d'envoi","warn"],envoye:["Envoyé","ok"],erreur:["Échec","bad"]};
const DM=id=>DEMANDES.find(d=>d.id===id);
const lienFormulaire=()=>COMPTE.entreprise.demandes_lien?`${location.origin}/demande.html?f=${COMPTE.entreprise.demandes_lien}`:"";
const lienSuivi=d=>`${location.origin}/demande.html?s=${d.suivi}`;
const demNouvelles=()=>DEMANDES.filter(d=>d.statut==="nouvelle").length;
const hfr2=m=>Math.floor(m/60)+" h"+(m%60?" "+String(m%60).padStart(2,"0"):"");
const creneauTexte=d=>d.passage_date&&d.passage_debut!=null?`${fdate(d.passage_date)}, ${hfr2(d.passage_debut)} – ${hfr2(d.passage_fin)}`:"";
/** Vide la file des mails (fonction serveur « courriels ») : sans effet si l'envoi n'est pas branché. */
function relancerMails(){try{if(sb&&!sb.demo&&sb.functions)sb.functions.invoke("courriels",{body:{}}).then(()=>{},()=>{})}catch(e){}}
async function rechargerDemandes(){if(!sb)return;const q=t=>sb.from(t).select("*").eq("entreprise_id",EID());
 const [d,c]=await Promise.all([q("demandes").order("cree_le",{ascending:false}),q("courriels").order("cree_le",{ascending:false}).limit(200)]);
 if(!d.error)DEMANDES=d.data;if(!c.error)COURRIELS=c.data}
/** Après l'envoi d'une tournée datée : annonce le créneau de passage aux clients venus d'une demande. */
async function prevenirPassages(t){if(!BASE_0015||!t.date||!t.envoyee||t.modele)return;
 const ids=new Set(DEMANDES.filter(d=>d.statut==="acceptee"&&d.fiche_id&&t.ids.includes(d.fiche_id)).map(d=>d.fiche_id));if(!ids.size)return;
 const p=passages(seq(t),t),h={};ids.forEach(id=>{if(p[id])h[id]=p[id].arrivee});
 try{const {data,error}=await sb.rpc("prevenir_passages",{p_tournee:t.id,p_heures:h});if(error)throw error;
  if(data){await rechargerDemandes();relancerMails();toast(`${data} client${data>1?"s":""} prévenu${data>1?"s":""} du jour et de l'heure de passage`,3500)}}
 catch(e){console.warn(e)}}

function demandesVue(){
 const tete=`<div class="head"><div><h2>Demandes</h2><p class="lead small">Vos clients demandent une intervention en ligne, sans compte. Ils reçoivent par mail la confirmation, puis le jour et l'heure de passage.</p></div></div>`;
 if(!BASE_0015)return tete+`<p class="note">La base doit être mise à jour pour recevoir les demandes en ligne.</p>`;
 const f=S.dst||"nouvelle",cnt=k=>DEMANDES.filter(d=>k==="toutes"||d.statut===k).length;
 const rows=DEMANDES.filter(d=>f==="toutes"||d.statut===f);
 const filtres=[["nouvelle","À traiter"],["acceptee","Acceptées"],["faite","Faites"],["refusee","Refusées"],["annulee","Annulées"],["toutes","Toutes"]];
 return tete+`<div class="tgrid dgrid"><div style="display:flex;flex-direction:column;gap:14px;min-width:0">
 <div class="dfiltres" role="tablist">${filtres.map(([k,l])=>`<button role="tab" data-act="demFiltre" data-k="${k}" aria-selected="${f===k}">${l}${cnt(k)?` <span class="n">${cnt(k)}</span>`:""}</button>`).join("")}</div>
 ${rows.length?`<div class="tblw"><table class="dt"><thead><tr><th>Reçue</th><th>Client</th><th class="hm">Adresse</th><th>Demande</th><th>État</th></tr></thead><tbody>
 ${rows.map(d=>`<tr data-dem="${d.id}"><td class="nw small">${new Date(d.cree_le).toLocaleDateString("fr-FR",{day:"numeric",month:"short"})}<br><span class="muted">${new Date(d.cree_le).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}</span></td>
  <td class="lead1"><b>${esc(fullName(d))}</b><br><span class="small muted">${esc(d.tel||d.email)}</span></td>
  <td class="hm small">${esc([d.adr,[d.cp,d.ville].filter(Boolean).join(" ")].filter(Boolean).join(", "))}</td>
  <td class="small">${d.type_id&&TY(d.type_id)?typeChip(d.type_id)+"<br>":""}${esc((d.details||"").slice(0,90))}${(d.details||"").length>90?"…":""}</td>
  <td><span class="chip ${DEM_ST[d.statut][1]}">${DEM_ST[d.statut][0]}</span>${d.statut==="acceptee"&&creneauTexte(d)?`<br><span class="small muted">${esc(creneauTexte(d))}</span>`:""}</td></tr>`).join("")}</tbody></table></div>`
 :`<div class="empty">${DEMANDES.length?"Aucune demande ici.":COMPTE.entreprise.demandes_lien?"Aucune demande pour l'instant. Diffusez le lien du formulaire : site, réseaux sociaux, mail, affiche.":"Ouvrez le formulaire en ligne pour recevoir les demandes de vos clients."}</div>`}
 </div><div style="display:flex;flex-direction:column;gap:14px;min-width:0">
 ${carteFormulaire()}${carteMails()}</div></div>`}

function carteFormulaire(){const e=COMPTE.entreprise,l=lienFormulaire(),enLigne=TYPES.filter(y=>y.en_ligne&&!y.archive);
 return `<div class="card"><h3>Formulaire en ligne</h3>
 ${l?`<label class="f">Lien à diffuser<input type="text" id="dem-lien" value="${esc(l)}" readonly></label>
  <div class="row"><button class="btn sm" data-act="demCopier">${I.copy}Copier</button><a class="btn sm" href="${esc(l)}" target="_blank" rel="noopener">Ouvrir</a><button class="btn ghost sm" data-act="demOuvrir" data-o="0">Fermer le formulaire</button></div>
  <p class="small muted">À mettre sur votre site, en lien ou intégré dans la page :<br><code class="small" style="word-break:break-all">&lt;iframe src="${esc(l)}" style="width:100%;height:1200px;border:0"&gt;&lt;/iframe&gt;</code></p>`
 :`<p class="small">Le formulaire est fermé. En l'ouvrant, vous obtenez un lien à diffuser à vos clients.</p><div class="row"><button class="btn pri sm" data-act="demOuvrir" data-o="1">Ouvrir le formulaire</button></div>`}
 <p class="small">${enLigne.length?`Demandes proposées : ${enLigne.map(y=>typeChip(y.id)).join(" ")}`:`<span style="color:var(--warn)">${I.warn} Aucun type n'est proposé en ligne : le client pourra seulement décrire sa demande.</span>`} <button class="btn ghost sm" style="text-decoration:underline;color:var(--sp);min-height:0;padding:0" data-nav="types">Choisir dans Types</button></p>
 <details class="small"${e.contact_tel||e.contact_email||e.demandes_texte?"":" open"}><summary>Message et coordonnées montrés au client</summary>
  <label class="f">Message en haut du formulaire<textarea id="dem-texte" maxlength="1500" placeholder="ex. Enlèvement sur rendez-vous, gratuit pour les habitants du secteur.">${esc(e.demandes_texte||"")}</textarea></label>
  <div class="grid2"><label class="f">Téléphone<input type="tel" id="dem-tel" value="${esc(e.contact_tel||"")}"></label><label class="f">E-mail de réponse<input type="email" id="dem-email" value="${esc(e.contact_email||"")}"></label></div>
  <div class="grid2"><label class="f">Créneau annoncé : avant l'heure prévue (min)<input type="number" id="dem-av" min="0" max="480" value="${esc(e.creneau_avant??30)}"></label><label class="f">après l'heure prévue (min)<input type="number" id="dem-ap" min="0" max="480" value="${esc(e.creneau_apres??60)}"></label></div>
  <div class="row"><button class="btn sm" data-act="demReglages">Enregistrer</button></div></details></div>`}

function carteMails(){const l=COURRIELS.slice(0,15),att=COURRIELS.filter(c=>c.statut==="attente").length;
 return `<div class="card"><h3>Mails aux clients</h3>
 ${att?`<p class="small muted">${att} mail${att>1?"s":""} en attente d'envoi. ${typeof DEMO!=="undefined"&&DEMO?"En démo, les mails ne partent jamais : touchez-en un pour le lire.":"Ils partent dès que le service d'envoi est branché."}</p>`:""}
 ${l.length?`<ul class="flist">${l.map(c=>`<li><button class="fitem" data-mail="${c.id}" style="width:100%;text-align:left"><b>${esc(MAIL_MOTIF[c.motif]||c.motif)}</b><span class="small muted">${esc(c.a)} · ${new Date(c.cree_le).toLocaleDateString("fr-FR",{day:"numeric",month:"short"})}</span><span class="chip ${MAIL_ST[c.statut][1]}">${MAIL_ST[c.statut][0]}</span></button></li>`).join("")}</ul>`
 :`<p class="small muted">Aucun mail pour l'instant. Le client en reçoit un quand sa demande arrive, quand le passage est fixé (tournée envoyée au chauffeur) et quand l'intervention est faite.</p>`}</div>`}

function demandePanel(){const d=S.form,y=d.type_id&&TY(d.type_id),cs=y?(y.champs||[]).filter(c=>!vide((d.donnees||{})[c.id])):[],st=DEM_ST[d.statut],fi=d.fiche_id&&G(d.fiche_id);
 const avenir=TOURS.filter(t=>upcoming(t)&&!t.envoyee).sort((a,b)=>(a.date||"9").localeCompare(b.date||"9"));
 const ligne=(l,v)=>v?`<tr><th>${l}</th><td>${v}</td></tr>`:"";
 return `<div class="scrim" data-act="closePanel"></div><aside class="panel" role="dialog" aria-modal="true" aria-label="Demande">
 <div class="ph"><div class="grow"><h2>${esc(fullName(d))}</h2><span class="small muted">Reçue le ${new Date(d.cree_le).toLocaleString("fr-FR",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})}</span></div><button class="btn ghost" data-act="closePanel" aria-label="Fermer">${I.x}</button></div>
 <div class="pb"><div class="card"><div class="between">${y?typeChip(y.id):"<span></span>"}<span class="chip ${st[1]}">${st[0]}</span></div>
  <table class="dt syn"><tbody>
  ${ligne("Adresse",esc([d.adr,[d.cp,d.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ")))}
  ${ligne("Téléphone",d.tel?`<a href="tel:${esc(d.tel.replace(/\s/g,""))}">${esc(d.tel)}</a>`:"")}${ligne("E-mail",d.email?`<a href="mailto:${esc(d.email)}">${esc(d.email)}</a>`:"")}
  ${ligne("À faire",esc(d.details).replace(/\n/g,"<br>"))}${cs.map(c=>ligne(esc(c.libelle),esc(valeurLisible(c,d.donnees[c.id])))).join("")}
  ${ligne("Disponibilités",esc(d.souhait))}${ligne("Passage annoncé",esc(creneauTexte(d)))}${d.statut==="refusee"?ligne("Motif du refus",esc(d.motif)||"<span class='muted'>aucun</span>"):""}
  </tbody></table>
  <p class="small muted">Suivi du client : <a href="${esc(lienSuivi(d))}" target="_blank" rel="noopener">voir sa page</a>${d.email?"":" · pas d'e-mail : prévenez-le par téléphone"}</p></div>
  ${d.statut==="nouvelle"&&!d._refus?`<p class="small">Accepter crée le client dans vos fiches (avec ces informations), à mettre ensuite dans une tournée. Le jour et l'heure de passage lui sont envoyés quand la tournée part chez le chauffeur.</p>`:""}
  ${d._refus?`<div class="card"><label class="f">Motif montré au client (facultatif)<textarea id="dem-motif" maxlength="1000" placeholder="ex. Nous ne collectons pas les gravats. Déposez-les à la déchetterie de …">${esc(d.motif||"")}</textarea></label></div>`:""}
  ${d.statut==="acceptee"?`<div class="card"><h3>Mettre dans une tournée</h3>
   ${fi?`<p class="small">Client : <button class="btn ghost sm" style="text-decoration:underline;color:var(--sp);min-height:0;padding:0" data-act="demVoirFiche">${esc(fullName(fi))}</button>${toursOf(fi.id).some(upcoming)?` · déjà dans ${toursOf(fi.id).filter(upcoming).map(t=>`« ${esc(tName(t))} »`).join(", ")}`:""}</p>`:`<p class="small muted">La fiche du client a été supprimée.</p>`}
   ${fi?`<div class="row"><select id="dem-tour" style="flex:1"><option value="">Nouvelle tournée</option>${avenir.map(t=>`<option value="${t.id}">${esc(fdate(t.date))} · ${esc(tName(t))}</option>`).join("")}</select><button class="btn pri sm" data-act="demVersTournee">Ouvrir la tournée</button></div>`:""}</div>`:""}</div>
 <div class="pf"><button class="btn ghost danger" data-act="demSuppr">${I.trash}Supprimer</button><span class="sp"></span>
  ${d.statut==="nouvelle"?(d._refus?`<button class="btn" data-act="demRefusAnnule">Annuler</button><button class="btn danger" data-act="demRefuser">Refuser et prévenir</button>`:`<button class="btn" data-act="demRefus">Refuser</button><button class="btn pri" data-act="demAccepter">${I.check}Accepter</button>`)
   :d.statut==="acceptee"?`<button class="btn" data-act="demRemettre">Remettre à traiter</button>`:`<button class="btn" data-act="closePanel">Fermer</button>`}</div></aside>`}

function mailPanel(){const c=S.form,d=c.demande_id&&DM(c.demande_id),st=MAIL_ST[c.statut];
 const texte=c.texte.replaceAll("{{lien}}",d?lienSuivi(d):location.origin);
 return `<div class="scrim" data-act="closePanel"></div><aside class="panel" role="dialog" aria-modal="true" aria-label="Mail">
 <div class="ph"><div class="grow"><h2>${esc(c.sujet)}</h2><span class="small muted">À ${esc(c.a)} · ${new Date(c.cree_le).toLocaleString("fr-FR",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})}</span></div><button class="btn ghost" data-act="closePanel" aria-label="Fermer">${I.x}</button></div>
 <div class="pb"><span class="chip ${st[1]}" style="align-self:flex-start">${st[0]}${c.envoye_le?" le "+new Date(c.envoye_le).toLocaleString("fr-FR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}):""}</span>
  ${c.erreur?`<p class="note">${esc(c.erreur)}</p>`:""}
  <div class="card" style="white-space:pre-wrap;font-size:.95rem">${esc(texte)}</div></div>
 <div class="pf"><span class="sp"></span>${d?`<button class="btn" data-dem="${d.id}">Voir la demande</button>`:""}<button class="btn" data-act="closePanel">Fermer</button></div></aside>`}

/* ---------- actions ---------- */
async function majDemande(d,ch){const {error}=await sb.from("demandes").update(ch).eq("id",d.id);if(error)throw error;Object.assign(d,ch);const x=DM(d.id);if(x&&x!==d)Object.assign(x,ch)}
/** Crée (ou retrouve, même téléphone) la fiche du client d'une demande. */
async function ficheDepuisDemande(d){
 const k=cleTel(d.tel),ex=k&&F.find(f=>cleTel(f.tel)===k);
 if(ex){if(!ex.type_id&&d.type_id){ex.type_id=d.type_id;await sauver("fiches",ex)}return ex}
 const f={...blank(),nom:d.nom,prenom:d.prenom,tel:d.tel,email:d.email,adr:d.adr,cp:d.cp,ville:d.ville,lat:d.lat,lon:d.lon,
  infos:d.details||"",notes:d.souhait?"Disponibilités : "+d.souhait:"",type_id:d.type_id||"",donnees:{...(d.donnees||{})}};
 if(!aPos(f))await placerFiche(f,true);if(aPos(f))f.dech=nearestDech(f);
 await sauver("fiches",f);F.unshift(f);return f}

document.addEventListener("click",async e=>{if(!COMPTE)return;
 const r=e.target.closest("[data-dem]");if(r&&!e.target.closest("a")){const d=DM(r.dataset.dem);if(d){S.form={...d,donnees:{...(d.donnees||{})}};S.panel="demande";render()}return}
 const m=e.target.closest("[data-mail]");if(m){const c=COURRIELS.find(x=>x.id===m.dataset.mail);if(c){S.form={...c};S.panel="mail";render()}return}
 const b=e.target.closest("[data-act]");if(!b)return;const a=b.dataset.act,d=S.panel==="demande"&&S.form&&DM(S.form.id);
 switch(a){
  case "demFiltre":S.dst=b.dataset.k;render();break;
  case "demCopier":try{await navigator.clipboard.writeText(lienFormulaire());toast("Lien copié")}catch(_){$("#dem-lien")?.select()}break;
  case "demOuvrir":{if(lectureSeule())return;const o=b.dataset.o==="1";if(!o&&!deuxFois("demFermer","Touchez encore pour fermer le formulaire : le lien actuel ne marchera plus."))return;
   await enr(async()=>{const {data,error}=await sb.rpc("demandes_ouvrir",{p_entreprise:EID(),p_ouvrir:o});if(error)throw error;COMPTE.entreprise.demandes_lien=data||null},o?"Formulaire ouvert":"Formulaire fermé");break}
  case "demReglages":{if(lectureSeule())return;const n=id=>Math.max(0,Math.min(480,Math.round(+$(id).value||0)));
   const ch={demandes_texte:$("#dem-texte").value.trim(),contact_tel:$("#dem-tel").value.trim(),contact_email:$("#dem-email").value.trim(),creneau_avant:n("#dem-av"),creneau_apres:n("#dem-ap")};
   if(ch.contact_email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ch.contact_email)){toast("E-mail de réponse invalide.");return}
   await enr(()=>sauverEntreprise(ch),"Enregistré");break}
  case "demAccepter":{if(!d||lectureSeule())return;await enr(async()=>{const f=await ficheDepuisDemande(d);await majDemande(d,{statut:"acceptee",fiche_id:f.id});S.form={...d}},"Demande acceptée : client ajouté à vos fiches");break}
  case "demRefus":S.form._refus=true;render();$("#dem-motif")?.focus();break;
  case "demRefusAnnule":S.form._refus=false;render();break;
  case "demRefuser":{if(!d||lectureSeule())return;const motif=$("#dem-motif").value.trim();
   await enr(async()=>{await majDemande(d,{statut:"refusee",motif});await rechargerDemandes();relancerMails();S.panel=null},d.email?"Demande refusée, le client est prévenu par mail":"Demande refusée (pas d'e-mail : prévenez le client)");break}
  case "demRemettre":if(!d)return;await enr(async()=>{await majDemande(d,{statut:"nouvelle"});S.form={...d}},"Demande remise à traiter");break;
  case "demSuppr":{if(!d)return;if(!deuxFois("demSuppr","Touchez encore « Supprimer » pour effacer la demande (le client, s'il a été créé, reste dans vos fiches)."))return;
   await enr(async()=>{const {error}=await sb.from("demandes").delete().eq("id",d.id);if(error)throw error;DEMANDES=DEMANDES.filter(x=>x.id!==d.id);COURRIELS=COURRIELS.filter(c=>c.demande_id!==d.id);S.panel=null},"Demande supprimée");break}
  case "demVoirFiche":{const f=d&&G(d.fiche_id);if(f){S.form={...f,donnees:{...(f.donnees||{})}};S.panel="fiche";S.confirm=false;render()}break}
  case "demVersTournee":{const f=d&&G(d.fiche_id);if(!f)return;const tid=$("#dem-tour").value,t=tid&&T(tid);S.panel=null;
   go(()=>{openTourEditor(t||null);if(!t&&d.type_id)S.td.type=d.type_id;S.td.sel.add(f.id);if(S.td.dechAuto)S.td.dech=proposeDech([...S.td.sel],S.td.date);recalculer()});
   toast("Client ajouté à la tournée : enregistrez-la pour garder le changement",3500);break}
 }});
