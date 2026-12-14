/* Bouton « Signaler un problème », seulement sur les versions de test (dev, recette, aperçus).
   Joint au texte : capture d'écran, page, version exacte (version.json écrit par Vercel),
   appareil, dernières erreurs. La fonction « signalement » l'enregistre et ouvre une issue GitHub. */
(()=>{
 const C=typeof CONFIG!=="undefined"?CONFIG:null,ici=location.origin,A=(C&&C.adresses)||{};
 if(!C||ici===A.prod||!CONFIG.relaisOrigines||!new RegExp(CONFIG.relaisOrigines).test(ici))return;
 // Dernières erreurs de la page, pour aider à comprendre le bug.
 const erreurs=[];const noter=m=>{erreurs.push({le:new Date().toISOString(),m:String(m).slice(0,400)});if(erreurs.length>10)erreurs.shift()};
 addEventListener("error",e=>noter(`${e.message} @ ${e.filename||""}:${e.lineno||""}`));
 addEventListener("unhandledrejection",e=>noter("Promesse : "+(e.reason&&(e.reason.message||e.reason))));
 let version=null;const lireVersion=()=>version?Promise.resolve(version):fetch("/version.json",{cache:"no-store"}).then(r=>r.ok?r.json():{}).catch(()=>({})).then(v=>version=v);
 const esc=t=>String(t).replace(/[<>&"]/g,c=>({"<":"&lt;",">":"&gt;","&":"&amp;",'"':"&quot;"}[c]));
 const css=document.createElement("style");css.textContent=`
#sig-btn{position:fixed;left:10px;bottom:calc(env(safe-area-inset-bottom) + 96px);z-index:9998;border:1px solid var(--line,#ccc);background:var(--surface,#fff);color:var(--ink,#222);border-radius:999px;padding:7px 11px;font:600 .8rem var(--f-body,system-ui);box-shadow:0 2px 8px #0003;cursor:pointer;opacity:.85}
#sig-btn:hover{opacity:1}
#sig-fond{position:fixed;inset:0;background:#0008;z-index:9999;display:grid;place-items:center;padding:12px}
#sig-boite{background:var(--surface,#fff);color:var(--ink,#222);border-radius:12px;max-width:460px;width:100%;max-height:92vh;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px;font-family:var(--f-body,system-ui)}
#sig-boite textarea{width:100%;min-height:110px;font:inherit;padding:8px;border-radius:8px;border:1px solid var(--line,#ccc);background:var(--bg,#fff);color:inherit;box-sizing:border-box}
#sig-boite img{max-width:100%;max-height:38vh;object-fit:contain;border:1px solid var(--line,#ccc);border-radius:6px}
#sig-boite .sig-v{font:500 .75rem var(--f-mono,monospace);color:var(--muted,#666);word-break:break-all}
#sig-boite .sig-act{display:flex;gap:8px;justify-content:flex-end}`;
 document.head.appendChild(css);
 const btn=document.createElement("button");btn.id="sig-btn";btn.type="button";btn.textContent="🐞 Signaler";btn.title="Signaler un problème sur cette version de test";
 const monter=()=>document.body.appendChild(btn);document.body?monter():addEventListener("DOMContentLoaded",monter);
 function charger(src){return new Promise((ok,ko)=>{if(window.html2canvas)return ok();const s=document.createElement("script");s.src=src;s.onload=ok;s.onerror=ko;document.head.appendChild(s)})}
 async function capturer(){
  try{await charger("/vendor/html2canvas/html2canvas.min.js");
   const c=await html2canvas(document.body,{useCORS:true,logging:false,scale:Math.min(1,900/innerWidth)*(devicePixelRatio>1?1.5:1),
    x:scrollX,y:scrollY,width:innerWidth,height:innerHeight,ignoreElements:e=>e.id==="sig-btn"});
   return c.toDataURL("image/jpeg",0.7)}catch(e){return ""}}
 function jetonBureau(){try{for(const k of Object.keys(localStorage))if(/^sb-.*-auth-token$/.test(k)){const v=JSON.parse(localStorage.getItem(k));return v&&(v.access_token||(v.currentSession&&v.currentSession.access_token))||""}}catch(e){}return""}
 function auteurChauffeur(){try{return (typeof S!=="undefined"&&S.me&&typeof CHn==="function")?CHn(S.me):""}catch(e){return""}}
 btn.onclick=async()=>{
  btn.disabled=true;btn.textContent="Capture…";const [cap,v]=await Promise.all([capturer(),lireVersion()]);btn.disabled=false;btn.textContent="🐞 Signaler";
  const fond=document.createElement("div");fond.id="sig-fond";
  fond.innerHTML=`<div id="sig-boite" role="dialog" aria-label="Signaler un problème"><h3 style="margin:0">Signaler un problème</h3>
   <label>Qu'est-ce qui ne va pas ? Qu'attendiez-vous ?<textarea id="sig-txt" placeholder="Ex. : en appuyant sur « Je pars », rien ne se passe."></textarea></label>
   ${cap?`<label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="sig-cap" checked> Joindre la capture de l'écran</label><img src="${cap}" alt="Capture de l'écran">`:`<p class="small">Capture d'écran impossible sur cet appareil.</p>`}
   <p class="sig-v">Version : ${esc(v.branche||"?")} @ ${esc((v.commit||"?").slice(0,7))} · ${esc(location.pathname+location.hash)}</p>
   <p id="sig-msg" class="small"></p>
   <div class="sig-act"><button class="btn" type="button" id="sig-annuler">Annuler</button><button class="btn pri" type="button" id="sig-envoyer">Envoyer</button></div></div>`;
  document.body.appendChild(fond);const $s=s=>fond.querySelector(s);$s("#sig-txt").focus();
  const fermer=()=>fond.remove();$s("#sig-annuler").onclick=fermer;fond.onclick=e=>{if(e.target===fond)fermer()};
  $s("#sig-envoyer").onclick=async()=>{const d=$s("#sig-txt").value.trim();if(d.length<3){$s("#sig-msg").textContent="Décrivez le problème en quelques mots.";return}
   $s("#sig-envoyer").disabled=true;$s("#sig-msg").textContent="Envoi…";
   const corps={description:d,page:location.pathname+location.search+location.hash,version:v,auteur:auteurChauffeur(),capture:cap&&$s("#sig-cap")&&$s("#sig-cap").checked?cap:"",
    contexte:{appli:location.pathname.split("/")[1]||"site",navigateur:navigator.userAgent,langue:navigator.language,ecran:`${screen.width}x${screen.height}`,fenetre:`${innerWidth}x${innerHeight}`,ratio:devicePixelRatio,enLigne:navigator.onLine,installee:matchMedia("(display-mode: standalone)").matches,erreurs}};
   const h={"Content-Type":"application/json",apikey:CONFIG.supabaseCle};const j=jetonBureau();if(j)h.Authorization="Bearer "+j;
   try{const r=await fetch(CONFIG.supabaseUrl+"/functions/v1/signalement",{method:"POST",headers:h,body:JSON.stringify(corps)});const x=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(x.erreur||("Erreur "+r.status));
    fond.querySelector("#sig-boite").innerHTML=`<h3 style="margin:0">Merci !</h3><p>Le signalement est envoyé${x.issue?` : <a href="${esc(x.issue)}" target="_blank" rel="noopener">voir le ticket</a>`:""}.</p><div class="sig-act"><button class="btn pri" type="button" id="sig-ok">Fermer</button></div>`;
    fond.querySelector("#sig-ok").onclick=fermer}
   catch(e){$s("#sig-msg").textContent="Envoi impossible : "+(e.message||e);$s("#sig-envoyer").disabled=false}}};
})();
