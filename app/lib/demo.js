/* Mode démo, pour les aperçus de branche : on entre sans compte, avec des données fictives
   gardées sur cet appareil (localStorage). Rien n'est lu ni écrit dans la vraie base.
   Jamais actif sur le site de production. Entrée : /admin/?demo=1 ; sortie : /admin/?demo=0 ou « Quitter la démo ». */
const HOTES_PROD=["itinerez.vercel.app"];
const DEMO=(()=>{try{if(HOTES_PROD.includes(location.hostname))return false;
 const q=new URLSearchParams(location.search);
 if(q.get("demo")==="0"){localStorage.removeItem("itz-demo");localStorage.removeItem("itz-cache");return false}
 if(q.has("demo")){localStorage.setItem("itz-demo","1");localStorage.removeItem("itz-cache")}
 return localStorage.getItem("itz-demo")==="1"}catch(e){return false}})();

const DEMO_SB=DEMO?(()=>{
 const CLE="itz-demo-db",E="demo-ent",id=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
 const jour=n=>{const d=new Date();d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)};
 function graine(){
  const ty=[{id:"ty1",nom:"Collecte",descr:"Enlèvement chez le client",couleur:"#2f6fdf",duree:15,archive:false,ordre:0,champs:[{libelle:"Volume",type:"nombre",unite:"m³",qui:"remplit",categorie:"Tout-venant"}]},
   {id:"ty2",nom:"Livraison",descr:"Dépôt de matériel",couleur:"#1f9d6b",duree:10,archive:false,ordre:1,champs:[{libelle:"Nombre de colis",type:"nombre",qui:"bureau"}]}];
  const lieux=[{id:"l1",nom:"Déchetterie de Vaux-le-Pénil",adr:"Rue des Carouges",cp:"77000",ville:"Vaux-le-Pénil",tel:"",horaires:"",infos:"Présenter le badge à l'entrée.",lat:48.5236,lon:2.6905,tags:["Déchetterie"]},
   {id:"l2",nom:"Déchetterie du Mée-sur-Seine",adr:"Rue de la Lyve",cp:"77350",ville:"Le Mée-sur-Seine",tel:"",horaires:"",infos:"",lat:48.5418,lon:2.6264,tags:["Déchetterie"]},
   {id:"l3",nom:"Entrepôt Nord",adr:"Avenue de l'Europe",cp:"77240",ville:"Vert-Saint-Denis",tel:"",horaires:"",infos:"Quai 2.",lat:48.5662,lon:2.6265,tags:["Point de livraison","Fournisseur"]}];
  const fi=[["Martin","Paul","Rue Saint-Barthélemy","77000","Melun",48.5420,2.6590],["Bernard","Lucie","Avenue Thiers","77000","Melun",48.5376,2.6631],
   ["Petit","Karim","Rue du Général de Gaulle","77350","Le Mée-sur-Seine",48.5330,2.6290],["Robert","Anne","Rue de la Mairie","77310","Saint-Fargeau-Ponthierry",48.5370,2.5480],
   ["Richard","Hugo","Grande Rue","77920","Samois-sur-Seine",48.4520,2.7540],["Durand","Sophie","Rue de Melun","77176","Savigny-le-Temple",48.5740,2.5830],
   ["Moreau","Léa","Rue de la Gare","77240","Cesson",48.5630,2.6020],["Simon","Marc","Place de l'Église","77190","Dammarie-lès-Lys",48.5160,2.6390]]
   .map(([nom,prenom,adr,cp,ville,lat,lon],i)=>({id:"f"+(i+1),entreprise_id:E,nom,prenom,tel:"06 00 00 00 0"+i,email:"",adr:(i*7+3)+" "+adr,cp,ville,infos:"",notes:"",dech:"l1",lat,lon,cree:new Date(Date.now()-i*864e5).toISOString(),type_id:i%3?"ty1":"ty2",donnees:{}}));
  const tour=(o)=>({id:id(),entreprise_id:E,date:null,chauffeur_id:"c1",camion_id:"k1",equipiers:["q1"],dechetterie_id:"l1",arrets:[],envoyee:false,prog:"",statuts:{},etape:0,trace:[],type_id:"ty1",depart:"08:00",modele:"",motifs:{},remarque:"",saisies:{},...o});
  return{entreprise:{id:E,nom:"Démo Transports",code:"DEMO",depot_adresse:"Zone d'activités, 77000 Melun",depot_lat:48.5466,depot_lon:2.6763,vehicule:null,cree_le:new Date().toISOString()},
   abonnement:{offre:"essai",statut:"essai",fin_essai:new Date(Date.now()+14*864e5).toISOString()},
   t:{fiches:fi,types_intervention:ty.map(x=>({...x,entreprise_id:E})),dechetteries:lieux.map(x=>({...x,entreprise_id:E})),
    chauffeurs:[{id:"c1",entreprise_id:E,nom:"Julien",tel:"",code:"1234"},{id:"c2",entreprise_id:E,nom:"Nadia",tel:"",code:"5678"}],
    equipiers:[{id:"q1",entreprise_id:E,nom:"Samir",tel:""},{id:"q2",entreprise_id:E,nom:"Claire",tel:""}],
    camions:[{id:"k1",entreprise_id:E,nom:"Camion 1",descr:"Benne 20 m³",immat:"",vehicule:null},{id:"k2",entreprise_id:E,nom:"Fourgon",descr:"12 m³",immat:"",vehicule:null}],
    tournees:[tour({date:jour(1),arrets:["f1","f2","f3","f8"]}),tour({arrets:["f4","f5"],chauffeur_id:"c2",camion_id:"k2",equipiers:["q2"],type_id:"ty2",dechetterie_id:"l3"}),
     tour({arrets:["f6","f7"],modele:"Collecte du lundi"})],
    preuves:[]}}}
 let db;try{db=JSON.parse(localStorage.getItem(CLE)||"null")}catch(e){}
 if(!db||!db.t)db=graine();
 const garder=()=>{try{localStorage.setItem(CLE,JSON.stringify(db))}catch(e){}};garder();
 const ok=data=>({data,error:null}),ko=m=>({data:null,error:{message:m}});
 const indispo="Indisponible en mode démo.";
 class Q{constructor(t){this.t=t;this.f=[];this.op="select";this.o=null;this.n=null;this.ret=false}
  select(){if(this.op!=="select")this.ret=true;return this}
  eq(k,v){this.f.push(r=>r[k]===v);return this}
  in(k,l){this.f.push(r=>l.includes(r[k]));return this}
  order(k,o){this.o=this.o||[];this.o.push([k,o&&o.ascending===false?-1:1]);return this}
  limit(n){this.n=n;return this}
  upsert(rows){this.op="upsert";this.rows=[].concat(rows);return this}
  insert(rows){this.op="insert";this.rows=[].concat(rows);return this}
  update(ch){this.op="update";this.ch=ch;return this}
  delete(){this.op="delete";return this}
  run(){
   if(this.t==="entreprises"){if(this.op==="update"){Object.assign(db.entreprise,this.ch);garder();return ok(null)}return ok([db.entreprise])}
   const L=db.t[this.t];if(!L)return ko(`relation "${this.t}" does not exist`);
   const m=r=>this.f.every(f=>f(r));
   if(this.op==="upsert"||this.op==="insert"){this.rows.forEach(r=>{const i=L.findIndex(x=>x.id===r.id);if(i>=0)L[i]={...L[i],...r};else L.push({id:id(),...r})});garder();return ok(null)}
   if(this.op==="update"){const l=L.filter(m);l.forEach(r=>Object.assign(r,this.ch));garder();return ok(this.ret?l.map(r=>({id:r.id})):null)}
   if(this.op==="delete"){db.t[this.t]=L.filter(r=>!m(r));garder();return ok(null)}
   let l=L.filter(m).map(r=>JSON.parse(JSON.stringify(r)));
   if(this.o)l.sort((a,b)=>{for(const [k,s] of this.o){const c=String(a[k]??"").localeCompare(String(b[k]??""),"fr");if(c)return c*s}return 0});
   return ok(this.n?l.slice(0,this.n):l)}
  then(a,b){return Promise.resolve().then(()=>this.run()).then(a,b)}}
 const rpc={
  mon_compte:()=>ok({entreprise:db.entreprise,role:"proprietaire",abonnement:db.abonnement,acces:true,limite_chauffeurs:5,limite_camions:5,membres:1}),
  creer_entreprise:a=>{Object.assign(db.entreprise,{nom:a.p_nom,depot_adresse:a.p_depot_adresse,depot_lat:a.p_lat,depot_lon:a.p_lon});garder();return ok(null)},
  inviter_admin:()=>ok("INV-DEMO0000"),
  prendre_fichier:()=>ok(null),fichier_lu:()=>ok(null)};
 const session={user:{id:"demo",email:"demo@exemple.fr"}};
 return{
  demo:true,
  rpc:async(n,a)=>rpc[n]?rpc[n](a||{}):ko(indispo),
  from:t=>new Q(t),
  auth:{getSession:async()=>({data:{session}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),
   signOut:async()=>{localStorage.removeItem("itz-demo");localStorage.removeItem("itz-cache");return{error:null}}},
  storage:{from:()=>({upload:async()=>ko(indispo),download:async()=>ko(indispo),remove:async()=>ok(null)})},
  functions:{invoke:async()=>ko(indispo)},
  /** Remet les données fictives de départ. */
  reinitialiser(){localStorage.removeItem(CLE);localStorage.removeItem("itz-cache")}}
})():null;
