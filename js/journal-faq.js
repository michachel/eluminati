/* Élu'minati · js/journal-faq.js : Journal et FAQ simple.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* ---------- Journal global (3.15, admins globaux) ---------- */
const JN={f:"",d:null};
const JN_APPS={permanences:["Permanences","#9a5b13"],elus:["Élus","#8a3b5c"],salle:["Salle des fêtes","#7a4fb5"],flyers:["Flyers","#16795a"],annuaire:["Annuaire","#2f6f4e"],affichage:["Affichage","#0b7285"],battues:["Battues","#8a4b00"],reglages:["Réglages","#5e6b63"]};
async function renderJournal(){
  const S=$("jnSeg");S.textContent="";[["","Tout"],...Object.entries(JN_APPS).map(([k,v])=>[k,v[0]])].forEach(([k,t])=>{const b=mk("button",{type:"button",text:t,"aria-pressed":String(JN.f===k)},S);b.onclick=()=>{location.replace("#/journal"+(k?"/"+k:""))}});
  const L=$("jnL");if(!JN.d)L.textContent="Chargement…";
  try{JN.d=LIVE?await rpc("portail_journal_lire",{p_appli:null}):[{le:new Date().toISOString(),appli:"permanences",par:"Démo",samedi:ymd(new Date()),action:"Permanence créée",detail:"élus : Bruno G."},{le:new Date(Date.now()-36e5).toISOString(),appli:"elus",par:"Démo",action:"Fiche modifiée",detail:"Bruno G. · rôles : aucun → permanences"}]}
  catch(e){L.textContent="Journal illisible : "+errTxt(e);return}
  if(!location.hash.startsWith("#/journal"))return;L.textContent="";
  const l=JN.d.filter(x=>!JN.f||x.appli===JN.f);if(!l.length){mk("p",{class:"note",text:"Rien pour l'instant."},L);return}
  let jour="";l.forEach(x=>{const d=new Date(x.le),j=d.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});if(j!==jour){jour=j;mk("h3",{class:"jnJ",text:j},L)}
    const a=JN_APPS[x.appli]||[x.appli,"#5e6b63"];const c=mk("div",{class:"card jnL"},L);c.style.setProperty("--jc",a[1]);
    const t=mk("div",{class:"t"},c);mk("span",{text:hm(d)},t);mk("i",{text:a[0]},t);mk("span",{text:"· "+(x.par||"système")},t);
    mk("b",{text:x.action+(x.samedi?" · samedi "+new Date(x.samedi+"T12:00").toLocaleDateString("fr-FR",{day:"numeric",month:"long"}):"")},c);if(x.detail)mk("span",{class:"d",text:x.detail},c)})}

/* FAQ */
function renderFaq(){
  const q=$("faqQ").value.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
  const L=$("faqList");L.textContent="";let n=0;
  D.faq.forEach(f=>{const hay=(f.q+" "+f.a+" "+(f.tag||"")).toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");if(q&&!hay.includes(q))return;n++;
    const d=mk("details",{class:"q"},L);const s=mk("summary",{},d);mk("span",{text:f.q},s);if(f.tag)mk("span",{class:"tag",text:f.tag},s);mk("div",{class:"a",text:f.a},d)});
  $("faqNone").hidden=n>0;
}
$("faqQ").oninput=renderFaq;
$("cpMail").onclick=async()=>{try{await navigator.clipboard.writeText($("myMail").textContent);toast("Adresse copiée")}catch(e){toast("Copie impossible")}};
