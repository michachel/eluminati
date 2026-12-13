/* Élu'minati · js/agendas.js : Agendas Nextcloud (salle des fêtes) : lecture ICS et réservations.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* Agendas */
/* Agendas (Salle des fêtes…) : lus par le relais (export ICS du lien public) et affichés par l'appli, sans cadre */
const icsTxt=v=>String(v||"").replace(/\\n/gi," ").replace(/\\([,;\\])/g,"$1").trim();
function icsDate(o){if(!o)return null;const m=o.v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);if(!m)return null;
  if(!m[4])return {d:new Date(+m[1],m[2]-1,+m[3]),jour:true};
  return {d:m[7]?new Date(Date.UTC(+m[1],m[2]-1,+m[3],+m[4],+m[5])):new Date(+m[1],m[2]-1,+m[3],+m[4],+m[5]),jour:false}} // TZID : heure de Paris = heure du téléphone
function icsLire(t){
  t=String(t).replace(/\r?\n[ \t]/g,"");const evs=[];let e=null;
  for(const l of t.split(/\r?\n/)){
    if(l==="BEGIN:VEVENT"){e={};continue}if(l==="END:VEVENT"){if(e)evs.push(e);e=null;continue}
    if(!e)continue;const i=l.indexOf(":");if(i<0)continue;const k=l.slice(0,i).split(";");if(!e[k[0]])e[k[0]]={v:l.slice(i+1),p:k.slice(1).join(";")}}
  const out=[],lim=new Date();lim.setFullYear(lim.getFullYear()+1);
  evs.forEach(x=>{const a=icsDate(x.DTSTART);if(!a)return;let b=icsDate(x.DTEND);
    let dur=b?b.d-a.d:(a.jour?864e5:0);if(a.jour&&dur<864e5)dur=864e5;
    const base={titre:icsTxt(x.SUMMARY&&x.SUMMARY.v)||"Réservé",lieu:icsTxt(x.LOCATION&&x.LOCATION.v),jour:a.jour,uid:x.UID?x.UID.v:"",rep:!!x.RRULE};
    const push=d=>out.push(Object.assign({debut:new Date(d),fin:new Date(+d+dur)},base));
    const rr=x.RRULE&&Object.fromEntries(x.RRULE.v.split(";").map(z=>z.split("=")));
    if(!rr||!/^(DAILY|WEEKLY|MONTHLY|YEARLY)$/.test(rr.FREQ)){push(a.d);return}
    const n=+rr.COUNT||400,iv=+rr.INTERVAL||1,fin=rr.UNTIL?icsDate({v:rr.UNTIL}).d:lim;let d=new Date(a.d);
    for(let k=0;k<n&&d<=fin&&d<=lim&&k<400;k++){push(d);d=new Date(d);
      if(rr.FREQ==="DAILY")d.setDate(d.getDate()+iv);else if(rr.FREQ==="WEEKLY")d.setDate(d.getDate()+7*iv);else if(rr.FREQ==="MONTHLY")d.setMonth(d.getMonth()+iv);else d.setFullYear(d.getFullYear()+iv)}
  });
  return out.sort((p,q)=>p.debut-q.debut);
}
const CG={i:-1,ev:null,mois:null,jour:null,err:""};
const jourCle=d=>d.getFullYear()+"-"+d.getMonth()+"-"+d.getDate();
function cgJours(e){const r=[],d=new Date(e.debut.getFullYear(),e.debut.getMonth(),e.debut.getDate());const f=new Date(+e.fin-1);for(let k=0;d<=f&&k<62;k++){r.push(jourCle(d));d.setDate(d.getDate()+1)}if(!r.length)r.push(jourCle(e.debut));return r}
const hm=d=>d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
function cgQuand(e){const j=e.debut.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
  if(e.jour){const n=Math.round((e.fin-e.debut)/864e5);return n>1?"Du "+e.debut.toLocaleDateString("fr-FR",{day:"numeric",month:"long"})+" au "+new Date(+e.fin-864e5).toLocaleDateString("fr-FR",{day:"numeric",month:"long"}):j+" · toute la journée"}
  return j+" · "+hm(e.debut)+(+e.fin>+e.debut?" – "+hm(e.fin):"")}
function cgRendu(){
  const L=$("cgListe");L.textContent="";$("cgBox").hidden=!CG.ev;$("cgInfo").hidden=!CG.err;$("cgInfo").textContent=CG.err;
  if(!CG.ev){$("cgListeT").hidden=true;$("cgAdd").hidden=true;return}
  const m=CG.mois,an=m.getFullYear(),mo=m.getMonth();$("cgMois").textContent=m.toLocaleDateString("fr-FR",{month:"long",year:"numeric"});
  const pris=new Map(),jours=new Map();CG.ev.forEach(e=>{const js=cgJours(e);js.forEach((k,n)=>{pris.set(k,(pris.get(k)||0)+1);
    if(!jours.has(k))jours.set(k,[]);jours.get(k).push({e,pos:js.length===1?"":n===0?"deb":n===js.length-1?"fin":"mil"})})});
  const G=$("cgGrid");G.textContent="";["L","M","M","J","V","S","D"].forEach(t=>mk("span",{class:"cgJ",text:t},G));
  const d=new Date(an,mo,1);d.setDate(1-((d.getDay()+6)%7));const auj=jourCle(new Date());
  for(let k=0;k<42;k++){const c=jourCle(d),dd=new Date(d);if(k>=35&&d.getMonth()!==mo)break;
    const b=mk("button",{type:"button",class:(d.getMonth()!==mo?"hors ":"")+(c===auj?"auj ":"")+(pris.has(c)?"pris":""),"aria-pressed":String(CG.jour===c),
      "aria-label":d.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})+(jours.has(c)?", réservé : "+jours.get(c).map(x=>x.e.titre).join(", "):", libre")},G);
    mk("b",{class:"n",text:String(d.getDate())},b);const evj=jours.get(c)||[];
    evj.slice(0,2).forEach(x=>mk("i",{class:"cgE "+x.pos,text:x.e.titre,"aria-hidden":"true"},b));if(evj.length>2)mk("span",{class:"cgPlus",text:"+"+(evj.length-2),"aria-hidden":"true"},b);
    b.onclick=()=>{CG.jour=CG.jour===c?null:c;if(dd.getMonth()!==mo)CG.mois=new Date(dd.getFullYear(),dd.getMonth(),1);cgRendu()};d.setDate(d.getDate()+1)}
  let liste,titre;const now=new Date(new Date().setHours(0,0,0,0));
  if(CG.jour){liste=CG.ev.filter(e=>cgJours(e).includes(CG.jour));const p=CG.jour.split("-");titre=new Date(+p[0],+p[1],+p[2]).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}
  else{liste=CG.ev.filter(e=>+e.fin>+now).slice(0,30);titre="Prochaines réservations"}
  $("cgListeT").hidden=false;$("cgListeT").textContent=titre;
  if(!liste.length)mk("p",{class:"note",text:CG.jour?"Libre ce jour-là.":"Aucune réservation à venir."},L);
  liste.forEach(e=>{const c=mk("div",{class:"card cgEv"},L);const q=mk("div",{class:"cgD"},c);mk("b",{text:String(e.debut.getDate())},q);mk("span",{text:e.debut.toLocaleDateString("fr-FR",{month:"short"}).replace(".","")},q);
    const t=mk("div",{class:"cgT"},c);mk("b",{text:e.titre},t);mk("span",{class:"note",text:cgQuand(e)},t);if(e.lieu)mk("span",{class:"note",text:e.lieu},t);
    if(cgEditeur()){if(e.rep)mk("span",{class:"note",text:"Répétée : à modifier dans Nextcloud"},t);else if(e.uid){c.classList.add("edit");c.tabIndex=0;c.setAttribute("role","button");c.setAttribute("aria-label","Modifier « "+e.titre+" »");c.onclick=()=>cgOuvrir(e);c.onkeydown=k=>{if(k.key==="Enter")cgOuvrir(e)}}}});
  $("cgAdd").hidden=!cgEditeur()||!$("cgForm").hidden;
}
/* Réservations modifiables : admin global ou « Admin Salle des fêtes », avec son compte Nextcloud (droit de modifier l'agenda) */
const cgEditeur=()=>LIVE&&aRole("salle")&&NC.lie&&!!CG.ev&&/salle/i.test((D.cals[CG.i]||{}).name||"");
let CGE=null; // réservation en cours de modification (null = nouvelle)
const ymd=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
const hhmm=d=>String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");
function cgOuvrir(e){CGE=e||null;const F=$("cgForm");F.hidden=false;$("cgAdd").hidden=true;$("cgFMsg").hidden=true;$("cgFDel").hidden=!e;$("cgFT").textContent=e?"Modifier la réservation":"Nouvelle réservation";
  let d1,d2;if(e){d1=e.debut;d2=e.jour?new Date(+e.fin-864e5):e.fin}else{const p=CG.jour?CG.jour.split("-"):null;d1=p?new Date(+p[0],+p[1],+p[2]):new Date();d2=d1}
  $("cgFTitre").value=e?e.titre:"";$("cgFJour").checked=e?e.jour:false;$("cgFD1").value=ymd(d1);$("cgFD2").value=ymd(d2);
  $("cgFH1").value=e&&!e.jour?hhmm(e.debut):"09:00";$("cgFH2").value=e&&!e.jour?hhmm(e.fin):"18:00";cgHeures();F.scrollIntoView({behavior:"smooth",block:"start"});setTimeout(()=>$("cgFTitre").focus(),300)}
function cgFermer(){$("cgForm").hidden=true;CGE=null;$("cgAdd").hidden=!cgEditeur()}
function cgHeures(){const j=$("cgFJour").checked;document.querySelectorAll("#cgForm .cgH").forEach(l=>l.hidden=j)}
$("cgFJour").onchange=cgHeures;$("cgFNon").onclick=cgFermer;
$("cgFD1").onchange=()=>{if($("cgFD2").value<$("cgFD1").value)$("cgFD2").value=$("cgFD1").value};
async function cgEnvoyer(op,extra){const M=$("cgFMsg");M.hidden=false;M.textContent="Enregistrement dans Nextcloud…";
  document.querySelectorAll("#cgForm button").forEach(b=>b.disabled=true);
  try{const r=await relais(Object.assign({action:"resa",op,i:CG.i},extra));let d={};try{d=await r.json()}catch(e){}
    if(!r.ok||d.erreur)throw new Error(d.erreur==="NON_LIE"?"Reliez d'abord votre Nextcloud":d.erreur||"Erreur "+r.status);
    toast(op==="creer"?"Réservation ajoutée":op==="supprimer"?"Réservation supprimée":"Réservation modifiée");
    {const t=op==="supprimer"?(CGE&&CGE.titre):extra.titre,q=op==="supprimer"?(CGE?cgQuand(CGE):""):(extra.jour?extra.debut:new Date(extra.debut).toLocaleString("fr-FR",{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}));
      rpc("portail_journal_noter",{p_appli:"salle",p_action:op==="creer"?"Réservation ajoutée":op==="supprimer"?"Réservation supprimée":"Réservation modifiée",p_detail:[t,q].filter(Boolean).join(" · ")}).catch(()=>{})}
    cgFermer();await renderCal(CG.i)}
  catch(e){M.textContent=e.message}
  finally{document.querySelectorAll("#cgForm button").forEach(b=>b.disabled=false)}}
$("cgForm").onsubmit=ev=>{ev.preventDefault();const j=$("cgFJour").checked,d1=$("cgFD1").value,d2=$("cgFD2").value||d1;
  let debut,fin;
  if(j){debut=d1;const f=new Date(d2+"T12:00:00");f.setDate(f.getDate()+1);fin=ymd(f)}
  else{debut=new Date(d1+"T"+($("cgFH1").value||"00:00")).toISOString();fin=new Date(d2+"T"+($("cgFH2").value||"00:00")).toISOString()}
  if((j?d2<d1:fin<=debut)){$("cgFMsg").hidden=false;$("cgFMsg").textContent="La fin doit être après le début.";return}
  cgEnvoyer(CGE?"modifier":"creer",{uid:CGE?CGE.uid:undefined,titre:$("cgFTitre").value.trim(),debut,fin,jour:j})};
$("cgFDel").onclick=()=>{const b=$("cgFDel");if(b.dataset.sure!=="1"){b.dataset.sure="1";b.textContent="Confirmer la suppression ?";setTimeout(()=>{b.dataset.sure="";b.textContent="Supprimer"},4000);return}
  b.dataset.sure="";b.textContent="Supprimer";cgEnvoyer("supprimer",{uid:CGE.uid})};
$("cgAdd").onclick=()=>cgOuvrir(null);
$("cgPrev").onclick=()=>{CG.mois=new Date(CG.mois.getFullYear(),CG.mois.getMonth()-1,1);CG.jour=null;cgRendu()};
$("cgNext").onclick=()=>{CG.mois=new Date(CG.mois.getFullYear(),CG.mois.getMonth()+1,1);CG.jour=null;cgRendu()};
async function renderCal(i){
  const seg=$("calSeg");seg.textContent="";
  D.cals.forEach((c,j)=>{if(/cong|agent/i.test(c.name||""))return;const b=mk("button",{type:"button",text:c.name||"Agenda","aria-pressed":String(j===i)},seg);b.onclick=()=>{location.hash="#/agenda/"+j}});
  seg.hidden=seg.children.length<2;
  const raw=D.cals[i]?.url,u=calEmbedUrl(raw);
  $("calEmpty").hidden=!!u;$("calOpen").hidden=!u;if(u)$("calOpen").href=u.replace("/apps/calendar/embed/","/apps/calendar/p/");
  if(!u){CG.ev=null;CG.err="";cgRendu();return}
  if(CG.i!==i){$("cgForm").hidden=true;CGE=null;CG.i=i;CG.ev=LS.get(".cal"+i)?.map(e=>Object.assign(e,{debut:new Date(e.debut),fin:new Date(e.fin)}))||null;CG.jour=null;CG.mois=new Date(new Date().getFullYear(),new Date().getMonth(),1)}
  CG.err=CG.ev?"":"Chargement de l'agenda…";cgRendu();
  if(!LIVE){CG.ev=[];CG.err="";cgRendu();return}
  try{const r=await relais({action:"agenda",url:u});if(!r.ok){let d={};try{d=await r.json()}catch(e){}throw new Error(d.erreur==="PREMIERE_CONNEXION"?"Reliez d'abord votre Nextcloud":d.erreur||"Agenda illisible")}
    CG.ev=icsLire(await r.text());CG.err="";LS.set(".cal"+i,CG.ev)}
  catch(e){CG.err=CG.ev?"Hors connexion : dernières réservations connues":e.message+". Utilisez « Ouvrir dans Nextcloud »."}
  if(location.hash.startsWith("#/agenda"))cgRendu();
}
