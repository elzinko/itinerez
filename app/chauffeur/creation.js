/* Phase de test : le chauffeur crée lui-même sa tournée du jour à partir de ses fiches papier (photos ou PDF).
   Lecture sur le téléphone (Tesseract, pdf.js), adresses placées par la Base Adresse Nationale, ordre de passage
   calculé par le même moteur que le bureau, puis la tournée est enregistrée et ouverte : « Je pars » la démarre.
   Le bureau ouvre ou coupe cette possibilité (Compte > Phase de test). */
S.importOuvert=LS.get("ch-import")==="1";try{S.motifPhoto=JSON.parse(LS.get("ch-motif-photo")||"[]")}catch(_){S.motifPhoto=[]}S.creation=null;
async function chargerReglages(){if(!S.jeton||!sb)return;
 const {data,error}=await sb.rpc("chauffeur_reglages",{p_jeton:S.jeton});if(error||!data)return;
 S.motifPhoto=data.motif_photo||[];LS.set("ch-motif-photo",JSON.stringify(S.motifPhoto));const v=!!data.import;LS.set("ch-import",v?"1":null);if(v!==S.importOuvert){S.importOuvert=v;render()}}
function blocCreation(){if(!S.importOuvert)return"";const c=S.creation;
 /* Pendant la création : un bloc comme une carte de tournée, avec une case par page lue. */
 if(c){const tot=c.pages||c.docs||1,fait=Math.min(c.page||0,tot),seg=Array.from({length:tot},(_,k)=>`<i class="${k<fait?"ok":k===fait&&c.lecture?"cur":""}"></i>`).join("");
  return `<div class="tc import" aria-live="polite">
  <span class="between"><span class="tdate">${longDate(TODAY)}</span><span class="chip info">Création en cours</span></span>
  <span class="tname">Nouvelle tournée</span>
  <span class="kv"><span><b>${fait}/${c.pages||"?"}</b>page${tot>1?"s":""} lue${fait>1?"s":""}</span><span><b>${c.fiches||0}</b>fiche${(c.fiches||0)>1?"s":""}</span><span><b>${Math.round(100*(c.av||0))} %</b>fait</span></span>
  <span class="tl une-ligne">${I.clock}<span>${esc(c.lecture&&c.pages&&/page/i.test(c.etape||"")?`Lecture de la page ${Math.min(fait+1,c.pages)} sur ${c.pages}`:(c.etape||"").replace(/^Document \d+ sur \d+ : /,""))}</span></span>
  <div class="prog">${seg}</div>
  <span class="small muted">Gardez l'appli ouverte pendant la lecture.</span></div>`}
 /* Hors création : une carte au format des tournées, avec un grand +, qui ouvre la page de création. */
 return `<button class="tc ajout" data-act="creer"><span class="plus">${I.plus}</span><span class="tname">Créer ma tournée du jour</span><span class="small muted">À partir de vos fiches papier, en photo ou en PDF</span></button>`}
function pageCreation(){const tys=(TYPES||[]).filter(y=>!y.archive),cur=typeImport();
 return `<button class="btn ghost sm" style="padding-left:2px;align-self:flex-start" data-act="home">← Mes tournées</button>
 <h2>Créer ma tournée du jour</h2>
 <ol class="etapes-creation">
  <li><b>Posez chaque fiche bien à plat</b>, dans un endroit éclairé, sans ombre ni reflet.</li>
  <li><b>Prenez une photo par fiche</b>, la fiche entière dans le cadre. Un PDF de plusieurs pages marche aussi.</li>
  <li><b>Choisissez toutes les photos ou le PDF</b> d'un coup avec le bouton ci-dessous.</li>
  <li><b>Gardez l'appli ouverte</b> pendant la lecture : elle se fait sur le téléphone, page par page, puis l'ordre de passage est calculé pour éviter les allers-retours.</li>
  <li>La tournée apparaît dans <b>Mes tournées</b>. Vérifiez le chargement, puis touchez <b>Je pars</b>.</li>
 </ol>
 ${tys.length>1?`<label class="f">Type d'intervention<select id="chImportType"><option value="">Deviné d'après les fiches</option>${tys.map(y=>`<option value="${esc(y.id)}"${y.id===cur?" selected":""}>${esc(y.nom)}</option>`).join("")}</select></label>`:""}
 <label class="btn pri full" for="chImport">${I.cam||""}Choisir les photos ou le PDF</label>
 ${S.erreurImport?`<p class="small" style="color:var(--danger,#e66)">Dernier essai : ${esc(S.erreurImport)}</p>`:""}`}
/* Champ de fichiers posé une fois pour toutes hors de l'écran redessiné : le choix survit à un rafraîchissement. */
if(!document.getElementById("chImport")){const i=document.createElement("input");Object.assign(i,{type:"file",id:"chImport",accept:"image/*,application/pdf",multiple:true,hidden:true});document.body.appendChild(i)}
/* Type des fiches importées : choisi dans la liste (gardé pour la fois suivante), ou le seul type actif. */
function typeImport(){const tys=(TYPES||[]).filter(y=>!y.archive),v=LS.get("ch-import-type");
 if(tys.length===1)return tys[0].id;return tys.some(y=>y.id===v)?v:""}
document.addEventListener("change",e=>{if(e.target.id==="chImportType")LS.set("ch-import-type",e.target.value||null)});
let verrouEcran=null;
document.addEventListener("change",async e=>{if(e.target.id!=="chImport"||!e.target.files.length||S.creation)return;
 const files=[...e.target.files];e.target.value="";
 const maj=(etape,av)=>{const c=S.creation;if(!c)return;if(etape){c.etape=etape;
   const m=/page (\d+)\/(\d+)/.exec(etape),o=/OCR page (\d+)/.exec(etape);
   if(m){c.pages=c.base+ +m[2];c.page=c.base+ +m[1]-1;c.lecture=true}else if(o){c.page=c.base+ +o[1]-1;c.lecture=true}}
  if(av!=null)c.av=av;render()};
 S.pageCreation=false;S.tour=null;S.creation={etape:"Préparation de la lecture",av:0,docs:files.length,pages:files.every(f=>/^image\//.test(f.type||""))?files.length:0,page:0,base:0,fiches:0,lecture:true};render();
 try{verrouEcran=await navigator.wakeLock?.request("screen")}catch(_){}
 try{const lus=[],bilan=[];let motif="";
  for(const [i,f] of files.entries()){
   try{const r=await lireDocument(f,f.name||"",(et,x)=>maj(et?`Document ${i+1} sur ${files.length} : ${et}`:null,x!=null?(i+x)/files.length*.7:null));lus.push(...r);
    {const c=S.creation;if(c){if(r.pages>1||!/^image\//.test(f.type||"")){c.base+=r.pages;c.pages=Math.max(c.pages,c.base);c.page=c.base}else{c.page=i+1;c.base=i+1}c.fiches=lus.length;render()}}
    bilan.push(`${f.name||"fichier"} (${f.type||"type inconnu"}, ${Math.round((f.size||0)/1024)} Ko) : ${r.pages} page(s), ${r.lisibles} lisible(s), ${r.car} caractères, ${r.length} fiche(s)`)}
   catch(x){motif=x.message||String(x);console.warn(x);bilan.push(`${f.name||"fichier"} (${f.type||"type inconnu"}) : ${motif}`);toast(`Document ${i+1} illisible : ${motif}`,4000)}}
  if(!lus.length){S.erreurImport=bilan.join(" · ");throw new Error("Aucune fiche lue. Reprenez les photos bien à plat, avec de la lumière."+(motif?` (${motif})`:""))}
  S.erreurImport=null;if(S.creation){S.creation.lecture=false;S.creation.page=S.creation.pages}
  /* Champs du type lus sur les fiches (matériel à livrer ou reprendre…), sauf ceux que l'équipe remplit sur place. */
  /* Type choisi, sinon deviné fiche par fiche d'après son texte. */
  const choisi=typeImport(),tys=(TYPES||[]).filter(y=>!y.archive);
  /* Une fiche mal lue prend le type le plus fréquent des autres fiches du même envoi. */
  const devines=lus.map(f=>choisi||(f._texte?typeDepuisTexte(f._texte,tys):"")),compte={};devines.filter(Boolean).forEach(y=>compte[y]=(compte[y]||0)+1);
  const courant=Object.keys(compte).sort((a,b)=>compte[b]-compte[a])[0]||"";
  lus.forEach((f,i)=>{const ty=devines[i]||courant||null,cs=ty?champsDe(ty).filter(c=>c.qui!=="remplit"):[];
   f.type_id=ty;f.donnees=cs.length&&f._texte?champsDepuisTexte(f._texte,cs):{}});
  let n=0;for(const f of lus){maj(`Adresses sur la carte : ${++n} sur ${lus.length}`,.7+.18*n/lus.length);
   if(!aPos(f)){const q=requeteAdresse(f);if(q.length>=4)try{const r=await geocoder(q,DEPOT);if(r){f.lat=r.lat;f.lon=r.lon;f.cp=f.cp||r.cp;f.ville=f.ville||r.ville}}catch(_){}}}
  maj("Calcul de l'ordre de passage",.9);
  lus.forEach((f,i)=>{f.id="x"+i});let ordre=lus,trace=[];
  if(aPos(DEPOT)&&lus.some(aPos)){const m=await import("/lib/optimise.js"),par=new Map(lus.map(f=>[f.id,f]));
   try{const r=await m.ordonner({depot:DEPOT,arrets:lus.filter(aPos).map(f=>({id:f.id,lat:f.lat,lon:f.lon})),serveur:CONFIG.routage});
    ordre=[...r.ordre.map(id=>par.get(id)).filter(Boolean),...lus.filter(f=>!aPos(f))];
    trace=await m.tracer({seq:[DEPOT,...ordre.filter(aPos),DEPOT],serveur:CONFIG.routage})}catch(x){console.warn(x)}}
  maj("Enregistrement de la tournée",.97);
  const d=new Date(),hh=String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
  const {data,error}=await sb.rpc("chauffeur_creer_tournee",{p_jeton:S.jeton,p_depart:hh,p_trace:trace||[],
   p_fiches:ordre.map(f=>({nom:f.nom,prenom:f.prenom,tel:f.tel,email:f.email,adr:f.adr,cp:f.cp,ville:f.ville,infos:f.infos,lat:aPos(f)?f.lat:null,lon:aPos(f)?f.lon:null,type_id:f.type_id,donnees:f.donnees}))});
  if(error)throw error;
  Suivi.evenement("tournee_creee_chauffeur",{arrets:ordre.length,sansAdresse:ordre.filter(f=>!aPos(f)).length});
  S.creation=null;await charger();S.tour=data;S.mode="un";S.synth=false;render();scrollTo({top:0});
  const ko=ordre.filter(f=>!aPos(f)).length;
  toast(`Tournée prête : ${ordre.length} client${ordre.length>1?"s":""}${ko?`, dont ${ko} sans adresse trouvée (en fin de liste)`:""}. Touchez « Je pars » pour démarrer.`,6000)}
 catch(x){S.creation=null;S.pageCreation=true;S.erreurImport=S.erreurImport||x.message||String(x);render();toast(/fetch|network/i.test(x.message||"")?"Pas de connexion Internet : la tournée n'a pas pu être enregistrée.":x.message||String(x),6000)}
 finally{try{verrouEcran&&verrouEcran.release()}catch(_){}verrouEcran=null}});
