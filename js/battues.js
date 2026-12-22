/* Élu'minati · js/battues.js : Battues (v3.22) : calendrier des battues lu dans le classeur Excel de Nextcloud.
   Chaque élu le lit avec SON compte Nextcloud ; l'admin global et les « Admin Battues » ajoutent et modifient des battues
   (le relais « nextcloud » écrit seulement les cellules touchées) et téléchargent battues.json pour le site (Ametys).
   Le site de la mairie ne dépend pas d'Élu'minati (décision Micha) : battues.json y est toujours déposé à la main. */
let BAT=null,BAT_C="cepet",BAT_ED=null,batFC="Cépet",batFS="Confirmée";
const BAT_COM=["Cépet","Villematier"],BAT_ST=["Confirmée","Possible","Annulée"];
const batNorm=s=>String(s||"").normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();
const batCep=x=>!x.commune||batNorm(x.commune).startsWith("cepet");
const batSt=x=>{const s=batNorm(x.statut);return s.startsWith("annul")?"annulee":s.startsWith("possib")?"possible":"confirmee"};
const batJ=iso=>new Date(iso+"T12:00:00");
const batTxt=(iso,an)=>batJ(iso).toLocaleDateString("fr-FR",Object.assign({weekday:"long",day:"numeric",month:"long"},an?{year:"numeric"}:{}));
const batCap=s=>s.charAt(0).toUpperCase()+s.slice(1);
const batAuj=()=>ymd(new Date());
function batAujourdhui(){const l=(BAT||LS.get(".battues")||{}).lignes||[];return l.some(x=>x.date===batAuj()&&batSt(x)!=="annulee")}
function batResume(){const l=((BAT||LS.get(".battues")||{}).lignes||[]).filter(x=>x.date>=batAuj()&&batSt(x)!=="annulee");
  if(!l.length)return"Calendrier de la saison";const x=l[0];
  return(x.date===batAuj()?"Aujourd'hui":batCap(batTxt(x.date)))+" · "+(x.commune||"Cépet")+(batSt(x)==="possible"?" (possible)":"")}
function batAdmin(){return LIVE&&aRole("battues")&&NC.lie}

async function batCharger(){
  try{const r=await relais({action:"battues"});let d={};try{d=await r.json()}catch(e){}
    if(!r.ok){if(d.erreur==="NON_LIE"){NC={lie:false,login:null};ncCache();location.replace("#/cloud");return}throw new Error(d.erreur||"Classeur illisible")}
    BAT=d;LS.set(".battues",BAT)}
  catch(e){BAT=BAT||LS.get(".battues");toast(e.message);if(!BAT){$("batInfo").textContent=e.message;$("batInfo").hidden=false;return}}
  if(location.hash.startsWith("#/battues"))batRendu();
}
function batLigne(x,box,edit){
  const st=batSt(x),li=mk(edit?"button":"div",{class:"card batL "+st+(batCep(x)?"":" vil"),type:edit?"button":undefined},box);if(!edit)li.removeAttribute("type");
  const d=batJ(x.date),cal=mk("span",{class:"batCal","aria-hidden":"true"},li);mk("b",{text:String(d.getDate())},cal);mk("span",{text:d.toLocaleDateString("fr-FR",{month:"short"})},cal);
  const t=mk("span",{class:"batT"},li);const h=mk("b",{text:batCap(batTxt(x.date))},t);
  if(st!=="confirmee")mk("span",{class:"batTag "+st,text:st==="possible"?"possible":"annulée"},h);
  mk("span",{text:(BAT_C==="tout"?(x.commune||"Cépet")+" · ":"")+(x.remarque||(st==="confirmee"?"Battue confirmée":st==="possible"?"Battue possible":"Battue annulée"))},t);
  if(edit){mk("span",{class:"batEd","aria-hidden":"true",text:"✎"},li);li.setAttribute("aria-label","Modifier la battue du "+batTxt(x.date));li.onclick=()=>batOuvrirForm(x)}
}
function batRendu(){
  if(!BAT)return;const auj=batAuj(),ed=batAdmin();
  const S=$("batSeg");S.textContent="";[["cepet","Cépet"],["villematier","Villematier"],["tout","Les deux"]].forEach(([k,t])=>{const b=mk("button",{type:"button",text:t,"aria-pressed":String(BAT_C===k)},S);b.onclick=()=>{BAT_C=k;batRendu()}});
  const tout=(BAT.lignes||[]).slice().sort((a,b)=>a.date.localeCompare(b.date));
  const mine=tout.filter(x=>BAT_C==="tout"||(BAT_C==="cepet")===batCep(x));
  const nom=BAT_C==="cepet"?"Cépet":BAT_C==="villematier"?"Villematier":"Cépet ou Villematier";
  // état du jour
  const ici=mine.find(x=>x.date===auj&&batSt(x)!=="annulee"),E=$("batEtat");E.textContent="";
  E.className="card batEtat "+(ici?(batSt(ici)==="confirmee"?"al":"po"):"ok");
  mk("span",{class:"batJr",text:"Aujourd'hui, "+batTxt(auj)},E);
  mk("b",{text:ici?(batSt(ici)==="confirmee"?"Battue à "+(BAT_C==="tout"?ici.commune:nom)+" aujourd'hui":"Battue possible à "+(BAT_C==="tout"?ici.commune:nom)+" aujourd'hui"):"Pas de battue à "+nom+" aujourd'hui"},E);
  if(ici&&ici.remarque)mk("span",{text:ici.remarque},E);
  // à venir / passées
  $("batH").textContent="Prochaines battues"+(BAT_C==="tout"?"":" à "+nom);
  const L=$("batList");L.textContent="";const fut=mine.filter(x=>x.date>auj);
  if(!fut.length)mk("p",{class:"note",text:"Aucune autre battue prévue pour le moment."},L);
  fut.forEach(x=>batLigne(x,L,ed));
  const P=$("batPasse");P.textContent="";const pas=mine.filter(x=>x.date<=auj).reverse();$("batPasseW").hidden=!pas.length;pas.forEach(x=>batLigne(x,P,ed));
  $("batInfo").hidden=true;
  $("batAdd").hidden=!ed||!$("batForm").hidden;$("batAdmin").hidden=!ed;
  $("batSite").hidden=!ed;{const u=outilUrl("ametys");$("batAmetys").hidden=!u;if(u)$("batAmetys").href=u}
  $("batEdit").hidden=!BAT.fid;if(BAT.fid)$("batEdit").href=D.cloud.url.replace(/\/+$/,"")+"/index.php/f/"+BAT.fid;
}
function batSegs(){
  [["batFC",BAT_COM,()=>batFC,v=>batFC=v],["batFS",BAT_ST,()=>batFS,v=>batFS=v]].forEach(([id,l,get,set])=>{const S=$(id);S.textContent="";
    l.forEach(v=>{const b=mk("button",{type:"button",text:v,"aria-pressed":String(get()===v)},S);b.onclick=()=>{set(v);batSegs()}})});
}
function batOuvrirForm(x){
  BAT_ED=x||null;$("batFT").textContent=x?"Modifier la battue":"Nouvelle battue";
  $("batFD").value=x?x.date:"";batFC=x&&!batCep(x)?"Villematier":BAT_C==="villematier"&&!x?"Villematier":"Cépet";
  batFS=x?BAT_ST[["confirmee","possible","annulee"].indexOf(batSt(x))]:"Confirmée";$("batFR").value=x?x.remarque:"";
  $("batFMsg").hidden=true;batSegs();$("batForm").hidden=false;$("batAdd").hidden=true;$("batForm").scrollIntoView({behavior:"smooth",block:"start"});
}
function batFermer(){BAT_ED=null;$("batForm").hidden=true;$("batAdd").hidden=!batAdmin()}
$("batAdd").onclick=()=>batOuvrirForm(null);
$("batFNon").onclick=()=>{batFermer();batRendu()};
$("batForm").onsubmit=async e=>{e.preventDefault();const M=$("batFMsg"),ok=$("batFOk");
  const date=$("batFD").value,rem=$("batFR").value.trim();
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){M.textContent="Choisissez une date.";M.hidden=false;return}
  const deja=(BAT.lignes||[]).find(x=>x.date===date&&batNorm(x.commune)===batNorm(batFC)&&(!BAT_ED||x.l!==BAT_ED.l));
  if(deja&&!BAT_ED&&ok.dataset.sure!=="1"){M.textContent="Il y a déjà une battue à "+batFC+" le "+batTxt(date)+". Touchez encore Enregistrer pour en ajouter une quand même, ou modifiez celle qui existe.";M.hidden=false;ok.dataset.sure="1";return}
  ok.dataset.sure="";ok.disabled=true;M.textContent="Enregistrement dans le classeur…";M.hidden=false;
  const body={action:"battues_maj",op:BAT_ED?"modifier":"ajouter",ligne:BAT_ED?BAT_ED.l:undefined,date,commune:batFC,statut:batFS,remarque:rem,etag:BAT.etag||""};
  try{const r=await relais(body);let d={};try{d=await r.json()}catch(e){}
    if(!r.ok){if(d.erreur==="NON_LIE"){NC={lie:false,login:null};ncCache();location.replace("#/cloud");return}throw new Error(d.erreur||"Enregistrement refusé")}
    const avant=BAT_ED;BAT=d;LS.set(".battues",BAT);
    const quoi=!avant?"Battue ajoutée":batFS==="Annulée"&&batSt(avant)!=="annulee"?"Battue annulée":"Battue modifiée";
    rpc("portail_journal_noter",{p_appli:"battues",p_action:quoi,p_detail:[batTxt(date,true),batFC,batFS,rem].filter(Boolean).join(" · ")}).catch(()=>{});
    toast(quoi);batFermer();batRendu();const sm=$("batSiteMsg");sm.textContent="Classeur modifié : pensez à mettre le site à jour (étapes ci-dessous).";sm.hidden=false}
  catch(e){M.textContent=e.message;M.hidden=false;if(/rechargez/.test(e.message))batCharger()}
  finally{ok.disabled=false}};
/* battues.json pour le bloc « Battues » du site (même format que l'ancienne macro ExporterBattuesJSON) */
function batJson(){
  const l=(BAT.lignes||[]).slice().sort((a,b)=>a.date.localeCompare(b.date)).map(x=>({date:x.date,commune:x.commune||"Cépet",statut:x.statut||"Confirmée",remarque:x.remarque||""}));
  return JSON.stringify({maj:batAuj(),battues:l},null,2);
}
$("batJson").onclick=()=>{if(!BAT||!(BAT.lignes||[]).length){toast("Classeur vide ou pas encore lu");return}
  const txt=batJson();
  if(/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)){
    const f=new File([txt],"battues.json",{type:"application/json"});
    if(navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f]}).catch(()=>{});return}}
  const u=URL.createObjectURL(new Blob([txt],{type:"application/json"}));const a=mk("a",{href:u,download:"battues.json"},document.body);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
  $("batSiteMsg").hidden=true;toast("battues.json téléchargé")};
