/* Élu'minati · js/accueil.js : Accueil : tuiles, dossiers, ordre des tuiles, navigation entre les pages.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* ---------- Agenda : accepte le code <iframe>, un lien /p/ ou /embed/ ---------- */
function calEmbedUrl(raw){
  let s=String(raw||"").trim();if(!s)return "";
  const m=s.match(/src=["']([^"']+)["']/i);if(m)s=m[1];
  try{const u=new URL(s);if(u.protocol!=="https:")return "";u.pathname=u.pathname.replace("/apps/calendar/p/","/apps/calendar/embed/");return u.href}catch(e){return ""}
}

/* ---------- Icônes ---------- */
const I={
 battue:'<path d="M12 2l-5 7h3l-4 6h5v7h2v-7h5l-4-6h3z"/>',
 flyers:'<path d="M3 11l18-8-8 18-2-8-8-2z"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
 cloud:'<path d="M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z"/>',
 cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 hall:'<path d="M3 21V10l9-6 9 6v11"/><path d="M9 21v-6h6v6"/>',
 faq:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01"/>',
 sig:'<path d="M3 17c3-4 5-9 7-9s-1 9 2 9 3-4 5-4 2 2 4 2"/><path d="M3 21h18"/>',
 users:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.6c2.6.2 4.6 1.9 5.3 4.9"/>',
 book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 21.5V4.5"/><circle cx="12" cy="8.5" r="2.2"/><path d="M8.5 14.5c.6-2 2-3 3.5-3s2.9 1 3.5 3"/>',
 phone:'<path d="M5 3h4l2 5-2.5 1.5a11 11 0 0 0 6 6L16 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2"/>',
 affiche:'<rect x="4" y="3" width="16" height="12" rx="1.5"/><path d="M8 15v6M16 15v6M8 7h8M8 10.5h5"/>',
 news:'<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
 aide:'<path d="M4 19.5V5a2 2 0 0 1 2-2h12v15H6a2 2 0 0 0-2 2z"/><path d="M6 18h12v3H6a2 2 0 0 1 0-3z"/><path d="M10 8.5a2 2 0 1 1 2.8 1.8c-.5.2-.8.7-.8 1.2v.5M12 14.5v.01"/>',
 deck:'<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
 globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
 appli:'<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M10.5 18.5h3M9 7h6M9 10.5h6M9 14h3"/>',
 ecran:'<rect x="2.5" y="4" width="19" height="11" rx="1.5"/><path d="M6 8h.01M9 8h.01M12 8h.01M15 8h.01M18 8h.01M6 11h.01M9 11h.01M12 11h.01M12 15v6M8 21h8"/>',
 crayon:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
 journal:'<path d="M5 3h11l3 3v15H5z"/><path d="M9 9h6M9 13h6M9 17h4"/><circle cx="17.5" cy="17.5" r="3.5" fill="none"/><path d="M17.5 16v1.6l1 .8"/>',
 perm:'<circle cx="9" cy="7.5" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5 1.2 0 2.3.3 3.3.8"/><circle cx="17.5" cy="16.5" r="4.5"/><path d="M17.5 14.3v2.4l1.6 1"/>',
 admin:'<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
 dossier:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
 link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>'
};
const svg=p=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>';
const EXT='<svg class="ext" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>';

/* ---------- Accueil ---------- */
function tiles(){
  const t=[
    LIVE?{id:"flyers",href:"flyers/",title:"Flyers",live:!!FLY,desc:FLY?"« "+(FLY.name||"Campagne")+" » en cours":(aRole("flyers")?"Gérer les campagnes":FLYN?"Pas de campagne en cours · voir les anciennes":"Pas de campagne en cours"),off:!FLY&&!FLYN&&!aRole("flyers"),ic:I.flyers,c:"#16795a"}
        :{id:"flyers",title:"Flyers",desc:D.flyers.url?D.flyers.name:"Pas de campagne en cours",ic:I.flyers,c:"#16795a"},
    {id:"mail",title:"Mes mails",desc:"Webmail OVH",ic:I.mail,c:"#c0532b",ext:1},
    {id:"cloud",title:"Nextcloud",desc:ncActif()?(NC.lie?"Relié · documents":"À relier · documents"):"Documents partagés",ic:I.cloud,c:"#1b6fae",ext:1},
    {id:"annuaire",title:"Annuaire",desc:"Élus, services, contacts",ic:I.book,c:"#2f6f4e"},
    {id:"perm",title:"Permanences",desc:pmResume(),ic:I.perm,c:"#9a5b13",nouveau:pmNouvelles().length>0},
    {id:"faq",title:"FAQ",desc:"Questions fréquentes",ic:I.faq,c:"#a07a12"},
    {id:"sig",title:"Signature",desc:"Pour vos mails",ic:I.sig,c:"#4b6358"}
  ];
  if(ncActif()&&(D.aides||{}).dossier){const f=t.findIndex(x=>x.id==="faq");if(f>-1)t.splice(f,1,{id:NC.lie?"aides":"faq",k:"faq",title:"FAQ",desc:"Comment fait-on… ?",ic:I.faq,c:"#a07a12"})}
  if(ncActif()&&(D.affichage||{}).fichier)t.splice(5,0,{id:"affichage",title:"Affichage sur Cépet",desc:NC.lie?"Panneaux et affiches":"Relier Nextcloud d'abord",ic:I.affiche,c:"#0b7285",nc:1,need:1});
  if(ncActif()&&(D.battues||{}).fichier)t.splice(5,0,{id:"battues",title:"Battues",desc:NC.lie?batResume():"Relier Nextcloud d'abord",ic:I.battue,c:"#8a4b00",nc:1,need:1,nouveau:NC.lie&&batAujourdhui()});
  if(ncActif())t.splice(5,0,{id:"deck",title:"Mes objectifs",desc:NC.lie?"Mes cartes Deck":"Relier Nextcloud d'abord",ic:I.deck,c:"#b5446e",nc:1});
  t.push({id:"journal",title:"Journal",desc:"Qui a fait quoi",ic:I.journal,c:"#475467"});
  if(isAdmin())t.push({id:"adm",title:"Administration",desc:"Élus, liens, agendas, FAQ…",ic:I.admin,c:"#8a3b5c",mini:admTuiles().map(x=>({ic:x.ic,c:x.c}))});
  // une tuile par agenda réglé (sauf congés/agents, outil à venir) ; la salle des fêtes garde son icône
  D.cals.map((c,i)=>[c,i]).filter(([c])=>(c.url||!LIVE)&&!/cong|agent/i.test(c.name||"")).forEach(([c,i],k)=>{const salle=/salle/i.test(c.name||"");
    t.splice(1+k,0,{id:"agenda/"+i,title:c.name||"Agenda",desc:salle?"Réservations":"Agenda",ic:salle?I.hall:I.cal,c:salle?"#7a4fb5":"#0f7a8a",nc:1})});
  // 3.17 (demande Micha) : site, IntraMuros et panneau regroupés dans une tuile dossier « Backoffice » qui montre leurs icônes
  {const bo=outilsTuiles();if(bo.length){const f=t.findIndex(x=>x.id==="sig");
    t.splice(f<0?t.length:f,0,{id:"backoffice",title:"Backoffice",desc:bo.map(x=>x.court).join(", "),ic:I.dossier,c:"#0e69bd",mini:bo})}}
  t.forEach(x=>{if(!x.k)x.k=x.id});
  // 3.19.2 (demande Micha) : Mes mails et Nextcloud juste après la FAQ (ordre par défaut ; un ordre enregistré sur l'appareil reste prioritaire)
  {const mv=t.filter(x=>x.k==="mail"||x.k==="cloud");if(mv.length){mv.forEach(x=>t.splice(t.indexOf(x),1));const f=t.findIndex(x=>x.k==="faq");t.splice(f<0?t.length:f+1,0,...mv)}}
  if(ncActif()&&!NC.lie)t.forEach(x=>{if(x.need){x.desc="🔒 Relier Nextcloud d'abord";x.lock=1;x.id="cloud"}});
  if(ncBloque())t.forEach(x=>{if(x.nc){x.desc="🔒 Relier Nextcloud d'abord";x.lock=1;x.id="cloud"}});
  const vu=LS.get(".vuNews"),neuf=(window.NOUVEAUTES||[])[0];
  D.links.forEach((l,i)=>{if(l.url)t.push({id:"link/"+i,title:l.name||"Lien",desc:l.desc||"",ic:I.link,c:"#5e6b63",ext:1})});
  if(neuf)t.push({id:"news",title:"Nouveautés",desc:vu===neuf.v?"Version "+(window.APP_VERSION||neuf.v):"Nouveau : "+neuf.titre,ic:I.news,c:"#c2410c",nouveau:vu!==neuf.v});
  const o=ordreAppliquer(t);ORDRE_VU=o.map(x=>x.k);
  const g=$("tiles");g.textContent="";g.classList.toggle("ordre",ORDRE_MODE);
  o.forEach((x,i)=>{const a=ORDRE_MODE?mk("div",{class:"tile"+(x.lock?" lock":"")},g):x.off?mk("div",{class:"tile off","aria-disabled":"true"},g):mk("a",{class:"tile"+(x.live?" live":"")+(x.lock?" lock":""),href:x.href||"#/"+x.id},g);a.style.setProperty("--c",x.c);
    a.innerHTML=(ORDRE_MODE?'':x.live?'<em class="badge"><i></i>En cours</em>':x.nouveau?'<em class="badge"><i></i>Nouveau</em>':'')+tuileIc(x)+'<b>'+esc(x.title)+'</b><span>'+esc(x.desc)+'</span>'+(x.ext&&!ORDRE_MODE?EXT:"");
    if(ORDRE_MODE)a.dataset.k=x.k});
  ordreBarre();if(ORDRE_MODE)ordreGlisser(g);
  renderEvts(); // la grande tuile « Prochain événement » est remise à chaque redessin (sinon un redessin tardif l'effaçait)
}
function tuileIc(x){return x.mini?'<div class="ic mini'+(x.mini.length>3?' serre':'')+'">'+x.mini.map(m=>'<i style="--m:'+m.c+'">'+svg(m.ic)+'</i>').join("")+'</div>':'<div class="ic">'+svg(x.ic)+'</div>'}
/* Tuiles du Backoffice : une par outil réglé (ou à régler, pour un admin) */
function outilsTuiles(){return Object.keys(OUTILS).map(id=>{const v=outilVisible(id);if(!v)return null;const o=OUTILS[id];
  return {id:"outil/"+id,title:o.titre,court:o.court,desc:v.length?o.desc:"À régler (admin)",ic:I[o.ic],c:o.c}}).filter(Boolean)}
/* Rubriques de la tuile Administration */
const ADM={liens:["Nextcloud et liens","Webmail, Nextcloud, PDF, aides, affichage, battues","cloud","#1b6fae"],agendas:["Agendas","Salle des fêtes…","cal","#7a4fb5"],
  faq:["Questions de la FAQ","Questions de secours","faq","#a07a12"],outils:["Adresses du Backoffice","Site, IntraMuros, panneau","globe","#0e69bd"],tuiles:["Tuiles en plus","Liens ajoutés à l'accueil","link","#5e6b63"]};
function admTuiles(){return [...(LIVE?[{id:"users",title:"Élus",desc:"Accès, codes, rôles, groupe",ic:I.users,c:"#8a3b5c"}]:[]),
  ...Object.entries(ADM).map(([k,a])=>({id:"adm/"+k,title:a[0],desc:a[1],ic:I[a[2]],c:a[3]}))]}
function dossier(txt,l){$("dosTxt").textContent=txt;const g=$("dosTiles");g.textContent="";
  l.forEach(x=>{const a=mk("a",{class:"tile",href:"#/"+x.id},g);a.style.setProperty("--c",x.c);a.innerHTML=tuileIc(x)+'<b>'+esc(x.title)+'</b><span>'+esc(x.desc)+'</span>'})}
/* Glisser au doigt : appui long (0,25 s) pour prendre la tuile, on la promène, on lâche. À la souris : on tire directement. */
function ordreGlisser(g){
  let prise=null,t0=null,x0=0,y0=0,auto=0,px=0,py=0;
  const lacher=()=>{clearTimeout(t0);t0=null;cancelAnimationFrame(auto);auto=0;if(!prise)return;prise.classList.remove("prise");prise=null;
    LS.set(".ordre",[...g.querySelectorAll(".tile[data-k]")].map(e=>e.dataset.k));tiles();try{navigator.vibrate&&navigator.vibrate(10)}catch(e){}};
  const prendre=el=>{prise=el;el.classList.add("prise");try{navigator.vibrate&&navigator.vibrate(25)}catch(e){}defiler()};
  const placer=(cx,cy)=>{const sous=document.elementFromPoint(cx,cy)?.closest(".tile[data-k]");if(!sous||sous===prise||sous.parentNode!==g)return;
    const r=sous.getBoundingClientRect(),tiles=[...g.querySelectorAll(".tile[data-k]")],ip=tiles.indexOf(prise),is=tiles.indexOf(sous);
    const apres=is>ip?(cy>r.top+r.height*.25||cx>r.left+r.width*.25):false;g.insertBefore(prise,apres?sous.nextSibling:sous)};
  const defiler=()=>{if(!prise)return;const h=innerHeight,m=70;const v=py<m?-(m-py)/4:py>h-m?(py-(h-m))/4:0;if(v){scrollBy(0,v);placer(px,py)}auto=requestAnimationFrame(defiler)};
  g.querySelectorAll(".tile[data-k]").forEach(el=>{
    el.addEventListener("pointerdown",e=>{if(e.target.closest("button")||prise)return;x0=px=e.clientX;y0=py=e.clientY;
      if(e.pointerType==="mouse"){t0=-1;return}t0=setTimeout(()=>{t0=null;prendre(el)},250)});
    el.addEventListener("pointermove",e=>{px=e.clientX;py=e.clientY;
      if(!prise&&t0===-1&&Math.hypot(px-x0,py-y0)>6){t0=null;prendre(el);try{el.setPointerCapture(e.pointerId)}catch(_){}}
      if(!prise&&t0&&t0!==-1&&Math.hypot(px-x0,py-y0)>10){clearTimeout(t0);t0=null} // le doigt bouge vite : c'est un défilement
      if(prise)placer(px,py)});
    el.addEventListener("pointerup",lacher);el.addEventListener("pointercancel",()=>{if(!prise){clearTimeout(t0);t0=null}}); // doigt pris : on attend touchend
    el.addEventListener("touchmove",e=>{if(prise){e.preventDefault();const t=e.touches[0];px=t.clientX;py=t.clientY;placer(px,py)}},{passive:false});
    el.addEventListener("touchend",lacher);
    el.addEventListener("contextmenu",e=>e.preventDefault())});
  if(!g.dataset.souris){g.dataset.souris=1;addEventListener("pointerup",()=>{if(t0===-1)t0=null})}
}
/* Ordre des tuiles : propre à chaque appareil (localStorage seulement). Une tuile nouvelle garde sa place par défaut. */
let ORDRE_MODE=false,ORDRE_VU=[];
function ordreAppliquer(t){const sv=LS.get(".ordre");if(!Array.isArray(sv)||!sv.length)return t;
  const pos=new Map(sv.map((k,i)=>[k,i]));const connus=t.filter(x=>pos.has(x.k)).sort((a,b)=>pos.get(a.k)-pos.get(b.k));
  const out=[...connus];t.forEach((x,i)=>{if(!pos.has(x.k))out.splice(Math.min(i,out.length),0,x)});return out}
function ordreBarre(){const B=$("ordreBar");if(!B)return;B.textContent="";
  if(!ORDRE_MODE){const b=mk("button",{type:"button",class:"btn mini",text:"⇅ Réorganiser les tuiles"},B);b.onclick=()=>{ORDRE_MODE=true;tiles();toast("Gardez le doigt appuyé sur une tuile puis faites-la glisser")};return}
  const ok=mk("button",{type:"button",class:"btn mini primary",text:"Terminé"},B);ok.onclick=()=>{ORDRE_MODE=false;tiles();toast("Ordre enregistré sur cet appareil")};
  const rz=mk("button",{type:"button",class:"btn mini",text:"Ordre par défaut"},B);rz.onclick=()=>{LS.set(".ordre",null);tiles();toast("Ordre par défaut remis")}}

/* ---------- Vues ---------- */
const VIEWS=["first","evt","outil","dossier","adm","login","users","home","flyers","mail","cloud","agenda","deck","dkcard","aides","fiche","news","affichage","battues","annuaire","perm","journal","faq","sig","link","set"];
function show(v,title){VIEWS.forEach(n=>$("v-"+n).hidden=n!==v);$("back").hidden=v==="home";$("hlogo").hidden=v!=="home";$("gear").hidden=v==="set";
  $("htitle").textContent=title||"Élu'minati";$("hsub").textContent="Les élus de Cépet";window.scrollTo(0,0)}

function route(){
  const p=(location.hash.replace(/^#\/?/,"")||"home").split("/");
  const v=p[0];
  if(!session()){show("login","Élu'minati");$("gear").hidden=true;$("back").hidden=true;$("hlogo").hidden=false;lienAff();return}
  // 3.16 (décision Micha) : avec le code, l'élu utilise l'appli 3 jours ; l'écran « Relier mon Nextcloud » est proposé, pas imposé
  if(LIVE&&ACCES==="code"&&v==="first"){show("first","Élu'minati");$("gear").hidden=true;$("back").hidden=true;$("hlogo").hidden=false;$("frNom").textContent=" "+((ME.nom||"").split(" ")[0]||"");
    $("frExp").textContent=CODE_EXP?"Votre code reste valable jusqu'au "+new Date(CODE_EXP).toLocaleString("fr-FR",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"})+".":"";lienAff();return}
  if(v==="flyers"){show("flyers","Flyers");$("flyAdmin").hidden=!(LIVE&&aRole("flyers"));const ok=!!D.flyers.url;$("flyGo").hidden=!ok;$("flyGo").parentElement.hidden=!ok&&!(LIVE&&aRole("flyers"));$("flyNone").hidden=ok;
    if(ok){$("flyCamp").textContent=D.flyers.name||"Campagne en cours";$("flyGo").href=D.flyers.url}}
  else if(v==="mail"){show("mail","Mes mails");$("mailGo").href=D.mail.url;
    const adr=(LIVE&&ME?ME.email:D.profile.mail)||"votre adresse @cepet.fr";$("myMail").textContent=adr;document.querySelectorAll("#v-mail .mm").forEach(e=>e.textContent=adr);
    const srv=(D.mail.server||"").trim()||"ex4.mail.ovh.net";document.querySelectorAll("#v-mail .srvq").forEach(e=>e.textContent=srv?"Si on vous demande un serveur : "+srv+" (nom d'utilisateur = votre adresse complète, domaine vide).":"Si on vous demande un serveur : demandez-le à la mairie.");
    {const m=$("manual");m.textContent="";mk("p",{class:"note",text:"Nom d'utilisateur : votre adresse complète. Mot de passe : celui du webmail."},m);
      const t=mk("table",{class:"mtab"},m);[["Exchange (conseillé)",srv+" · domaine vide · SSL"],["IMAP (entrant)",srv+" · port 993 · SSL"],["POP (entrant)",srv+" · port 995 · SSL"],["SMTP (sortant)",srv+" · port 587 · TLS (STARTTLS)"]].forEach(([a,b])=>{const r=mk("tr",{},t);mk("th",{text:a},r);mk("td",{text:b},r)})}}
  else if((v==="agenda"||v==="deck")&&ncBloque()){location.replace("#/cloud");return}
  else if(v==="affichage"){if(!ncActif()){location.hash="#/";return}if(!NC.lie){location.replace("#/cloud");return}show("affichage","Affichage sur Cépet");affI=-1;affGrille(false);if(!AFF)AFF=LS.get(".affichage");if(AFF)renderAffichage("vite");chargerAffichage()}
  else if(v==="battues"){if(!ncActif()||!(D.battues||{}).fichier){location.hash="#/";return}if(!NC.lie){location.replace("#/cloud");return}show("battues","Battues");batFermer();if(!BAT)BAT=LS.get(".battues");if(BAT)batRendu();batCharger()}
  else if(v==="news"){show("news","Nouveautés");renderNews()}
  else if(v==="fiche"){if(!NC.lie){location.replace("#/cloud");return}const t=decodeURIComponent(p.slice(1).join("/"));show("fiche","Aide");if(!AD)AD=LS.get(".aides");renderFiche(t)}
  else if(v==="aides"){if(!ncActif()){location.hash="#/";return}if(!NC.lie){location.replace("#/faq");return}show("aides","FAQ");renderAides(true)}
  else if(v==="deck"&&p[1]){if(!ncActif()){location.hash="#/";return}show("dkcard","Mes objectifs");dkCarte(p[1])}
  else if(v==="deck"){if(!ncActif()){location.hash="#/";return}show("deck","Mes objectifs");renderDeck(!DK||!dkCharge)}
  else if(v==="cloud"){show("cloud","Nextcloud");ncRender();ncRelire();$("cloudGo").href=D.cloud.url;$("cloudHost").textContent=D.cloud.url.replace(/^https?:\/\//,"")}
  else if(v==="agenda"){const i=Math.min(+p[1]||0,D.cals.length-1);show("agenda",D.cals[i]?.name||"Agendas");renderCal(i)}
  else if(v==="annuaire"){show("annuaire","Annuaire");AL_ED=null;renderAnn();alRendu();annLoad().then(()=>{if(location.hash.startsWith("#/annuaire")){renderAnn();if(!AL_ED)alRendu()}})}
  else if(v==="journal"){show("journal","Journal");JN.f=p[1]||"";renderJournal()}
  else if(v==="perm"){show("perm","Permanences d'élus");PM.det=p[1]||null;$("pmForm").hidden=true;PM.ed=null;pmRFermer();pmRendu();pmCharger()}
  else if(v==="faq"){if(ncActif()&&(D.aides||{}).dossier&&NC.lie){location.replace("#/aides");return}show("faq","FAQ");$("faqNc").hidden=!(ncActif()&&(D.aides||{}).dossier&&!NC.lie);renderFaq()}
  else if(v==="sig"){show("sig","Signature mail");sigInit()}
  else if(v==="evt"){show("evt","À venir à Cépet");renderEvt(p[1])}
  else if(v==="backoffice"){const l=outilsTuiles();if(!l.length){location.hash="#/";return}show("dossier","Backoffice");
    dossier("Les espaces de gestion de la mairie : site internet, appli IntraMuros des habitants, panneau lumineux.",l)}
  else if(v==="adm"&&isAdmin()&&ADM[p[1]]){show("adm",ADM[p[1]][0]);setInit();document.querySelectorAll("#v-adm [data-sec]").forEach(e=>e.hidden=e.dataset.sec!==p[1])}
  else if(v==="adm"&&isAdmin()){show("dossier","Administration");dossier("Réservé aux administrateurs. Le thème et la déconnexion restent dans Réglages (roue dentée).",admTuiles())}
  else if(v==="outil"){const o=OUTILS[p[1]];if(!o){location.hash="#/";return}show("outil",o.titre);$("v-outil").style.setProperty("--otc",o.c);renderOutil(p[1])}
  else if(v==="link"){const l=D.links[+p[1]];if(!l){location.hash="#/";return}show("link",l.name);$("linkTxt").textContent=l.desc||l.url;$("linkGo").href=l.url}
  else if(v==="users"&&LIVE&&isAdmin()){show("users","Élus et codes");loadMembers()}
  else if(v==="set"){show("set","Réglages");setInit()}
  else{show("home");$("hname").textContent=D.profile.name;
    {const pv=LIVE&&ACCES==="code";$("provCard").hidden=!pv;if(pv)$("provTxt").textContent="Vous êtes entré avec votre code"+(CODE_EXP?", valable jusqu'au "+new Date(CODE_EXP).toLocaleString("fr-FR",{weekday:"long",day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}):"")+". Reliez votre compte Nextcloud de la mairie avant cette date pour garder l'accès, ouvrir les documents et agendas, et retrouver vos droits d'administrateur s'il y a lieu."}
    tiles();evts();nouvMontrer();pmVeille()}
}
window.addEventListener("hashchange",route);
$("back").onclick=()=>{const h=location.hash; // retour au niveau du dessus : calendrier des permanences, dossier Backoffice ou Administration
  location.hash=/^#\/perm\/./.test(h)?"#/perm":/^#\/outil\//.test(h)?"#/backoffice":/^#\/(adm\/.|users)/.test(h)?"#/adm":"#/"};
$("gear").onclick=()=>{location.hash="#/set"};
