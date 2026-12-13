/* Élu'minati · js/evenements.js : Événements IntraMuros et Nouveautés.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* Événements IntraMuros de Cépet (relais Supabase « intramuros », données publiques) : bandeau d'affiches sur l'accueil */
let EVTS=LS.get(".evts"),evtsLe=0;
function evQuand(e){if(!e.debut)return "";const a=new Date(e.debut),b=new Date(e.fin||e.debut);const j=d=>d.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"});
  const h=d=>d.getHours()||d.getMinutes()?d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"}).replace(":","h"):"";
  if(a.toDateString()===b.toDateString())return j(a)+(h(a)?" · "+h(a)+(h(b)&&b>a?" à "+h(b):""):"");
  return "Du "+a.toLocaleDateString("fr-FR",{day:"numeric",month:"long"})+" au "+b.toLocaleDateString("fr-FR",{day:"numeric",month:"long"})}
function evBadge(e){const a=new Date(e.debut),b=new Date(e.fin||e.debut),now=new Date();
  if(a.toDateString()===now.toDateString())return "Aujourd'hui";if(a<now&&b>=now)return "En cours · jusqu'au "+b.getDate()+" "+b.toLocaleDateString("fr-FR",{month:"short"}).replace(".","");
  return new Date(now.getTime()+864e5).toDateString()===a.toDateString()?"Demain":""}
/* Prochain événement IntraMuros : une grande tuile encadrée (titre en haut, affiche entière, nom et date dessous), sans clic */
function renderEvts(){const g=$("tiles");if(!g)return;g.querySelector(".evTile")?.remove();
  // 3.18 (Micha) : le prochain à venir ; sinon le premier en cours ; sinon le cadre avec « Pas d'événement prévu »
  if(!LIVE)return;const auj=new Date(new Date().toDateString());
  const L=((EVTS&&EVTS.evenements)||[]).filter(e=>!e.fin||new Date(e.fin)>=new Date());
  const e=L.find(x=>x.debut&&new Date(x.debut)>=auj)||L[0];const pos=Math.min(g.children.length,3);
  if(!e){const t=mk("div",{class:"evTile vide","aria-label":"Pas d'événement prévu"},null);mk("div",{class:"evTH",text:"Prochain événement"},t);
    const fr=mk("div",{class:"evTI evRien"},t);mk("span",{text:"Pas d'événement prévu pour le moment"},fr);g.insertBefore(t,g.children[pos]||null);return}
  const enCours=e.debut&&new Date(e.debut)<auj;
  const t=mk("div",{class:"evTile","aria-label":(enCours?"Événement en cours : ":"Prochain événement : ")+e.titre},null);
  mk("div",{class:"evTH",text:enCours?"Événement en cours":"Prochain événement"},t);const fr=mk("div",{class:"evTI"},t);
  if(e.image){const im=mk("img",{src:e.image,alt:"",loading:"lazy",referrerpolicy:"no-referrer"},fr);im.onerror=()=>{im.remove();t.classList.add("vide")}}else t.classList.add("vide");
  const o=mk("div",{class:"evTO"},t);mk("b",{text:e.titre},o);
  const bd=evBadge(e);mk("span",{text:bd||(e.debut?new Date(e.debut).toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"}):"")},o);
  g.insertBefore(t,g.children[pos]||null)}

/* IntraMuros refuse les serveurs (403) : on lit l'adresse publique du widget officiel directement depuis le téléphone,
   le relais ne sert qu'en secours. Cépet = city-id 5448, agglo-id 614 (code du widget). */
const IM_API="https://api.appli-intramuros.com/_public/events/?city-id=5448&agglo-id=614&source=widget";
const imTxt=h=>String(h||"").replace(/<\s*br\s*\/?>/gi,"\n").replace(/<\/(p|div|li|h\d)>/gi,"\n").replace(/<[^>]*>/g,"").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&#39;|&apos;|&rsquo;/g,"’").replace(/&quot;/g,'"').replace(/[ \t]+/g," ").replace(/ *\n */g,"\n").replace(/\n{3,}/g,"\n\n").trim();
const imHttps=v=>{try{const u=new URL(String(v));return u.protocol==="https:"?u.href:null}catch(e){return null}};
function imAffiche(e){for(const k of["image","image_url","picture","photo","cover","thumbnail","illustration","poster","media","visual"]){const v=e&&e[k];const u=imHttps(v&&typeof v==="object"?(v.url||v.src||v.large||v.medium||v.original):v);if(u)return u}
  for(const k of["images","pictures","photos","medias","attachments"]){const a=e&&e[k];if(Array.isArray(a)&&a.length){const v=a[0];const u=imHttps(typeof v==="object"?(v.url||v.src||v.image||v.file):v);if(u)return u}}return null}
function imNorm(rep){const brut=Array.isArray(rep)?rep:(rep&&(rep.results||rep.data||rep.events))||[];const lim=Date.now()-12*3600e3;
  return brut.map(e=>{const debut=e.start_date||e.date||null,fin=e.end_date||debut;return{id:String(e.id),titre:imTxt(e.title).slice(0,160)||"Événement",texte:imTxt(e.description).slice(0,1500),debut,fin,
    lieu:imTxt(e.address_label||e.place||"").slice(0,160),image:imAffiche(e),lien:imHttps(e.url)||imHttps(e.link)||imHttps(e.share_url)||imHttps(e.web_url)}})
    .filter(e=>e.id&&e.id!=="undefined"&&(!e.fin||Date.parse(e.fin)>=lim)).sort((a,b)=>String(a.debut||"9").localeCompare(String(b.debut||"9"))).slice(0,15)}
let IM_INFO=null; // pour les admins : ce qu'IntraMuros a renvoyé (affiché sur la page IntraMuros)
async function evts(){renderEvts();if(!LIVE||Date.now()-evtsLe<10*60e3)return;evtsLe=Date.now();let d=null;
  try{const r=await fetch(IM_API,{headers:{Accept:"application/json"}});if(!r.ok)throw new Error("HTTP "+r.status);const rep=await r.json();const b=Array.isArray(rep)?rep:(rep&&(rep.results||rep.data||rep.events))||[];
    IM_INFO={ok:true,n:b.length,cles:(b[0]?Object.keys(b[0]):Object.keys(rep||{})).join(", ")};d={commune:"Cépet",evenements:imNorm(rep)}}
  catch(e){IM_INFO={ok:false,err:String(e.message||e)};
    try{const r=await fetch(CFG.supabaseUrl+"/functions/v1/intramuros",{headers:{apikey:CFG.supabaseAnonKey,Authorization:"Bearer "+CFG.supabaseAnonKey}});d=await r.json()}catch(e2){}}
  if(d&&Array.isArray(d.evenements)){EVTS=d;LS.set(".evts",d);if(location.hash===""||location.hash==="#/")renderEvts()}}
function renderEvt(id){const B=$("evD");B.textContent="";const e=((EVTS&&EVTS.evenements)||[]).find(x=>x.id===decodeURIComponent(id||""));
  if(!e){mk("p",{class:"note",text:"Événement introuvable : il est peut-être passé."},B);return}
  if(e.image)mk("img",{class:"evPoster",src:e.image,alt:"Affiche : "+e.titre,referrerpolicy:"no-referrer"},B);
  mk("h2",{class:"evTitre",text:e.titre},B);const m=mk("div",{class:"dkMeta"},B);const bd=evBadge(e);if(bd)mk("span",{class:"retard",text:bd},m);
  if(e.debut)mk("p",{class:"evQ",text:"📅 "+evQuand(e)},B);if(e.lieu)mk("p",{class:"evQ",text:"📍 "+e.lieu},B);
  if(e.texte)mk("p",{class:"evTx",text:e.texte},B);
  const r=mk("div",{class:"view",style:"gap:8px"},B);
  if(e.debut){const b=mk("button",{class:"btn primary block",type:"button",text:"Ajouter à mon agenda"},r);b.onclick=()=>evIcs(e)}
  if(e.lien)mk("a",{class:"btn block",href:e.lien,target:"_blank",rel:"noopener",text:"Plus d'infos"},r);
  mk("a",{class:"btn block",href:"#/",text:"← Accueil"},r)}
function evIcs(e){const f=d=>new Date(d).toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");const x=t=>String(t||"").replace(/([,;\\])/g,"\\$1").replace(/\n/g,"\\n");
  const ics=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Eluminati//Cepet//FR","BEGIN:VEVENT","UID:intramuros-"+e.id+"@eluminati","DTSTAMP:"+f(Date.now()),"DTSTART:"+f(e.debut),"DTEND:"+f(e.fin&&e.fin!==e.debut?e.fin:new Date(new Date(e.debut).getTime()+3600e3)),
    "SUMMARY:"+x(e.titre),e.lieu?"LOCATION:"+x(e.lieu):"","DESCRIPTION:"+x((e.texte||"").slice(0,800)),"END:VEVENT","END:VCALENDAR"].filter(Boolean).join("\r\n");
  const a=mk("a",{href:URL.createObjectURL(new Blob([ics],{type:"text/calendar"})),download:(e.titre||"evenement").replace(/[^\p{L}\p{N} -]+/gu,"").slice(0,40)+".ics"},document.body);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}

/* Nouveautés depuis la dernière visite : affichées une fois, à l'ouverture après une mise à jour */
const verNum=v=>String(v||"0").split(".").map(Number);
const verPlus=(a,b)=>{const x=verNum(a),y=verNum(b);for(let k=0;k<2;k++){if((x[k]||0)!==(y[k]||0))return (x[k]||0)>(y[k]||0)}return false};
function nouvMontrer(){const N=window.NOUVEAUTES||[],vu=LS.get(".verVue"),VER=window.APP_VERSION||"";
  if(!VER||document.querySelector(".nwOv"))return;if(!vu){LS.set(".verVue",VER);return}if(vu===VER)return;
  const liste=N.filter(n=>verPlus(n.v,vu));LS.set(".verVue",VER);if(!liste.length)return;
  const ov=mk("div",{class:"nwOv",role:"dialog","aria-modal":"true","aria-labelledby":"nwOvT"},document.body);const c=mk("div",{class:"card"},ov);
  // en-tête collé en haut avec ✕ : on ferme sans tout faire défiler (demande Micha) ; seule la dernière version est dépliée
  const hd=mk("div",{class:"nwOvH"},c);mk("h2",{id:"nwOvT",text:liste.length>1?"Quoi de neuf depuis votre dernière visite":"Quoi de neuf"},hd);
  const x=mk("button",{class:"iconbtn nwX",type:"button","aria-label":"Fermer",text:"✕"},hd);
  liste.forEach((n,i)=>{const d=mk("details",{class:"nwOvV"},c);if(i===0)d.open=true;mk("summary",{text:n.titre+" (version "+n.v+")"},d);const ul=mk("ul",{},d);n.points.forEach(p=>mk("li",{text:p},ul))});
  const b=mk("button",{class:"btn primary",type:"button",text:"Compris"},c);
  const fermer=()=>{ov.remove();removeEventListener("keydown",esc_);if(N[0])LS.set(".vuNews",N[0].v);tiles();setTimeout(pmVeille,300)};const esc_=e=>{if(e.key==="Escape")fermer()};addEventListener("keydown",esc_);
  b.onclick=fermer;x.onclick=fermer;ov.onclick=e=>{if(e.target===ov)fermer()};setTimeout(()=>x.focus(),50)}

/* Nouveautés (nouveautes.js) */
function renderNews(){
  const L=$("nwList");L.textContent="";const N=window.NOUVEAUTES||[];
  N.forEach((n,i)=>{const c=mk("div",{class:"card nw"+(i===0?" cur":"")},L);const h=mk("div",{class:"nwH"},c);
    mk("span",{class:"nwV",text:"Version "+n.v},h);mk("span",{class:"nwD",text:n.date},h);mk("h3",{text:n.titre},c);
    const ul=mk("ul",{},c);n.points.forEach(p=>mk("li",{text:p},ul))});
  if(N[0])LS.set(".vuNews",N[0].v);
}
