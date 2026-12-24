/* Tournées flyers : accès aux données via Supabase.
   - Élus : lien envoyé par l'admin (…#c=<campagne>&k=<numéro>), aucun compte. Lecture de la tournée et coches seulement.
   - Admin : adresse + mot de passe du compte Supabase de l'administrateur. Tout est modifiable.
   Expose window.claude.use("db") / use("user") avec la même interface que la version claude.ai,
   pour que le code de l'appli reste identique. */
(function(){
/* même thème qu'Élu'minati (Réglages > Apparence) */
try{const t=JSON.parse(localStorage.getItem("portail-elus.v1.theme")||"null");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}
const C=window.FLYERS_CONFIG||{};C.supabaseUrl=String(C.supabaseUrl||"").trim().replace(/\/(rest\/v1)?\/*$/,"");C.supabaseAnonKey=String(C.supabaseAnonKey||"").trim();
const sb=window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
window.__sb=sb;
const $=id=>document.getElementById(id);
const LS={get:k=>{try{return localStorage.getItem("fly."+k)}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem("fly."+k):localStorage.setItem("fly."+k,v)}catch(e){}}};
const parentOf=p=>p.split("/").slice(0,-1).join("/");
const POLL=3000;

/* ---------- cache façon « documents » partagé par les deux modes ---------- */
const cache=new Map();const listeners=new Set();let loaded=null;
function snap(path){const d=cache.get(path);return {id:path.split("/").pop(),exists:d!==undefined,data:()=>d,metadata:{fromCache:false}}}
function notify(){listeners.forEach(f=>{try{f()}catch(e){console.error(e)}})}
function err(code,msg){const x=new Error(msg||code);x.code=code;return x}
function onDoc(path,next){let last;const f=()=>{const s=snap(path);const k=JSON.stringify(s.data());if(k!==last){last=k;next(s)}};listeners.add(f);loaded.then(f);return()=>listeners.delete(f)}
function onCol(path,next){let last;const f=()=>{const docs=[...cache.keys()].filter(k=>parentOf(k)===path).sort().map(snap);const k=JSON.stringify(docs.map(d=>[d.id,d.data()]));if(k!==last){last=k;next({docs,size:docs.length,empty:!docs.length})}};listeners.add(f);loaded.then(f);return()=>listeners.delete(f)}

/* ---------- mode administrateur : table kv, temps réel ---------- */
function adminDb(){
  const perr=e=>err((e&&(e.code==="42501"||/row-level security|permission/i.test(e.message||"")))?"invalid_argument":"unavailable",e&&e.message);
  async function loadAll(){const seen=new Set();let from=0;const step=1000;for(;;){const {data,error}=await sb.from("kv").select("path,data").range(from,from+step-1);if(error)throw perr(error);data.forEach(r=>{cache.set(r.path,r.data);seen.add(r.path)});if(data.length<step)break;from+=step}
    [...cache.keys()].forEach(k=>{if(!seen.has(k))cache.delete(k)})}
  loaded=loadAll().catch(e=>console.error(e));
  sb.channel("kv").on("postgres_changes",{event:"*",schema:"public",table:"kv"},p=>{
      if(p.eventType==="DELETE"){if(p.old&&p.old.path)cache.delete(p.old.path)}else if(p.new&&p.new.path)cache.set(p.new.path,p.new.data);notify()})
    .subscribe(st=>{if(st==="SUBSCRIBED")loadAll().then(notify).catch(()=>{})});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)loadAll().then(notify).catch(()=>{})});
  function docRef(path){return {path,id:path.split("/").pop(),
    async get(){await loaded;return snap(path)},
    async set(d){const v=JSON.parse(JSON.stringify(d));const old=cache.get(path);cache.set(path,v);notify();
      const {error}=await sb.from("kv").upsert({path,parent:parentOf(path),data:v});if(error){old===undefined?cache.delete(path):cache.set(path,old);notify();throw perr(error)}},
    async update(d){return this.set(Object.assign({},cache.get(path)||{},d))},
    async delete(){const old=cache.get(path);cache.delete(path);notify();const {error}=await sb.from("kv").delete().eq("path",path);if(error){if(old!==undefined)cache.set(path,old);notify();throw perr(error)}},
    onSnapshot:n=>onDoc(path,n),collection:p=>colRef(path+"/"+p)}}
  function colRef(path){return {path,doc:id=>docRef(path+"/"+id),onSnapshot:n=>onCol(path,n)}}
  return {doc:docRef,collection:colRef};
}

const DONE_RE=/^campaigns\/([A-Za-z0-9_-]+)\/done\/([A-Za-z0-9_-]+)$/;
/* ---------- mode admin via Élu'minati : code personnel d'un administrateur, relecture toutes les 3 s ---------- */
function portailDb(code,admin,onBad){
  async function rpc(fn,args){const {data,error}=await sb.rpc(fn,Object.assign({p_code:code},args||{}));
    if(error&&/SESSION_EXPIREE|PREMIERE_CONNEXION|CODE_EXPIRE/.test(error.message||"")){onBad();throw err("invalid_argument","accès à renouveler")} // Élu'minati renouvelle l'accès
    if(error)throw err(/administrateur|terminée|invalide|inconnue/i.test(error.message||"")?"invalid_argument":"unavailable",error.message);
    if(data==="CODE_INCONNU"||(data&&data.erreur==="CODE_INCONNU")){onBad();throw err("invalid_argument","code inconnu")}return data}
  const pend=new Map();
  async function pull(){const rows=await rpc(admin?"portail_kv_lire":"portail_flyers_lire");const next=new Map();rows.forEach(r=>next.set(r.path,r.data));
    pend.forEach((v,p)=>{v===null?next.delete(p):next.set(p,v)});cache.clear();next.forEach((v,k)=>cache.set(k,v));notify()}
  loaded=pull().catch(e=>console.error(e));
  let t=null;const loop=()=>{clearTimeout(t);t=setTimeout(async()=>{if(!document.hidden){try{await pull();setStatus("")}catch(e){if(e.code==="unavailable")setStatus("Connexion perdue, nouvel essai…")}}loop()},POLL)};loop();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)pull().catch(()=>{})});
  function docRef(path){return {path,id:path.split("/").pop(),
    async get(){await loaded;return snap(path)},
    async set(d){const v=JSON.parse(JSON.stringify(d));
      let call;if(admin)call=()=>rpc("portail_kv_ecrire",{p_path:path,p_data:v});
      else{if(path.startsWith("members/"))return;const m=path.match(DONE_RE);if(!m)throw err("invalid_argument","réservé à l'administrateur");
        call=()=>rpc("portail_flyers_cocher",{p_camp:m[1],p_street:m[2],p_done:true,p_group:String(v.byGroup||"")})}
      const old=cache.get(path);pend.set(path,v);cache.set(path,v);notify();
      try{await call()}catch(e){pend.delete(path);old===undefined?cache.delete(path):cache.set(path,old);notify();throw e}
      pend.delete(path)},
    async update(d){return this.set(Object.assign({},cache.get(path)||{},d))},
    async delete(){let call;if(admin)call=()=>rpc("portail_kv_supprimer",{p_path:path});
      else{const m=path.match(DONE_RE);if(!m)throw err("invalid_argument","réservé à l'administrateur");call=()=>rpc("portail_flyers_cocher",{p_camp:m[1],p_street:m[2],p_done:false,p_group:""})}
      const old=cache.get(path);pend.set(path,null);cache.delete(path);notify();
      try{await call()}catch(e){pend.delete(path);if(old!==undefined)cache.set(path,old);notify();throw e}
      pend.delete(path)},
    onSnapshot:n=>onDoc(path,n),collection:p=>colRef(path+"/"+p)}}
  function colRef(path){return {path,doc:id=>docRef(path+"/"+id),onSnapshot:n=>onCol(path,n)}}
  return {doc:docRef,collection:colRef};
}

/* ---------- mode élu : fonctions flyers_* avec campagne + numéro, relecture toutes les 3 s ---------- */
function eluDb(camp,code,onBad){
  const pend=new Map();// coches envoyées pas encore confirmées par le serveur
  async function pull(){const {data,error}=await sb.rpc("flyers_state",{p_camp:camp,p_code:code});
    if(error){if(/trop_d_essais/.test(error.message||""))throw err("blocked");throw err("unavailable",error.message)}
    if(data&&data.error){onBad();throw err("bad_code")}
    const next=new Map();if(data.streets)next.set("config/streets",data.streets);if(data.zones)next.set("config/zones",data.zones);
    if(data.campaign)next.set("campaigns/"+camp,data.campaign);
    Object.entries(data.done||{}).forEach(([sid,v])=>next.set("campaigns/"+camp+"/done/"+sid,v));
    pend.forEach((v,p)=>{v===null?next.delete(p):next.set(p,v)});
    cache.clear();next.forEach((v,k)=>cache.set(k,v));notify()}
  loaded=pull().catch(e=>{console.error(e)});
  let t=null;const loop=()=>{clearTimeout(t);t=setTimeout(async()=>{if(!document.hidden){try{await pull();setStatus("")}catch(e){if(e.code==="unavailable")setStatus("Connexion perdue, nouvel essai…")}}loop()},POLL)};loop();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)pull().catch(()=>{})});
  const doneRe=new RegExp("^campaigns/"+camp.replace(/[^A-Za-z0-9_-]/g,"")+"/done/([A-Za-z0-9_-]+)$");
  function docRef(path){return {path,id:path.split("/").pop(),
    async get(){await loaded;return snap(path)},
    async set(d){
      if(path.startsWith("members/"))return;// le groupe choisi reste sur le téléphone
      const m=path.match(doneRe);if(!m)throw err("invalid_argument","réservé à l'administrateur");
      const v=JSON.parse(JSON.stringify(d));pend.set(path,v);cache.set(path,v);notify();
      try{const {data,error}=await sb.rpc("flyers_set_done",{p_camp:camp,p_code:code,p_street:m[1],p_done:true,p_group:String(v.byGroup||"")});
        if(error)throw err("unavailable",error.message);if(data==="numero_incorrect"){onBad();throw err("invalid_argument")}}
      catch(e){pend.delete(path);cache.delete(path);notify();throw e}
      await pull().catch(()=>{});pend.delete(path)},
    async update(d){throw err("invalid_argument","réservé à l'administrateur")},
    async delete(){const m=path.match(doneRe);if(!m)throw err("invalid_argument","réservé à l'administrateur");
      const old=cache.get(path);pend.set(path,null);cache.delete(path);notify();
      try{const {data,error}=await sb.rpc("flyers_set_done",{p_camp:camp,p_code:code,p_street:m[1],p_done:false,p_group:""});
        if(error)throw err("unavailable",error.message);if(data==="numero_incorrect"){onBad();throw err("invalid_argument")}}
      catch(e){pend.delete(path);if(old!==undefined)cache.set(path,old);notify();throw e}
      await pull().catch(()=>{});pend.delete(path)},
    onSnapshot:n=>onDoc(path,n),collection:p=>colRef(path+"/"+p)}}
  function colRef(path){return {path,doc:id=>docRef(path+"/"+id),onSnapshot:n=>onCol(path,n)}}
  return {doc:docRef,collection:colRef};
}

/* ---------- écran d'entrée ---------- */
function setStatus(t){const s=$("netStatus");if(s){s.textContent=t;s.hidden=!t}}
function show(id){["lgElu","lgAdmin"].forEach(x=>$(x).hidden=x!==id);$("lgMsg").textContent=""}
let resolveReady;const ready=new Promise(r=>resolveReady=r);
let session=null;window.FLYERS_MODE=null;
function enter(mode,db){window.FLYERS_MODE=mode;document.body.dataset.mode=mode;$("login").hidden=true;
  const w=$("whoami");if(w)w.textContent=mode==="admin"?(session&&session.user.email)||window.__portailNom||"admin":"";
  window.__flyersDb=db;resolveReady()}
async function tryElu(camp,code,silent){
  const {data,error}=await sb.rpc("flyers_state",{p_camp:camp,p_code:code});
  if(error){if(!silent)$("lgMsg").textContent=/trop_d_essais/.test(error.message||"")?"Trop d'essais : réessayez dans 10 minutes.":"Impossible de joindre la base. Vérifiez la connexion.";return false}
  if(data&&data.error){if(!silent)$("lgMsg").textContent="Numéro incorrect, ou campagne terminée.";return false}
  LS.set("camp",camp);LS.set("code",code);
  enter("elu",eluDb(camp,code,()=>{LS.set("code",null);location.reload()}));return true}
function wire(){
  $("lgToAdmin").onclick=()=>show("lgAdmin");$("lgToElu").onclick=()=>show("lgElu");
  $("lgAdmin").onsubmit=async e=>{e.preventDefault();$("lgAGo").disabled=true;$("lgMsg").textContent="Connexion…";
    const {data,error}=await sb.auth.signInWithPassword({email:$("lgAMail").value.trim(),password:$("lgAPass").value});$("lgAGo").disabled=false;
    if(error){$("lgMsg").textContent=/invalid/i.test(error.message)?"Adresse ou mot de passe incorrect.":"Connexion impossible : "+error.message;return}
    session=data.session;await enterAdmin()};
}
async function enterAdmin(){const {data,error}=await sb.rpc("flyers_is_admin");
  if(error||data!==true){await sb.auth.signOut();session=null;show("lgAdmin");$("lgMsg").textContent="Ce compte n'est pas administrateur (voir la dernière étape du script SQL).";return}
  enter("admin",adminDb())}

window.claude={use:async n=>{await ready;if(n==="db")return window.__flyersDb;if(n==="user")return {id:async()=>session?session.user.id:"",can:async()=>true,profiles:async()=>({})};return null}};
window.flyersLogout=async()=>{LS.set("code",null);if(session)await sb.auth.signOut();location.reload()};

/* Ouvert depuis Élu'minati (même site) : on reprend le code personnel de l'élu, sans lien ni mot de passe */
const PORTAIL_CODE=(()=>{try{return JSON.parse(localStorage.getItem("portail-elus.v1.code")||"null")}catch(e){return null}})();
function portailMode(){
  window.flyersLogout=()=>{location.href="../"};
  document.querySelectorAll('button[onclick="flyersLogout()"]').forEach(b=>b.textContent="← Élu'minati");
}
function portailLien(){
  const br=document.querySelector("header.top .brand");if(br&&!document.getElementById("toPortail")){const a=document.createElement("a");a.id="toPortail";a.href="../";a.className="ghost sm";a.textContent="← Élu'minati";a.style.cssText="color:#fff;border:1px solid rgba(255,255,255,.5);border-radius:8px;padding:6px 10px;text-decoration:none;font-weight:600";br.appendChild(a)}
}
async function tryPortail(){
  const {data,error}=await sb.rpc("portail_etat",{p_code:PORTAIL_CODE});
  if(error&&/SESSION_EXPIREE|PREMIERE_CONNEXION|CODE_EXPIRE/.test(error.message||"")){location.href="../";return true} // accès à renouveler dans Élu'minati
  if(error){$("login").hidden=false;show("lgElu");$("lgMsg").textContent=/Trop d/.test(error.message||"")?"Trop d'essais : réessayez dans 10 minutes.":"Impossible de joindre la base. Vérifiez la connexion.";return true}
  if(!data||data.erreur)return false; // code plus valable : écran habituel
  portailMode();
  portailLien();window.__portailNom=data.moi.nom||data.moi.email;window.__portailCode=PORTAIL_CODE;// partage de position pendant la tournée
  const adm=!!(data.moi&&(data.moi.admin||(data.moi.roles||[]).includes("flyers")));enter(adm?"admin":"membre",portailDb(PORTAIL_CODE,adm,()=>{location.href="../"}));return true;
  $("login").hidden=false;show("lgElu");$("lgElu").innerHTML='<p><b>Pas de campagne en cours.</b></p><p class="note">Quand une distribution sera lancée, elle apparaîtra dans Élu\'minati.</p><a class="primary" href="../" style="display:inline-block;padding:10px 14px;border-radius:8px;text-decoration:none">← Retour à Élu\'minati</a>';return true
}

document.addEventListener("DOMContentLoaded",async()=>{wire();
  if(PORTAIL_CODE&&await tryPortail())return;
  const {data}=await sb.auth.getSession();
  if(data.session){session=data.session;return enterAdmin()}
  // lien envoyé par l'admin : …#c=<campagne>&k=<numéro>
  const h=new URLSearchParams(location.hash.slice(1));const hc=h.get("c"),hk=(h.get("k")||"").replace(/\D/g,"");
  if(hc||hk)history.replaceState(null,"",location.pathname+location.search);
  if(hc&&hk.length===6){if(await tryElu(hc,hk,false))return;$("login").hidden=false;const m=$("lgMsg").textContent;show("lgElu");$("lgMsg").textContent=/Trop|joindre/.test(m)?m:"Ce lien ne marche plus : demandez le nouveau lien à la mairie.";return}
  const camp=LS.get("camp"),code=LS.get("code");
  if(camp&&code&&await tryElu(camp,code,true))return;
  $("login").hidden=false;show("lgElu")});
})();
