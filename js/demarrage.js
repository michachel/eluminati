/* Élu'minati · js/demarrage.js : Connexion, installation, version et démarrage (à charger en dernier).
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* ---------- Connexion par code personnel (donné par un administrateur) ---------- */
const session=()=>LIVE?ME:LS.get(".session");
const normCode=v=>v.toUpperCase().replace(/[^A-Z0-9]/g,"");
$("lgCode").addEventListener("input",()=>{const n=normCode($("lgCode").value).slice(0,8);$("lgCode").value=n.length>4?n.slice(0,4)+"-"+n.slice(4):n});
$("lgForm").onsubmit=async e=>{e.preventDefault();const c=normCode($("lgCode").value);if(c.length!==8){toast("Le code fait 8 caractères");return}
  const b=$("lgForm").querySelector("button");b.disabled=true;
  if(LIVE){oublierLocal();LS.set(".code",c);await loadLive(true);b.disabled=false;if(!ME)return}
  else{b.disabled=false;LS.set(".session",{at:Date.now()})}
  $("lgCode").value="";toast("Bienvenue !");location.hash=LIVE&&ACCES==="code"?"#/first":"#/";route()};
$("stOut").onclick=async()=>{
  if(LIVE&&!confirm("Se déconnecter ? Pour revenir sur ce téléphone, il faudra vous reconnecter avec Nextcloud."))return;
  if(LIVE&&String(CODE()||"").startsWith("S-"))try{await relais({action:"fin"})}catch(e){}
  oublierLocal();if(!LIVE)LS.set(".session",null);location.hash="#/";route()};
$("lgNc").onclick=()=>lienDemarrer("nc");
$("frLier").onclick=()=>lienDemarrer("code");
$("frPlusTard").onclick=()=>{location.hash="#/"};
$("frOut").onclick=()=>{lienStop();oublierLocal();location.hash="#/";route()};

/* ---------- Installation (Android : bouton ; iPhone : explication) ---------- */
let deferred=null;
const standalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
function installCard(){
  if(standalone||localStorage.getItem(KEY+".noinstall"))return;
  if(deferred){$("installTxt").textContent="Installez le portail sur votre écran d'accueil.";$("installBtn").hidden=false;$("installCard").hidden=false}
  else if(isIOS){$("installTxt").innerHTML="Pour l'installer : touchez <b>Partager</b>, puis <b>Sur l'écran d'accueil</b>.";$("installCard").hidden=false}
}
addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferred=e;installCard()});
$("installBtn").onclick=async()=>{if(!deferred)return;deferred.prompt();await deferred.userChoice;deferred=null;$("installCard").hidden=true};
$("installNo").onclick=()=>{try{localStorage.setItem(KEY+".noinstall","1")}catch(e){}$("installCard").hidden=true};
installCard();

/* Version affichée + mise à jour automatique : changer APP_VERSION dans version.js à chaque mise en ligne */
const VER=window.APP_VERSION||"";
if(VER){$("verFoot").textContent="Élu'minati v"+VER+" · Les élus de Cépet";$("verSet").textContent="Version "+VER}
if("serviceWorker" in navigator&&location.protocol==="https:"){
  const had=!!navigator.serviceWorker.controller;
  navigator.serviceWorker.register("sw.js?v="+encodeURIComponent(VER),{updateViaCache:"none"}).then(reg=>{
    // l'appli revient au premier plan : on regarde tout de suite s'il y a une nouvelle version
    document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible")reg.update().catch(()=>{})})}).catch(()=>{});
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(had)toast("Élu'minati a été mis à jour")});
}
try{const last=localStorage.getItem(KEY+".ver");if(last&&LS.get(".verVue")==null)LS.set(".verVue",last.replace(/^"|"$/g,""));if(VER)localStorage.setItem(KEY+".ver",VER)}catch(e){} // dernière version vue (pour « Quoi de neuf »)
if(CFG_MSG){const w=mk("div",{class:"card warn",role:"alert"},null);w.innerHTML="<b>Mode démo : la base n'est pas reliée</b>";mk("span",{class:"note",text:CFG_MSG},w);document.querySelector("main").prepend(w)}
$("lgNc").hidden=!LIVE;document.querySelector("#v-login .ou").hidden=!LIVE;if(!LIVE){$("lgHelp").textContent="Tapez le code personnel que la mairie vous a donné."}
(async()=>{if(LIVE)await loadLive();route();if(LIVE&&LS.get(".lien"))lienSuivre()})();
