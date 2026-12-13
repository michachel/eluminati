/* Élu'minati · js/nextcloud.js : Liaison du compte Nextcloud.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* ---------- Liaison Nextcloud (via le relais Supabase « nextcloud ») ---------- */
async function ncCall(action,extra){
  const r=await relais(Object.assign({action},extra||{}));
  let d={};try{d=await r.json()}catch(e){}
  if(r.status===404&&!d.erreur)throw new Error("Le relais « nextcloud » n'est pas encore installé dans Supabase");
  if(ERR_CODES.includes(d.erreur)&&d.erreur!=="NC_INCONNU")throw errCode(d.erreur);
  if(d.erreur==="NON_LIE"){NC={lie:false,login:null};const e=new Error("NON_LIE");e.code="NON_LIE";throw e}
  if(d.erreur==="NC_INCONNU")return d;
  if(!r.ok||d.erreur)throw new Error(d.erreur||d.message||d.msg||("Relais : erreur "+r.status));
  return d;
}
function ncCache(){const k=LS.get(".cache");if(k){k.nc=NC;LS.set(".cache",k)}}
function ncRender(){
  const on=ncActif();$("ncCard").hidden=!on;if(!on)return;
  $("ncTxt").textContent=NC.lie?"Relié au compte Nextcloud « "+NC.login+" ». Vous voyez vos cartes Deck dans « Mes objectifs »"+(D.nc.reserve!==false?" et les agendas de la mairie.":"."):
    "Connectez-vous une fois sur la vraie page Nextcloud et autorisez Élu'minati. Votre mot de passe Nextcloud n'est jamais donné à l'appli : Nextcloud lui crée un accès à part, que vous pouvez retirer quand vous voulez (Nextcloud, Paramètres, Sécurité)."+(ncBloque()?" Tant que ce n'est pas fait, les agendas et le PDF de l'annuaire restent fermés.":"");
  $("ncLier").hidden=!(LIVE&&ACCES==="code"&&!NC.lie);$("ncWait").hidden=true;$("ncDelier").hidden=!NC.lie;
}
/* L'appli croit ne pas être reliée (liaison finie pendant que l'appli dormait, autre téléphone…) : on redemande au serveur */
async function ncRelire(){if(!ncActif()||NC.lie)return;try{const d=await ncCall("etat");if(d.lie){NC={lie:true,login:d.login};ncCache();ncRender();tiles()}}catch(e){}}
$("ncLier").onclick=()=>lienDemarrer("code");
$("ncDelier").onclick=async()=>{if(!confirm("Délier votre compte Nextcloud ? Élu'minati sera déconnecté sur tous vos appareils. Pour revenir : « Se connecter avec Nextcloud »."))return;
  try{await ncCall("delier")}catch(e){toast(e.message);return}oublierLocal();toast("Nextcloud délié : vous êtes déconnecté");location.hash="#/";route()};
