/* Élu'minati · js/permanences.js : Permanences d'élus.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* ---------- Permanences d'élus (v3.11) ----------
   Une permanence = jour, horaires, lieu, élus de permanence ; dedans, des rendez-vous libres ou réservés.
   Gestionnaires (admin global ou « Admin Permanences ») : tout. Élus de la permanence : ses rendez-vous. */
var PM={d:null,filtre:"tout",passe:false,err:"",ed:null,det:null,red:null,mois:null,jour:null};
const PM_H1="09:00",PM_H2="12:00",PM_LIEU="Mairie"; // décision Micha : toujours le samedi 9 h-12 h, à la mairie
function pmDemo(){const r=[],b=new Date();b.setHours(0,0,0,0);b.setDate(b.getDate()+((6-b.getDay()+7)%7||7));
  const noms=[["Jean-Marc R."],[],[D.profile.name],["Bruno G.","Julien V."],[]];
  noms.forEach((n,k)=>{const d=new Date(b);d.setDate(d.getDate()+7*k);d.setHours(9);const f=new Date(d);f.setHours(12);
    const rdv=[0,1,2].map(h=>{const x=new Date(d);x.setHours(9+h);const y=new Date(x);y.setHours(10+h);return {id:"r"+k+h,debut:x.toISOString(),fin:y.toISOString(),pris:(h+k)%2===0,qui:(h+k)%2===0?"M. Dupont":null,objet:""}});
    r.push({id:"demo"+k,debut:d.toISOString(),fin:f.toISOString(),lieu:"Mairie",note:"",moi:k===2,elus:n.map(x=>({email:x,nom:x})),rdv})});
  return {gerer:true,creneaux:r,elus:[{email:"Bruno G.",nom:"Bruno G.",fonction:"Adjoint"},{email:"Julien V.",nom:"Julien V.",fonction:"Élu(e) de la majorité"},{email:"Jean-Marc R.",nom:"Jean-Marc R.",fonction:"Maire"},{email:"Anne D.",nom:"Anne D.",fonction:"Adjointe"}]}}
const pmLibres=c=>(c.rdv||[]).filter(r=>!r.pris&&+new Date(r.debut)>Date.now()).length;
function pmResume(){const d=(PM&&PM.d)||LS.get(".perm");if(!d||!d.creneaux)return "Qui est de permanence";const now=Date.now(),av=d.creneaux.filter(c=>+new Date(c.fin)>now);
  const moi=av.find(c=>c.moi);if(moi)return "Vous : "+new Date(moi.debut).toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"});
  const l=av.reduce((n,c)=>n+pmLibres(c),0);if(l)return l+(l>1?" rendez-vous libres":" rendez-vous libre");
  const v=av.filter(c=>!c.elus.length).length;if(v)return v+(v>1?" permanences à pourvoir":" permanence à pourvoir");
  return av.length?"Prochaine : "+new Date(av[0].debut).toLocaleDateString("fr-FR",{weekday:"short",day:"numeric",month:"short"}):"Aucune permanence à venir"}
const pmNoms=c=>c.elus.map(e=>e.nom).join(", ");
const pmPeutRdv=c=>!!(PM.d&&(PM.d.gerer||c.moi));
async function pmCharger(){
  if(!LIVE){if(!PM.d)PM.d=pmDemo();pmRendu();return}
  if(!PM.d)PM.d=LS.get(".perm");PM.err=PM.d?"":"Chargement…";pmRendu();
  try{const dep=PM.passe?ymd(new Date(Date.now()-31*864e5)):null;const r=await rpc("portail_permanences_lire",{p_depuis:dep});
    PM.d=r;PM.err="";if(!PM.passe)LS.set(".perm",r)}
  catch(e){PM.err=PM.d?"Hors connexion : dernières infos connues":"Permanences illisibles : "+errTxt(e)}
  if(location.hash.startsWith("#/perm"))pmRendu()}
function pmRendu(){
  const d=PM.d,det=PM.det&&d?(d.creneaux||[]).find(c=>c.id===PM.det):null;
  $("pmVueListe").hidden=!!PM.det;$("pmVueDet").hidden=!PM.det;
  $("pmInfo").hidden=!PM.err;$("pmInfo").textContent=PM.err;
  if(PM.det){pmDetail(det);return}
  const L=$("pmListe");L.textContent="";const g=!!(d&&d.gerer);
  pmCal();const jSel=PM.jour?new Date(PM.jour+"T12:00"):null,jPerm=jSel&&d?(d.creneaux||[]).some(c=>ymd(new Date(c.debut))===PM.jour):false;
  $("pmAdd").hidden=!g||!$("pmForm").hidden||(jSel&&(jPerm||jSel<new Date(new Date().setHours(0,0,0,0))));
  $("pmAdd").textContent=jSel?"+ Permanence le "+jSel.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}):"+ Nouvelle permanence";
  const S=$("pmSeg");S.textContent="";[["tout","Toutes"],["libre","RDV libres"],["moi","Les miennes"]].forEach(([k,t])=>{const b=mk("button",{type:"button",text:t,"aria-pressed":String(PM.filtre===k)},S);b.onclick=()=>{PM.filtre=k;pmRendu()}});
  $("pmPasse").textContent=PM.passe?"Masquer les permanences passées":"Voir aussi celles du mois écoulé";
  if(!d)return;
  const now=Date.now();let liste=PM.jour?(d.creneaux||[]).filter(c=>ymd(new Date(c.debut))===PM.jour):(d.creneaux||[]).filter(c=>PM.passe||+new Date(c.fin)>now);
  $("pmSeg").hidden=!!PM.jour;$("pmPasse").hidden=!!PM.jour;$("pmJ").hidden=!(LIVE?isAdmin():true);
  $("pmListeT").textContent=jSel?jSel.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}):PM.filtre==="moi"?"Mes permanences":PM.filtre==="libre"?"Rendez-vous libres":"Prochaines permanences";
  if(PM.filtre==="libre")liste=liste.filter(c=>pmLibres(c)||!c.elus.length);else if(PM.filtre==="moi")liste=liste.filter(c=>c.moi);
  $("pmIcsTout").hidden=!(PM.filtre==="moi"&&liste.some(c=>+new Date(c.fin)>now));
  if(!liste.length&&PM.jour){mk("p",{class:"note",text:jSel.getDay()===6?"Pas encore de permanence validée ce samedi.":"Pas de permanence ce jour-là."},L);return}
  if(!liste.length){mk("p",{class:"note",text:PM.filtre==="libre"?"Aucun rendez-vous libre ni permanence à pourvoir.":PM.filtre==="moi"?"Vous n'êtes inscrit sur aucune permanence à venir.":g?"Aucune permanence pour l'instant. Touchez « + Nouvelle permanence ».":"Aucune permanence pour l'instant."},L);return}
  let mois="";
  liste.forEach(c=>{const a=new Date(c.debut),b=new Date(c.fin);const mo=a.toLocaleDateString("fr-FR",{month:"long",year:"numeric"});
    if(mo!==mois){mois=mo;mk("h3",{class:"pmMois",text:mo},L)}
    const k=mk("div",{class:"card cgEv pmEv"+(c.elus.length?"":" afaire")+(+b<now?" passe":""),role:"button",tabindex:"0"},L);
    const q=mk("div",{class:"cgD"},k);mk("b",{text:String(a.getDate())},q);mk("span",{text:a.toLocaleDateString("fr-FR",{weekday:"short"}).replace(".","")},q);
    const t=mk("div",{class:"cgT"},k);
    if(c.elus.length)mk("b",{class:c.moi?"pmMoi":"",text:pmNoms(c)+(c.moi?" (vous)":"")},t);else mk("b",{class:"pmLibre",text:"À pourvoir : aucun élu"},t);
    mk("span",{class:"note",text:hm(a)+" – "+hm(b)+(c.lieu&&c.lieu!==PM_LIEU?" · "+c.lieu:"")},t);if(c.note)mk("span",{class:"note",text:c.note},t);
    if((c.rdv||[]).length){const ch=mk("div",{class:"pmCh"},t);c.rdv.forEach(r=>mk("i",{class:r.pris?"pris":"libre",text:hm(new Date(r.debut))+" "+(r.pris?"pris":"libre")},ch))}
    const go=()=>{location.hash="#/perm/"+c.id};k.onclick=go;k.onkeydown=e=>{if(e.key==="Enter")go()}});
}
/* Calendrier du mois : samedis à venir en orange tant qu'aucune permanence avec élu n'y est validée */
function pmCal(){
  if(!PM.mois)PM.mois=new Date(new Date().getFullYear(),new Date().getMonth(),1);
  const m=PM.mois,an=m.getFullYear(),mo=m.getMonth();$("pmMoisT").textContent=m.toLocaleDateString("fr-FR",{month:"long",year:"numeric"});
  const par=new Map();((PM.d&&PM.d.creneaux)||[]).forEach(c=>{const k=ymd(new Date(c.debut));if(!par.has(k))par.set(k,[]);par.get(k).push(c)});
  // seulement les samedis (demande Micha) : 2 colonnes, de la place pour les noms et les rendez-vous
  const G=$("pmGrid");G.textContent="";
  const auj=ymd(new Date()),j0=new Date(new Date().setHours(0,0,0,0));const d=new Date(an,mo,1);
  while(d.getDay()!==6)d.setDate(d.getDate()+1);
  for(;d.getMonth()===mo;d.setDate(d.getDate()+7)){const c=ymd(d),ps=par.get(c)||[],ok=ps.some(p=>p.elus.length);
    const sam=d.getDay()===6&&d>=j0&&!ok;
    const b=mk("button",{type:"button",class:(c===auj?"auj ":"")+(ok?"ok ":"")+(sam?"sam":""),"aria-pressed":String(PM.jour===c),
      "aria-label":d.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})+(ok?", permanence : "+ps.filter(p=>p.elus.length).map(pmNoms).join(", "):sam?", pas de permanence validée":"")},G);
    mk("b",{class:"n",text:"Samedi "+d.toLocaleDateString("fr-FR",{day:"numeric",month:"short"}).replace(".","")},b);
    ps.forEach(p=>{if(p.elus.length)p.elus.forEach(e=>mk("i",{class:"pmPt",text:e.nom,"aria-hidden":"true"},b));else mk("i",{class:"pmPt",text:"à pourvoir","aria-hidden":"true"},b);
      (p.rdv||[]).forEach(r=>mk("span",{class:"pmRc"+(r.pris?"":" libre"),text:(x=>x.getHours()+" h"+(x.getMinutes()?String(x.getMinutes()).padStart(2,"0"):""))(new Date(r.debut))+" "+(r.pris?(r.qui||"réservé"):"libre"),"aria-hidden":"true"},b))});
    b.onclick=()=>{PM.jour=PM.jour===c?null:c;pmRendu()}}}
$("pmPrev").onclick=()=>{PM.mois=new Date(PM.mois.getFullYear(),PM.mois.getMonth()-1,1);PM.jour=null;pmRendu()};
$("pmNext").onclick=()=>{PM.mois=new Date(PM.mois.getFullYear(),PM.mois.getMonth()+1,1);PM.jour=null;pmRendu()};
function pmDetail(c){if(c&&c.moi){const v=LS.get(".pmVus")||[];const k=c.id+"|"+c.debut;if(!v.includes(k))LS.set(".pmVus",[...v,k].slice(-100))}
  const B=$("pmDet");B.textContent="";$("pmRdvAdd").hidden=true;$("pmIcs").hidden=!c;$("pmModif").hidden=true;$("pmRdv").textContent="";
  if(!c){mk("p",{class:"note",text:PM.d?"Cette permanence n'existe plus.":"Chargement…"},B);return}
  const a=new Date(c.debut),b=new Date(c.fin),g=!!PM.d.gerer,pr=pmPeutRdv(c);
  mk("h3",{class:"pmMois",style:"margin:0",text:a.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})+" · "+hm(a)+" – "+hm(b)},B);
  if(c.lieu&&c.lieu!==PM_LIEU)mk("span",{class:"note",text:c.lieu},B);
  mk("p",{style:"margin:8px 0 0",html:c.elus.length?"<b>De permanence :</b> "+esc(pmNoms(c)):'<b class="pmLibre">À pourvoir : aucun élu</b>'},B);
  if(c.note)mk("p",{class:"note",text:c.note},B);
  $("pmModif").hidden=!g;$("pmRdvAdd").hidden=!pr||!$("pmRForm").hidden;
  const R=$("pmRdv");
  if(!(c.rdv||[]).length)mk("p",{class:"note",text:pr?"Aucun rendez-vous. Touchez « + Ajouter un rendez-vous ».":"Pas de rendez-vous prévus."},R);
  (c.rdv||[]).forEach(r=>{const x=new Date(r.debut),y=new Date(r.fin);const k=mk("div",{class:"card pmR"+(r.pris?"":" libre")},R);
    mk("span",{class:"h",text:hm(x)+" – "+hm(y)},k);const q=mk("div",{class:"q"},k);
    mk("b",{text:r.pris?(r.qui||"Réservé"):"Libre"},q);if(r.pris&&r.objet)mk("span",{class:"note",text:r.objet},q);
    if(pr){k.classList.add("edit");k.tabIndex=0;k.setAttribute("role","button");k.onclick=()=>pmROuvrir(c,r);k.onkeydown=e=>{if(e.key==="Enter")pmROuvrir(c,r)}}});
}
/* Formulaire permanence (gestionnaires) */
function pmElusRendu(sel){const E=$("pmFE"),q=$("pmFEQ").value.trim().toLowerCase();E.textContent="";
  const tous=[...(PM.d.elus||[])];sel.forEach(e=>{if(!tous.some(x=>x.email===e.email))tous.push(e)});
  tous.forEach(x=>{const lr=mk("label",{class:"chk"},E);const c=mk("input",{type:"checkbox",value:x.email},lr);c.checked=sel.some(e=>e.email===x.email);lr.append(" "+(x.nom||x.email)+(x.fonction?" · "+x.fonction:""));
    if(q&&!(x.nom+" "+(x.fonction||"")).toLowerCase().includes(q))lr.hidden=true})}
function pmOuvrir(c,jour){PM.ed=c||null;const F=$("pmForm"),d=PM.d||{};F.hidden=false;$("pmAdd").hidden=true;$("pmFMsg").hidden=true;$("pmFDel").hidden=!c;$("pmFNouv").hidden=!!c;
  $("pmVueListe").hidden=true;$("pmVueDet").hidden=true;
  $("pmFT").textContent=c?"Modifier la permanence":"Nouvelle permanence";$("pmFEQ").value="";pmElusRendu(c?c.elus:[]);
  $("pmFEQ").oninput=()=>pmElusRendu([...$("pmFE").querySelectorAll("input:checked")].map(i=>({email:i.value,nom:i.parentNode.textContent.trim()})));
  // uniquement des samedis (demande Micha) : les 12 prochains mois, sans ceux qui ont déjà une permanence
  const S=$("pmFD");S.textContent="";const pris=new Set((d.creneaux||[]).filter(x=>!c||x.id!==c.id).map(x=>ymd(new Date(x.debut))));
  const dates=[];const t=new Date();t.setHours(12,0,0,0);t.setDate(t.getDate()+((6-t.getDay()+7)%7));
  for(let k=0;k<53;k++){const v=ymd(t);if(!pris.has(v))dates.push(v);t.setDate(t.getDate()+7)}
  const cur=c?ymd(new Date(c.debut)):null;if(cur&&!dates.includes(cur))dates.unshift(cur);
  dates.forEach(v=>mk("option",{value:v,text:new Date(v+"T12:00").toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric"})},S));
  if(c){S.value=cur;$("pmFN").value=c.note||""}
  else{S.value=jour&&dates.includes(jour)?jour:dates[0]||"";$("pmFN").value=""}
  window.scrollTo(0,0)}
function pmFermer(){$("pmForm").hidden=true;PM.ed=null;if(location.hash.startsWith("#/perm"))pmRendu()}
async function pmEnvoyer(form,fn,args,ok,apres){const M=$(form==="pmForm"?"pmFMsg":"pmRMsg");M.hidden=false;M.textContent="Enregistrement…";
  document.querySelectorAll("#"+form+" button").forEach(b=>b.disabled=true);
  try{if(!LIVE)throw new Error("Démonstration : rien n'est enregistré");await rpc(fn,args);toast(ok);if(apres)apres();form==="pmForm"?pmFermer():pmRFermer();await pmCharger()}
  catch(e){M.textContent=e.code||errTxt(e)}
  finally{document.querySelectorAll("#"+form+" button").forEach(b=>b.disabled=false)}}
$("pmForm").onsubmit=ev=>{ev.preventDefault();const j=$("pmFD").value,a=new Date(j+"T"+PM_H1),b=new Date(j+"T"+PM_H2);
  if(j&&a.getDay()!==6){$("pmFMsg").hidden=false;$("pmFMsg").textContent="Une permanence se tient un samedi.";return}
  if(!j||isNaN(a)){$("pmFMsg").hidden=false;$("pmFMsg").textContent="Choisissez le jour.";return}
  const elus=[...$("pmFE").querySelectorAll("input:checked")].map(i=>i.value);
  pmEnvoyer("pmForm","portail_permanence_maj",{p_id:PM.ed?PM.ed.id:null,p_debut:a.toISOString(),p_fin:b.toISOString(),p_lieu:PM_LIEU,p_note:$("pmFN").value.trim(),p_elus:elus,p_semaines:1,p_rdv_min:0},
    PM.ed?"Permanence modifiée":"Permanence ajoutée")};
$("pmFDel").onclick=()=>{const b=$("pmFDel");if(b.dataset.sure!=="1"){b.dataset.sure="1";b.textContent="Supprimer aussi ses rendez-vous ?";setTimeout(()=>{b.dataset.sure="";b.textContent="Supprimer"},4000);return}
  b.dataset.sure="";b.textContent="Supprimer";pmEnvoyer("pmForm","portail_permanence_retirer",{p_id:PM.ed.id},"Permanence supprimée",()=>{location.hash="#/perm"})};
/* Tirage au sort (idée Micha) : parmi le maire et les adjoints, en priorité ceux qui ont le moins de permanences à venir */
const pmEstMA=x=>/maire|adjoint/i.test(x.fonction||"")&&!/conseill/i.test(x.fonction||"");
function pmTirer(n,garder){const pris=new Set(garder);const cpt=new Map();const now=Date.now();
  ((PM.d&&PM.d.creneaux)||[]).forEach(c=>{if(+new Date(c.fin)>now&&(!PM.ed||c.id!==PM.ed.id))c.elus.forEach(e=>cpt.set(e.email,(cpt.get(e.email)||0)+1))});
  const pool=(PM.d.elus||[]).filter(x=>pmEstMA(x)&&!pris.has(x.email));const out=[];
  while(out.length<n&&pool.length){const min=Math.min(...pool.map(x=>cpt.get(x.email)||0));const cand=pool.filter(x=>(cpt.get(x.email)||0)===min);
    const x=cand[Math.floor(Math.random()*cand.length)];out.push(x.email);pool.splice(pool.indexOf(x),1)}
  return out}
function pmCocher(emails){const sel=new Set(emails);$("pmFEQ").value="";pmElusRendu((PM.d.elus||[]).filter(x=>sel.has(x.email)));
  if(!emails.length)toast("Aucun maire ou adjoint trouvé : vérifiez les fonctions dans la tuile Élus")}
$("pmDuo").onclick=()=>pmCocher(pmTirer(2,[]));
$("pmComp").onclick=()=>{const deja=[...$("pmFE").querySelectorAll("input:checked")].map(i=>i.value);if(deja.length>=2){toast("Il y a déjà deux élus");return}
  const t=pmTirer(2-deja.length,deja);if(!t.length){toast("Plus personne à tirer parmi le maire et les adjoints");return}pmCocher([...deja,...t])};
$("pmFNon").onclick=pmFermer;$("pmAdd").onclick=()=>pmOuvrir(null,PM.jour);
$("pmModif").onclick=()=>{const c=(PM.d.creneaux||[]).find(x=>x.id===PM.det);if(c)pmOuvrir(c)};
/* Prévenir l'élu affecté : à l'ouverture, fenêtre « Vous êtes de permanence » pour chaque nouvelle affectation, + pastille sur la tuile */
function pmNouvelles(){const d=(PM&&PM.d)||LS.get(".perm");if(!d||!d.creneaux)return [];const vus=new Set(LS.get(".pmVus")||[]),now=Date.now();
  return d.creneaux.filter(c=>c.moi&&+new Date(c.fin)>now&&!vus.has(c.id+"|"+c.debut))}
let pmVeilleT=0;
async function pmVeille(){
  if(LIVE&&ME&&Date.now()-pmVeilleT>120000){pmVeilleT=Date.now();
    try{const r=await rpc("portail_permanences_lire",{p_depuis:null});PM.d=r;LS.set(".perm",r)}catch(e){}}
  if(location.hash.replace(/^#\/?/,"")!==""||document.querySelector(".nwOv"))return;
  tiles();const nv=pmNouvelles();if(!nv.length)return;
  const ov=mk("div",{class:"nwOv",role:"dialog","aria-modal":"true","aria-labelledby":"pmOvT"},document.body);const c=mk("div",{class:"card"},ov);
  mk("h2",{id:"pmOvT",text:"Vous êtes de permanence"},c);
  nv.forEach(p=>{const a=new Date(p.debut),b=new Date(p.fin);const autres=p.elus.filter(e=>e.email!==(ME&&ME.email)).map(e=>e.nom);
    mk("p",{style:"margin:0",html:"<b>"+esc(a.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}))+"</b>, "+hm(a)+" – "+hm(b)+" à la mairie"+(autres.length?", avec "+esc(autres.join(" et ")):"")+"."},c)});
  const B=mk("div",{class:"pmBtns"},c);
  const fermer=()=>{ov.remove();LS.set(".pmVus",[...(LS.get(".pmVus")||[]),...nv.map(p=>p.id+"|"+p.debut)].slice(-100));tiles()};
  const ag=mk("button",{class:"btn primary",type:"button",text:"Ajouter à mon agenda"},B);ag.onclick=()=>{pmIcs(nv,nv.length>1?"mes-permanences.ics":"permanence-"+ymd(new Date(nv[0].debut))+".ics");fermer()};
  const ok=mk("button",{class:"btn",type:"button",text:"Compris"},B);ok.onclick=fermer;
  const vo=mk("button",{class:"btn",type:"button",text:"Voir"},B);vo.onclick=()=>{fermer();location.hash="#/perm/"+nv[0].id};
  ov.onclick=e=>{if(e.target===ov)fermer()};setTimeout(()=>ok.focus(),50)}
$("pmPasse").onclick=()=>{PM.passe=!PM.passe;pmCharger()};
/* Formulaire rendez-vous (gestionnaires + élus de la permanence) */
function pmROuvrir(c,r){PM.red={c,r:r||null};const F=$("pmRForm");F.hidden=false;$("pmRdvAdd").hidden=true;$("pmRMsg").hidden=true;$("pmRDel").hidden=!r;
  $("pmRT").textContent=r?"Rendez-vous":"Nouveau rendez-vous";
  const l=(c.rdv||[]).slice(-1)[0],a=r?new Date(r.debut):l&&+new Date(l.fin)<+new Date(c.fin)?new Date(l.fin):new Date(c.debut),src=r||l,dur=src?Math.round((new Date(src.fin)-new Date(src.debut))/6e4):30;
  $("pmRH1").value=hhmm(a);const S=$("pmRDur");if(![...S.options].some(o=>+o.value===dur))mk("option",{value:String(dur),text:dur+" min"},S);S.value=String(dur);$("pmRQ").value=r&&r.qui||"";$("pmRO").value=r&&r.objet||"";
  F.scrollIntoView({behavior:"smooth",block:"start"});setTimeout(()=>$("pmRQ").focus(),300)}
function pmRFermer(){$("pmRForm").hidden=true;const c=PM.red&&PM.red.c;PM.red=null;$("pmRdvAdd").hidden=!(c&&pmPeutRdv(c))}
$("pmRForm").onsubmit=ev=>{ev.preventDefault();const {c,r}=PM.red,j=ymd(new Date(c.debut)),a=new Date(j+"T"+$("pmRH1").value),b=new Date(+a+(+$("pmRDur").value||30)*6e4);
  if(isNaN(a)){$("pmRMsg").hidden=false;$("pmRMsg").textContent="Choisissez l'heure.";return}
  const qui=$("pmRQ").value.trim();
  pmEnvoyer("pmRForm","portail_rdv_maj",{p_perm:c.id,p_id:r?r.id:null,p_debut:a.toISOString(),p_fin:b.toISOString(),p_qui:qui,p_objet:$("pmRO").value.trim(),p_suppr:false},
    !r?"Rendez-vous ajouté":qui?"Rendez-vous enregistré":"Rendez-vous libéré")};
$("pmRDel").onclick=()=>{const b=$("pmRDel");if(b.dataset.sure!=="1"){b.dataset.sure="1";b.textContent="Confirmer la suppression ?";setTimeout(()=>{b.dataset.sure="";b.textContent="Supprimer"},4000);return}
  b.dataset.sure="";b.textContent="Supprimer";pmEnvoyer("pmRForm","portail_rdv_maj",{p_perm:PM.red.c.id,p_id:PM.red.r.id,p_debut:null,p_fin:null,p_qui:null,p_objet:null,p_suppr:true},"Rendez-vous supprimé")};
$("pmRNon").onclick=pmRFermer;$("pmRdvAdd").onclick=()=>{const c=(PM.d.creneaux||[]).find(x=>x.id===PM.det);if(c)pmROuvrir(c,null)};
/* Ajouter à mon agenda : fichier .ics que le téléphone propose d'ouvrir dans son agenda */
const icsEsc=t=>String(t||"").replace(/\\/g,"\\\\").replace(/([,;])/g,"\\$1").replace(/\r?\n/g,"\\n");
const icsUtc=d=>new Date(d).toISOString().replace(/[-:]/g,"").replace(/\.\d{3}/,"");
function icsPli(l){const o=[];let s=l;while(s.length>73){o.push(s.slice(0,73));s=" "+s.slice(73)}o.push(s);return o.join("\r\n")}
function pmIcs(liste,nom){
  const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Eluminati//Cepet//FR","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
  liste.forEach(c=>{const desc=["Élus de permanence : "+(pmNoms(c)||"à pourvoir")];if(c.note)desc.push(c.note);
    (c.rdv||[]).forEach(r=>desc.push(hm(new Date(r.debut))+" – "+hm(new Date(r.fin))+" : "+(r.pris?(r.qui||"réservé")+(r.objet?" ("+r.objet+")":""):"libre")));
    L.push("BEGIN:VEVENT","UID:permanence-"+c.id+"@eluminati","DTSTAMP:"+icsUtc(new Date()),"DTSTART:"+icsUtc(c.debut),"DTEND:"+icsUtc(c.fin),
      "SUMMARY:"+icsEsc("Permanence d'élus"+(c.lieu?" – "+c.lieu:"")),c.lieu?"LOCATION:"+icsEsc(c.lieu):"","DESCRIPTION:"+icsEsc(desc.join("\n")),
      "BEGIN:VALARM","ACTION:DISPLAY","DESCRIPTION:Permanence d'élus","TRIGGER:-PT1H","END:VALARM","END:VEVENT")});
  L.push("END:VCALENDAR");const txt=L.filter(Boolean).map(icsPli).join("\r\n");
  // iPhone / iPad : Safari ouvre directement « Ajouter au calendrier » sur un lien data: ; ailleurs, fichier téléchargé à ouvrir
  if(/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1)){location.href="data:text/calendar;charset=utf-8,"+encodeURIComponent(txt);return}
  const u=URL.createObjectURL(new Blob([txt],{type:"text/calendar;charset=utf-8"})),a=mk("a",{href:u,download:nom},document.body);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);
  toast("Ouvrez le fichier pour l'ajouter à votre agenda")}
$("pmIcs").onclick=()=>{const c=(PM.d.creneaux||[]).find(x=>x.id===PM.det);if(c)pmIcs([c],"permanence-"+ymd(new Date(c.debut))+".ics")};
$("pmIcsTout").onclick=()=>{const l=(PM.d.creneaux||[]).filter(c=>c.moi&&+new Date(c.fin)>Date.now());if(l.length)pmIcs(l,"mes-permanences.ics")};
