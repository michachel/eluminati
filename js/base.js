/* Élu'minati · js/base.js : Données, configuration Supabase, connexion de l'appareil, appels au serveur.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
"use strict";
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const mk=(tag,props,parent)=>{const e=document.createElement(tag);if(props)for(const k in props){if(k==="text")e.textContent=props[k];else if(k==="html")e.innerHTML=props[k];else if(k==="class")e.className=props[k];else if(k.startsWith("on"))e[k]=props[k];else e.setAttribute(k,props[k])}if(parent)parent.appendChild(e);return e};
function toast(t){const d=mk("div",{class:"toast",text:t,role:"status"},document.body);setTimeout(()=>d.remove(),2400)}

/* ---------- Données (prototype : localStorage ; version finale : Supabase) ---------- */
const KEY="portail-elus.v1";
const DEFAULTS={
  profile:{name:"Prénom Nom",role:"Conseiller municipal",tel:"",mail:""},
  flyers:{url:"",name:"Marché de Noël, décembre 2026"},
  mail:{url:"https://www.ovhcloud.com/fr/mail/",server:""},
  cloud:{url:"https://espace-frontonnais.atd31.fr"},
  annuaire:{pdf:""},
  aides:{dossier:""},
  affichage:{fichier:"",annee:null,positions:{}},
  battues:{fichier:""},
  nc:{actif:false,reserve:true},
  cals:[{name:"Salle des fêtes",url:""}],
  faq:[
    {q:"Qui contacter pour une question urgente le week-end ?",a:"L'élu d'astreinte de la semaine. Le planning des astreintes est dans Nextcloud, dossier « 01 Élus ».",tag:"Mairie"},
    {q:"Comment réserver la salle des fêtes pour une association ?",a:"La demande se fait à l'accueil de la mairie ou par mail. L'agenda « Salle des fêtes » de ce portail montre les dates déjà prises.",tag:"Salles"},
    {q:"J'ai oublié le mot de passe de ma boîte mail",a:"Prévenez la mairie : le mot de passe est réinitialisé depuis l'espace OVH. Pensez ensuite à le changer sur votre téléphone.",tag:"Mails"},
    {q:"Le portail ne s'ouvre plus",a:"Votre lien personnel a peut-être été changé. Demandez-en un nouveau à la mairie.",tag:"Portail"}
  ],
  links:[],
  outils:{site:"https://www.cepet.fr",ametys:"",intramuros:"https://www.appli-intramuros.com/",lumiplan:"",admin:{ametys:false,intramuros:false,lumiplan:false}}
};
/* Outils web de la mairie : une tuile chacun, ouverte sur une page avec le(s) bouton(s) */
const OUTILS={
  site:{titre:"Site de la mairie",court:"Site",desc:"Voir et gérer le site",ic:"globe",c:"#0e69bd",
    texte:"Le site internet de la commune, et son espace d'administration (Ametys) pour publier des pages et des actualités.",
    btn:[{k:"site",t:"Voir le site",s:"cepet.fr, comme les habitants le voient",ic:"globe"},
         {k:"ametys",t:"Gérer le site",s:"Administration Ametys : il faut y avoir un compte",ic:"crayon"}]},
  intramuros:{titre:"IntraMuros",court:"IntraMuros",desc:"L'appli des habitants",ic:"appli",c:"#e8590c",
    texte:"IntraMuros est l'application des habitants : actualités, agenda, alertes de Cépet.",
    btn:[{k:"intramuros",t:"Gérer IntraMuros",s:"Espace d'administration : publier une actualité, un événement, une alerte",ic:"crayon"},
         {url:"https://apps.apple.com/fr/app/id1312850573",t:"Télécharger sur iPhone",s:"App Store, puis choisir Cépet",ic:"appli"},
         {url:"https://play.google.com/store/apps/details?id=com.intramuros.Intramuros.production",t:"Télécharger sur Android",s:"Google Play, puis choisir Cépet",ic:"appli"}]},
  lumiplan:{titre:"Panneau lumineux",court:"Panneau",desc:"Messages du panneau",ic:"ecran",c:"#7048e8",
    texte:"L'espace Lumiplan pour programmer les messages du panneau lumineux.",
    btn:[{k:"lumiplan",t:"Gérer le panneau",s:"Espace Lumiplan : il faut y avoir un compte",ic:"crayon"}]}
};
const outilUrl=k=>{const u=String((D.outils||{})[k]||"").trim();return /^https:\/\//i.test(u)?u:""};
/* boutons d'un outil : adresse fixe, ou adresse réglée (et pas réservée aux admins si on ne l'est pas) */
const outilBtns=id=>{const adm=((D.outils||{}).admin)||{};return OUTILS[id].btn.map(b=>Object.assign({},b,{href:b.url||outilUrl(b.k)})).filter(b=>b.url||(!adm[b.k]||isAdmin()))};
const outilVisible=id=>{const v=outilBtns(id).filter(b=>b.href);return v.length?v:(isAdmin()?[]:null)};
/* Mode en ligne (Supabase) si config.js est rempli, sinon mode démo (tout reste sur le téléphone) */
const CFG=window.PORTAIL_CONFIG||window.FLYERS_CONFIG||{};
CFG.supabaseUrl=String(CFG.supabaseUrl||"").trim().replace(/\/(rest\/v1)?\/*$/,"");CFG.supabaseAnonKey=String(CFG.supabaseAnonKey||"").trim();
const CFG_OK=/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(CFG.supabaseUrl)&&CFG.supabaseAnonKey.length>20&&!/COLLER/.test(CFG.supabaseAnonKey);
const LIVE=!!(window.supabase&&CFG_OK);
/* config.js présent mais mal rempli : on le dit au lieu de passer en démo sans prévenir */
const CFG_MSG=((window.FLYERS_CONFIG||/github\.io$/.test(location.hostname))&&!LIVE)?(!window.supabase?"Le fichier supabase.js est introuvable : vérifiez qu'il est bien sur GitHub, à côté d'index.html.":!window.FLYERS_CONFIG?"Le fichier config.js est absent : créez-le sur GitHub à partir de config.exemple.js (voir LISEZ-MOI).":"config.js n'est pas reconnu. L'adresse doit ressembler à https://abcdefgh.supabase.co et la clé être la clé « anon public » (ou « publishable ») du projet."):"";
const sb=LIVE?window.supabase.createClient(CFG.supabaseUrl,CFG.supabaseAnonKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}}):null;
if(LIVE){document.body.classList.add("live");Object.assign(DEFAULTS,{faq:[],links:[]});DEFAULTS.profile={name:"",role:"",tel:"",mail:""}}
const LS={get:k=>{try{return JSON.parse(localStorage.getItem(KEY+k)||"null")}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(KEY+k):localStorage.setItem(KEY+k,JSON.stringify(v))}catch(e){}}};
let D,ME=null;
const SHARED=["flyers","mail","cloud","annuaire","nc","aides","affichage","battues","cals","faq","links","outils"];
function load(){try{D=Object.assign(structuredClone(DEFAULTS),JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){D=structuredClone(DEFAULTS)}}
function save(){
  if(!LIVE){try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){}return}
  LS.set(".sig",{tel:D.profile.tel||"",mail:D.profile.mail||""});
}
let FLY=null,FLYN=0,NC={lie:false,login:null}; // campagne flyers en cours, nombre de campagnes (en ligne)
function applyLive(me,conf,fly,nb,nc){
  ME=me;NC=nc||{lie:false,login:null};FLY=fly||null;FLYN=+nb||0;const sig=LS.get(".sig")||{};
  D=Object.assign(structuredClone(DEFAULTS),conf||{});
  D.profile={name:me.nom||me.email,role:me.fonction||"",tel:sig.tel||"",mail:sig.mail||me.email};
}
const CODE=()=>LS.get(".code");
let ACCES=null,CODE_EXP=null; // « appareil » (téléphone reconnu) ou « code » (première connexion, à finir)
const ERR_CODES=["CODE_INCONNU","SESSION_EXPIREE","CODE_EXPIRE","PREMIERE_CONNEXION","APPAREIL_RETIRE","NC_INCONNU"];
const errCode=(m,extra)=>{const e=new Error(m);e.code=m;return Object.assign(e,extra||{})};
async function rpc(fn,args,re){
  if(!re)try{await ouvrir()}catch(e){if(e.code==="APPAREIL_RETIRE")throw e}
  const r=await sb.rpc(fn,Object.assign({p_code:CODE()},args||{}));
  let c=r.error?ERR_CODES.find(k=>(r.error.message||"").includes(k)):(r.data==="CODE_INCONNU"||(r.data&&r.data.erreur==="CODE_INCONNU"))?"CODE_INCONNU":null;
  if(c&&!re&&(c==="SESSION_EXPIREE"||c==="CODE_INCONNU")&&String(CODE()||"").startsWith("S-")&&await ouvrir(true).catch(()=>false))return rpc(fn,args,true);
  if(c)throw errCode(c);if(r.error)throw r.error;return r.data}
const errTxt=e=>(e&&e.message||"").replace(/^.*?:\s*/,"")||"erreur";
function oublierLocal(){[".code",".exp",".cache",".annu",".annl",".photos",".deck",".aides",".affichage",".battues",".perm",".session",".lien"].forEach(k=>LS.set(k,null));try{Object.keys(localStorage).filter(k=>k.startsWith(KEY+".cal")).forEach(k=>localStorage.removeItem(k))}catch(e){}ME=null;ACCES=null;AP=undefined;cleOublier()}
async function loadLive(fromLogin){
  try{await ouvrir()}catch(e){if(e.code==="APPAREIL_RETIRE"){oublierLocal();toast("Cet appareil n'a plus accès : reconnectez-vous");return}}
  if(!CODE()){ME=null;return}
  try{
    let r=await rpc("portail_etat");ACCES=r.acces||"code";CODE_EXP=r.code_expire_le||null;
    if(ACCES==="code"&&r.nc&&r.nc.lie&&await migrer())r=await rpc("portail_etat"),ACCES=r.acces||"code",CODE_EXP=r.code_expire_le||null;
    applyLive(r.moi,r.config,r.flyers,r.flyers_nb,r.nc);LS.set(".cache",{me:r.moi,conf:r.config,fly:r.flyers,nb:r.flyers_nb,nc:r.nc,acces:ACCES});
  }catch(e){
    if(e.code==="CODE_INCONNU"||e.code==="CODE_EXPIRE"||e.code==="APPAREIL_RETIRE"){const ap=String(CODE()||"").startsWith("S-");oublierLocal();
      toast(e.code==="CODE_EXPIRE"?"Ce code a expiré (3 jours) : demandez-en un nouveau":ap||e.code==="APPAREIL_RETIRE"?"Cet appareil n'a plus accès : reconnectez-vous":fromLogin?"Code inconnu : vérifiez-le ou demandez-le à un administrateur":"Ce code ne marche plus : demandez-en un nouveau");return}
    if(/Trop d/.test(e.message||"")){ME=null;toast("Trop d'essais : réessayez dans 10 minutes");return}
    const k=LS.get(".cache");if(k&&k.me){ACCES=k.acces||"appareil";applyLive(k.me,k.conf,k.fly,k.nb,k.nc);toast("Hors connexion : dernières infos connues")}else{ME=null;toast("Serveur injoignable, réessayez")}
  }
}

/* ---------- Appareil reconnu : clé propre à ce téléphone (non copiable), défi signé à chaque ouverture ---------- */
function idb(mode,fn){return new Promise((ok,ko)=>{const o=indexedDB.open("eluminati",1);o.onupgradeneeded=()=>o.result.createObjectStore("cles");
  o.onerror=()=>ko(o.error);o.onsuccess=()=>{const t=o.result.transaction("cles",mode),r=fn(t.objectStore("cles"));t.oncomplete=()=>{o.result.close();ok(r&&r.result)};t.onerror=()=>ko(t.error)}})}
const cleLire=k=>idb("readonly",s=>s.get(k));
const cleEcrire=(k,v)=>idb("readwrite",s=>s.put(v,k));
const cleOublier=()=>idb("readwrite",s=>s.clear()).catch(()=>{});
async function cleNouvelle(){const k=await crypto.subtle.generateKey({name:"ECDSA",namedCurve:"P-256"},false,["sign","verify"]);
  const j=await crypto.subtle.exportKey("jwk",k.publicKey);return {priv:k.privateKey,pub:{kty:j.kty,crv:j.crv,x:j.x,y:j.y}}}
const nomApp=()=>{const u=navigator.userAgent;return (/iphone/i.test(u)?"iPhone":/ipad/i.test(u)?"iPad":/android/i.test(u)?"Android":/mac/i.test(u)?"Mac":/windows/i.test(u)?"PC Windows":"Appareil")+" · "+new Date().toLocaleDateString("fr-FR")};
const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function relaisBrut(body){
  const r=await fetch(CFG.supabaseUrl+"/functions/v1/nextcloud",{method:"POST",headers:{"Content-Type":"application/json",apikey:CFG.supabaseAnonKey,Authorization:"Bearer "+CFG.supabaseAnonKey},body:JSON.stringify(body)});
  let d={};try{d=await r.json()}catch(e){}
  if(r.status===404&&!d.erreur)throw new Error("Le relais « nextcloud » n'est pas encore installé dans Supabase");
  return {r,d};
}
let AP,ouvrant=null;
/* Accès de 12 h : renouvelé quand il reste moins de 2 h (ou s'il est refusé) */
async function ouvrir(force){
  if(!LIVE)return false;
  const exp=LS.get(".exp"),c=String(CODE()||"");
  if(!force&&c.startsWith("S-")&&exp&&Date.parse(exp)-Date.now()>2*3600e3)return true;
  if(ouvrant)return ouvrant;
  ouvrant=(async()=>{
    if(AP===undefined)AP=await cleLire("appareil").catch(()=>null)||null;
    if(!AP||!AP.id||!AP.priv)return false;
    const a=await relaisBrut({action:"defi",appareil:AP.id});if(!a.d.defi)throw new Error(a.d.erreur||"Serveur injoignable");
    const sig=await crypto.subtle.sign({name:"ECDSA",hash:"SHA-256"},AP.priv,new TextEncoder().encode(a.d.defi));
    const o=await relaisBrut({action:"ouvrir",appareil:AP.id,defi:a.d.defi,signature:b64u(sig)});
    if(o.d.jeton){LS.set(".code",o.d.jeton);LS.set(".exp",o.d.expire);return true}
    if(o.d.erreur==="APPAREIL_RETIRE"||o.d.erreur==="SIGNATURE_INVALIDE")throw errCode("APPAREIL_RETIRE");
    throw new Error(o.d.erreur||"Serveur injoignable");
  })().finally(()=>{ouvrant=null});
  return ouvrant;
}
/* Reprise discrète : élu déjà relié avant la 3.0 → ce téléphone est enregistré sans rien demander */
async function migrer(){
  try{const k=await cleNouvelle();const d=await ncCall("migrer",{cle:k.pub,nom:nomApp()});if(!d.appareil)return false;
    await cleEcrire("appareil",{id:d.appareil,priv:k.priv});AP=undefined;LS.set(".exp",null);return await ouvrir(true)}
  catch(e){return false}
}
/* Appel du relais Nextcloud avec l'accès en cours (renouvelé si besoin) */
async function relais(body,re){
  if(!re)try{await ouvrir()}catch(e){}
  const r=await fetch(CFG.supabaseUrl+"/functions/v1/nextcloud",{method:"POST",headers:{"Content-Type":"application/json",apikey:CFG.supabaseAnonKey,Authorization:"Bearer "+CFG.supabaseAnonKey},body:JSON.stringify(Object.assign({code:CODE()},body))});
  if(r.status===401&&!re&&String(CODE()||"").startsWith("S-")){let d={};try{d=await r.clone().json()}catch(e){}
    if((d.erreur==="SESSION_EXPIREE"||d.erreur==="CODE_INCONNU")&&await ouvrir(true).catch(()=>false))return relais(body,true)}
  return r;
}

/* Liaison d'un nouvel appareil : avec le code (première fois) ou directement avec Nextcloud (compte noté par un admin) */
let lienT=null;
function lienAff(){const on=!!LS.get(".lien");document.querySelectorAll(".lienWait").forEach(e=>e.hidden=!on);$("lgNc").hidden=on;$("frLier").hidden=on}
function lienStop(msg){clearInterval(lienT);lienT=null;LS.set(".lien",null);lienAff();if(msg)toast(msg)}
async function lienDemarrer(mode){
  const w=window.open("about:blank","_blank"); // ouvert tout de suite, sinon le téléphone bloque la fenêtre
  try{
    const k=await cleNouvelle();await cleEcrire("attente",k);
    const d=mode==="code"?await ncCall("debut",{cle:k.pub,nom:nomApp()}):(await relaisBrut({action:"connexion_debut",cle:k.pub,nom:nomApp()})).d;
    if(!d.url)throw new Error(d.erreur||"Nextcloud injoignable");
    LS.set(".lien",{mode,flux:d.flux||null,fin:Date.now()+20*60e3});
    if(w)w.location.href=d.url;else location.href=d.url;
    lienSuivre();
  }catch(e){if(w)w.close();toast(e.message)}
}
function lienSuivre(){lienAff();clearInterval(lienT);lienT=setInterval(lienSonder,2500)}
let lienEnCours=false;
async function lienSonder(){
  const L=LS.get(".lien");if(!L){lienStop();return}
  if(Date.now()>L.fin){lienStop("Délai dépassé : recommencez");return}
  if(lienEnCours)return;lienEnCours=true;
  try{
    const att=await cleLire("attente").catch(()=>null);if(!att){lienStop("Connexion interrompue : recommencez");return}
    const d=L.mode==="code"?await ncCall("suivi",{cle:att.pub,nom:nomApp()}):(await relaisBrut({action:"connexion_suivi",flux:L.flux})).d;
    if(d.erreur==="NC_INCONNU"){lienStop();toast("Le compte Nextcloud « "+(d.login||"?")+" » n'est pas inscrit dans Élu'minati : demandez à un administrateur de le noter, ou entrez avec votre code.");return}
    if(d.erreur)throw new Error(d.erreur);
    if(d.appareil){
      await cleEcrire("appareil",{id:d.appareil,priv:att.priv});await idb("readwrite",s=>s.delete("attente"));AP=undefined;
      lienStop();LS.set(".exp",null);LS.set(".code",null);await ouvrir(true);await loadLive(true);
      if(ME){toast("C'est fait : ce téléphone est reconnu");location.hash="#/"}route();return}
    if(d.attente===false)lienStop("Connexion interrompue : recommencez");
  }catch(e){lienStop(e.message)}
  finally{lienEnCours=false}
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&lienT)lienSonder()});
const isAdmin=()=>!LIVE||!!(ME&&ME.admin);
const aRole=r=>isAdmin()||!!(ME&&(ME.roles||[]).includes(r)); // admin global, ou admin de cette appli
const ncActif=()=>LIVE&&!!(D.nc&&D.nc.actif);
const ncBloque=()=>ncActif()&&D.nc.reserve!==false&&!NC.lie;
load();
