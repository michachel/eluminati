/* Élu'minati · js/objectifs.js : Mes objectifs (Deck).
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* Mes objectifs : cartes Deck attribuées à l'élu */
let DK=null,dkCharge=false;
async function renderDeck(load){
  $("dkOpen").href=D.cloud.url.replace(/\/+$/,"")+"/index.php/apps/deck/";
  const L=$("dkList"),none=$("dkNone");
  if(load){if(!DK){L.textContent="";none.hidden=false;none.textContent="Chargement de vos cartes…"}
    try{DK=(await ncCall("deck")).cartes||[];LS.set(".deck",DK);dkCharge=true;setTimeout(()=>{dkCharge=false},60000)}
    catch(e){if(e.code==="NON_LIE"){ncCache();location.replace("#/cloud");toast("Reliez d'abord votre Nextcloud");return}DK=DK||LS.get(".deck");toast(e.message)}}
  if(!location.hash.startsWith("#/deck"))return;
  L.textContent="";const list=DK||[]; /* 3.17.1 (Micha) : plus de filtre À faire / Tout ; cartes faites (case « terminé » de Deck) repliées en bas de chaque tableau */const today=new Date().toISOString().slice(0,10);
  none.hidden=list.length>0;none.textContent=DK?"Aucune carte ne vous est attribuée dans Deck.":"Impossible de lire Deck pour le moment.";
  // un bloc repliable par espace (tableau Deck), ouvert/fermé mémorisé
  const tabs=new Map();list.forEach(c=>{if(!tabs.has(c.tableau))tabs.set(c.tableau,[]);tabs.get(c.tableau).push(c)});
  const ouv=LS.get(".dkOuv")||{};
  [...tabs.keys()].sort((a,b)=>a.localeCompare(b,"fr")).forEach(tb=>{const cs=tabs.get(tb);
    const det=mk("details",{class:"dkTab"},L);det.open=ouv[tb]!==undefined?ouv[tb]:tabs.size===1;
    det.ontoggle=()=>{const o=LS.get(".dkOuv")||{};o[tb]=det.open;LS.set(".dkOuv",o)};
    const sm=mk("summary",{},det);if(/^[0-9a-f]{6}$/i.test(cs[0].couleur))sm.style.setProperty("--dkc","#"+cs[0].couleur);
    mk("b",{text:tb},sm);const af=cs.filter(c=>!c.fait).length,rt=cs.filter(c=>!c.fait&&c.echeance&&c.echeance.slice(0,10)<today).length;
    const bd=mk("span",{class:"dkBadges"},sm);mk("span",{class:"dkN",text:af+" à faire"},bd);if(rt)mk("span",{class:"dkN retard",text:rt+" en retard"},bd);
    const box=mk("div",{class:"dkCs"},det);if(!af)mk("p",{class:"note",text:"Tout est fait, bravo ! 🎉"},box);
    const faites=cs.filter(c=>c.fait);let boxF=null;if(faites.length){const df=mk("details",{class:"dkFaites"},det);mk("summary",{text:"✓ "+faites.length+" terminée"+(faites.length>1?"s":"")},df);boxF=mk("div",{class:"dkCs"},df)}
    cs.filter(c=>!c.fait).concat(faites).forEach(c=>{
    const a=mk("a",{class:"card dk"+(c.fait?" fait":""),href:"#/deck/"+c.id},c.fait?boxF:box);if(/^[0-9a-f]{6}$/i.test(c.couleur))a.style.setProperty("--dkc","#"+c.couleur);
    mk("b",{text:c.titre},a);const m=mk("div",{class:"dkMeta"},a);mk("span",{text:c.colonne},m);
    if(c.echeance){const d=c.echeance.slice(0,10);mk("span",{class:!c.fait&&d<today?"retard":"",text:"📅 "+new Date(c.echeance).toLocaleDateString("fr-FR",{day:"numeric",month:"short"})},m)}
    if(c.fait)mk("span",{text:"✓ Fait"},m);(c.etiquettes||[]).forEach(t=>mk("span",{text:t},m));
    if(c.description){const d=c.description.replace(/[#*_`>\[\]]/g,"").trim();mk("div",{class:"dkD",text:d.length>120?d.slice(0,120)+"…":d},a)}
    if(c.commentaires||c.pieces){const x=mk("div",{class:"dkMeta"},a);if(c.commentaires)mk("span",{text:"💬 "+c.commentaires},x);if(c.pieces)mk("span",{text:"📎 "+c.pieces},x)}})});
}
/* Une carte Deck en entier, avec un bouton pour la modifier dans Nextcloud */
async function dkCarte(id){
  const B=$("dkcBody");B.textContent="";
  if(!DK){DK=LS.get(".deck");if(!DK){B.textContent="Chargement…";await renderDeck(true);DK=DK||[]}}
  const c=(DK||[]).find(x=>String(x.id)===String(id));if(!c){B.textContent="Carte introuvable. Elle a peut-être été supprimée ou ne vous est plus attribuée.";$("dkcGo").hidden=true;return}
  $("dkcGo").hidden=false;$("dkcGo").href=c.lien;
  const h=mk("div",{class:"card dkFull"},B);if(/^[0-9a-f]{6}$/i.test(c.couleur))h.style.setProperty("--dkc","#"+c.couleur);
  mk("small",{class:"dkFil",text:c.tableau+"  ›  "+c.colonne},h);mk("h2",{class:"dkTitre"+(c.fait?" fait":""),text:c.titre},h);
  const m=mk("div",{class:"dkMeta"},h);const today=new Date().toISOString().slice(0,10);
  if(c.fait)mk("span",{text:"✓ Fait"},m);
  if(c.echeance){const d=c.echeance.slice(0,10);mk("span",{class:!c.fait&&d<today?"retard":"",text:"📅 À faire pour le "+new Date(c.echeance).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})},m)}
  (c.labels||(c.etiquettes||[]).map(t=>({t}))).forEach(l=>{const e=mk("span",{text:l.t},m);if(/^[0-9a-f]{6}$/i.test(l.c||"")){e.style.background="#"+l.c;e.style.color="#fff"}});
  if((c.personnes||[]).length)mk("p",{class:"note",text:"👥 "+c.personnes.join(", ")},h);
  const d=mk("div",{class:"fBody dkDesc"},h);
  if(c.description)mdBlocs(c.description,d,(src,alt,parent)=>{if(/^https:\/\//i.test(src))mk("img",{src,alt:alt||"",class:"fImg",loading:"lazy"},parent);else mk("em",{class:"note",text:"(image visible dans Nextcloud)"},parent)});
  else mk("p",{class:"note",text:"Pas de description."},d);
  const x=[];if(c.commentaires)x.push(c.commentaires+" commentaire"+(c.commentaires>1?"s":""));if(c.pieces)x.push(c.pieces+" pièce"+(c.pieces>1?"s":"")+" jointe"+(c.pieces>1?"s":""));
  if(x.length)mk("p",{class:"note",text:x.join(" · ")+" : à voir dans Nextcloud."},h);
  if(c.modifie)mk("p",{class:"note",text:"Modifiée le "+new Date(c.modifie).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"})},h);
}
