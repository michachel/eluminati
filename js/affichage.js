/* Élu'minati · js/affichage.js : Affichage : planning Atria sur la carte.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* ---------- Affichage : planning Atria (Excel dans Nextcloud) sur une carte ---------- */
const MOIS=["janvier","fevrier","mars","avril","mai","juin","juillet","aout","septembre","octobre","novembre","decembre"];
const AFF_DEFAUT={"1B":{lat:43.7362,lon:1.4302},"2A":{lat:43.7472,lon:1.4342},"3B":{lat:43.7466,lon:1.4318},"4B":{lat:43.7505,lon:1.4240}};
function isoLundi(y,w){const j4=new Date(Date.UTC(y,0,4));const d=(j4.getUTCDay()+6)%7;return new Date(Date.UTC(y,0,4-d+(w-1)*7))}
async function lireXlsx(buf,annee){
  const z=await zipLire(buf);const P=s=>s?new DOMParser().parseFromString(s,"application/xml"):null;const tags=(d,n)=>d?[...d.getElementsByTagName("*")].filter(x=>x.localName===n):[];
  const ss=tags(P(await z.text("xl/sharedStrings.xml")),"si").map(si=>tags(si,"t").map(t=>t.textContent).join(""));
  const wb=P(await z.text("xl/workbook.xml")),rels={};tags(P(await z.text("xl/_rels/workbook.xml.rels")),"Relationship").forEach(r=>rels[r.getAttribute("Id")]=r.getAttribute("Target"));
  const col=ref=>{let n=0;for(const ch of ref.replace(/\d+/g,""))n=n*26+ch.charCodeAt(0)-64;return n-1},row=ref=>+ref.replace(/\D+/g,"")-1;
  const panneaux={},semaines={};
  for(const sh of tags(wb,"sheet")){
    const nom=normS(sh.getAttribute("name")).trim();const m=MOIS.findIndex(x=>nom.startsWith(x.slice(0,4)));
    const t=(rels[sh.getAttribute("r:id")]||"").replace(/^\/?(xl\/)?/,"");const d=P(await z.text("xl/"+t));if(!d)continue;
    const g={};tags(d,"c").forEach(c=>{const r=c.getAttribute("r");const ty=c.getAttribute("t");const v=tags(c,"v")[0];let x=ty==="s"?ss[+(v&&v.textContent)]:ty==="inlineStr"?tags(c,"t").map(t=>t.textContent).join(""):v?v.textContent:"";
      x=String(x??"").replace(/\s+/g," ").trim();if(x)(g[row(r)]=g[row(r)]||{})[col(r)]=x});
    tags(d,"mergeCell").forEach(mc=>{const[a,b]=mc.getAttribute("ref").split(":");if(!b)return;const v=(g[row(a)]||{})[col(a)];if(!v)return;
      for(let r=row(a);r<=row(b);r++)for(let c=col(a);c<=col(b);c++){(g[r]=g[r]||{});if(!g[r][c])g[r][c]=v}});
    // ligne d'en-tête : celle qui contient « Semaine NN »
    const hr=Object.keys(g).map(Number).sort((a,b)=>a-b).find(r=>Object.values(g[r]).filter(v=>/semaine\s*\d+/i.test(v)).length>=2);if(hr===undefined)continue;
    const cols={};Object.entries(g[hr]).forEach(([c,v])=>{const k=v.match(/semaine\s*(\d+)/i);if(!k)return;const w=+k[1];let lundi;
      const dm=v.match(/(\d{1,2})\s*\/\s*(\d{1,2})/); // dates écrites par Atria (« 28/12 au 3/01 ») : prioritaires
      if(dm){const mo=+dm[2]-1;let y=annee;if(m===11&&mo===0)y++;if(m===0&&mo===11)y--;lundi=new Date(Date.UTC(y,mo,+dm[1]))}
      else{let y=annee;if(m===11&&w<10)y++;if(m===0&&w>50)y--;lundi=isoLundi(y,w)}
      lundi.setUTCDate(lundi.getUTCDate()-((lundi.getUTCDay()+6)%7));const cle=lundi.toISOString().slice(0,10);cols[c]=cle;if(!semaines[cle])semaines[cle]={cle,w,lundi:cle}});
    Object.keys(g).map(Number).filter(r=>r>hr).forEach(r=>{const L=g[r];const code=(L[0]||"").trim(),lieu=(L[1]||"").trim();if(!code&&!lieu)return;if(/th[eè]me de la campagne/i.test(code+lieu))return;
      const k=code||lieu;const p=panneaux[k]=panneaux[k]||{code:k,lieu,aff:{}};if(lieu&&!p.lieu)p.lieu=lieu;
      Object.entries(cols).forEach(([c,cle])=>{const v=(L[c]||"").trim();if(v&&!/th[eè]me de la campagne/i.test(v))p.aff[cle]=v})});
  }
  return {panneaux:Object.values(panneaux).sort((a,b)=>a.code.localeCompare(b.code,"fr",{numeric:true})),semaines:Object.values(semaines).sort((a,b)=>a.cle.localeCompare(b.cle))};
}
const lundiCourant=()=>{const d=new Date();const u=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));u.setUTCDate(u.getUTCDate()-((u.getUTCDay()+6)%7));return u.toISOString().slice(0,10)};
const AFF_COUL=["#e8590c","#1f6b4a","#7a4fb5","#0f5f8a","#b5446e","#a07a12","#2f9e44","#c92a2a","#1971c2","#5f3dc4"];
function coulTheme(t){let h=0;for(const ch of normS(t))h=(h*31+ch.charCodeAt(0))>>>0;return AFF_COUL[h%AFF_COUL.length]}
let AFF=null,affI=-1,affSel=null,affPlacer=false,affVB=null;
const AFFMAP={w:2048,h:2816,x0:8454400,y0:6115328,n:256*65536,img:"flyers/cepet-z16.jpg"};
function affPx(lat,lon){const x=(lon+180)/360*AFFMAP.n-AFFMAP.x0;const s=Math.sin(lat*Math.PI/180);return [x,(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*AFFMAP.n-AFFMAP.y0]}
function affLL(x,y){const lon=(x+AFFMAP.x0)/AFFMAP.n*360-180;const m=Math.PI-2*Math.PI*(y+AFFMAP.y0)/AFFMAP.n;return {lat:Math.round(Math.atan(Math.sinh(m))*180/Math.PI*1e5)/1e5,lon:Math.round(lon*1e5)/1e5}}
const affNom=c=>{const m=String(c).match(/^(\d+)\s*([A-Za-z])$/);return m?"Panneau "+m[1]+" · face "+m[2].toUpperCase():c};
const affPos=p=>((D.affichage||{}).positions||{})[p.code]||AFF_DEFAUT[p.code]||null;
async function chargerAffichage(){
  const L=$("afInfo");
  try{const r=await relais({action:"affichage"});
    if(!r.ok){let d={};try{d=await r.json()}catch(e){}if(d.erreur==="NON_LIE"){NC={lie:false,login:null};ncCache();location.replace("#/cloud");return}throw new Error(d.erreur||"Planning illisible")}
    LS.set(".affId",r.headers.get("X-Fichier-Id")||null);
    AFF=await lireXlsx(await r.arrayBuffer(),+((D.affichage||{}).annee)||new Date().getFullYear());LS.set(".affichage",AFF)}
  catch(e){AFF=AFF||LS.get(".affichage");toast(e.message);if(!AFF){L.textContent=e.message;return}}
  renderAffichage("vite");
}
function affMap(){
  const box=$("afMap");let svg=box.querySelector("svg");
  if(!svg){svg=sv2("svg",{"aria-label":"Carte des panneaux"},box);sv2("image",{href:AFFMAP.img,x:0,y:0,width:AFFMAP.w,height:AFFMAP.h,preserveAspectRatio:"none"},svg);sv2("g",{class:"afPins"},svg);
    const pts=new Map();let start=null;
    const toSvg=(cx,cy)=>{const r=svg.getBoundingClientRect();return [affVB[0]+(cx-r.left)/r.width*affVB[2],affVB[1]+(cy-r.top)/r.height*affVB[3]]};
    svg.addEventListener("pointerdown",e=>{affSet.bouge=1;svg.setPointerCapture(e.pointerId);pts.set(e.pointerId,[e.clientX,e.clientY]);start={vb:[...affVB],pts:new Map(pts),moved:false}});
    svg.addEventListener("pointermove",e=>{if(!pts.has(e.pointerId)||!start)return;pts.set(e.pointerId,[e.clientX,e.clientY]);const r=svg.getBoundingClientRect();const k=start.vb[2]/r.width;
      if(pts.size===1){const [a]=start.pts.values();const [b]=pts.values();if(Math.hypot(b[0]-a[0],b[1]-a[1])>6)start.moved=true;affSet([start.vb[0]-(b[0]-a[0])*k,start.vb[1]-(b[1]-a[1])*k,start.vb[2],start.vb[3]])}
      else if(pts.size===2&&start.pts.size===2){start.moved=true;const [a1,a2]=[...start.pts.values()],[b1,b2]=[...pts.values()];const f=Math.hypot(a1[0]-a2[0],a1[1]-a2[1])/Math.max(20,Math.hypot(b1[0]-b2[0],b1[1]-b2[1]));affZoom(f,(a1[0]+a2[0])/2,(a1[1]+a2[1])/2,start.vb)}});
    const up=e=>{const tap=start&&!start.moved&&pts.size===1;pts.delete(e.pointerId);if(tap&&affPlacer&&affSel){const [x,y]=toSvg(e.clientX,e.clientY);affPoser(affSel,affLL(x,y))}if(!pts.size){start=null;affSet.bouge=0;clearTimeout(affSet.t);affSet.t=setTimeout(()=>{if(svg.isConnected&&!affSet.bouge)affMap()},350)}else start={vb:[...affVB],pts:new Map(pts),moved:true}};
    svg.addEventListener("pointerup",up);svg.addEventListener("pointercancel",up);
    svg.addEventListener("wheel",e=>{e.preventDefault();affZoom(e.deltaY>0?1.2:1/1.2,e.clientX,e.clientY,affVB)},{passive:false});
    $("afPlus").onclick=()=>{const r=svg.getBoundingClientRect();affZoom(1/1.5,r.left+r.width/2,r.top+r.height/2,affVB)};
    $("afMoins").onclick=()=>{const r=svg.getBoundingClientRect();affZoom(1.5,r.left+r.width/2,r.top+r.height/2,affVB)};
    $("afCadre").onclick=()=>{affVB=null;affMap()};
  }
  if(!affVB){const ps=AFF.panneaux.map(affPos).filter(Boolean).map(c=>affPx(c.lat,c.lon));const r=svg.getBoundingClientRect();const asp=(r.width||360)/(r.height||300);
    let x0=Math.min(...ps.map(p=>p[0])),x1=Math.max(...ps.map(p=>p[0])),y0=Math.min(...ps.map(p=>p[1])),y1=Math.max(...ps.map(p=>p[1]));if(!ps.length){x0=600;x1=1400;y0=900;y1=1900}
    let w=Math.max(x1-x0,250)*1.5,h=Math.max(y1-y0,250)*1.5;if(w/h<asp)w=h*asp;else h=w/asp;affSet([(x0+x1)/2-w/2,(y0+y1)/2-h/2,w,h])}
  const g=svg.querySelector(".afPins");g.textContent="";const s=AFF.semaines[affI];const r=svg.getBoundingClientRect();const u=affVB[2]/(r.width||360);
  const labels=[];
  AFF.panneaux.forEach(p=>{const c=affPos(p);if(!c)return;const [x,y]=affPx(c.lat,c.lon);const t=s&&p.aff[s.cle];const col=t?coulTheme(t):"#868e96";
    const pin=sv2("g",{class:"afPin"+(affSel===p.code?" sel":""),transform:"translate("+x+" "+y+") scale("+u+")"},g);
    if(Number.isFinite(+c.dir)&&c.dir!==null&&c.dir!==""){ // sens de lecture : cône + flèche partant du pied du repère
      const v=sv2("g",{class:"afVue",transform:"rotate("+(+c.dir)+")"},pin);
      sv2("path",{d:"M0 0 L-24 -62 A66 66 0 0 1 24 -62 Z",fill:col,"fill-opacity":".28",stroke:col,"stroke-width":"1.5","stroke-opacity":".7"},v);
      sv2("path",{d:"M0 -4 L0 -58 M-8 -48 L0 -60 L8 -48",fill:"none",stroke:"#fff","stroke-width":"6","stroke-linecap":"round","stroke-linejoin":"round"},v);
      sv2("path",{d:"M0 -4 L0 -58 M-8 -48 L0 -60 L8 -48",fill:"none",stroke:col,"stroke-width":"3","stroke-linecap":"round","stroke-linejoin":"round"},v)}
    sv2("path",{class:"afBody",d:"M0 0 C-6 -12 -16 -16 -16 -28 A16 16 0 1 1 16 -28 C16 -16 6 -12 0 0Z",fill:col,stroke:"#fff","stroke-width":"2.5"},pin);
    const tx=sv2("text",{x:0,y:-23,"text-anchor":"middle","font-size":"12","font-weight":"700",fill:"#fff"},pin);tx.textContent=p.code.slice(0,3);
    pin.addEventListener("click",ev=>{ev.stopPropagation();affSel=p.code;if(!affPlacer)toast(affNom(p.code)+" · "+(p.lieu||""));renderAffichage(false)});
    // étiquette : nom de l'affiche (et la suivante)
    const nx=AFF.semaines.slice(affI+1).find(x=>p.aff[x.cle]&&p.aff[x.cle]!==t);
    labels.push({x,y,u,t:t||"Rien de prévu",sub:nx?"puis "+p.aff[nx.cle]:"",col,vide:!t,code:p.code})});
  affLabels(g,labels);
}
function affLabels(g,labels){
  const boxes=[];const lay=sv2("g",{class:"afLbls"});g.insertBefore(lay,g.firstChild); // sous les repères : un panneau n'est jamais caché
  labels.sort((a,b)=>a.y-b.y).forEach(l=>{const u=l.u;const lg=sv2("g",{class:"afLbl"},lay);
    const r=sv2("rect",{rx:9,ry:9,fill:l.vide?"#ffffff":l.col,stroke:l.vide?"#adb5bd":"#ffffff","stroke-width":1.5},lg);
    const t1=sv2("text",{"font-size":13,"font-weight":800,fill:l.vide?"#495057":"#fff"},lg);t1.textContent=l.t.length>26?l.t.slice(0,25)+"…":l.t;
    let t2=null;if(l.sub){t2=sv2("text",{"font-size":10.5,fill:l.vide?"#495057":"#fff",opacity:.92},lg);t2.textContent=l.sub.length>30?l.sub.slice(0,29)+"…":l.sub}
    const w=Math.max(t1.getComputedTextLength(),t2?t2.getComputedTextLength():0)+16,h=t2?36:22;
    // place à droite du repère, sinon à gauche, sinon au-dessus/dessous : sans chevaucher les autres étiquettes
    const cands=[[20,-34-h/2],[-20-w,-34-h/2],[-w/2,-72-h],[-w/2,10]];let best=cands[0];
    // visible = dans la carte affichée, sans passer sous les boutons de zoom (bande de 56 px à droite)
    const vb=affVB,dans=bx=>bx[0]>=vb[0]+4*u&&bx[0]+bx[2]<=vb[0]+vb[2]-56*u&&bx[1]>=vb[1]+4*u&&bx[1]+bx[3]<=vb[1]+vb[3]-4*u;
    const libre=bx=>!boxes.some(o=>bx[0]<o[0]+o[2]&&o[0]<bx[0]+bx[2]&&bx[1]<o[1]+o[3]&&o[1]<bx[1]+bx[3]);
    const B=c=>[l.x+c[0]*u,l.y+c[1]*u,w*u,h*u];
    best=cands.find(c=>libre(B(c))&&dans(B(c)))||cands.find(c=>libre(B(c)))||cands.find(c=>dans(B(c)))||cands[0];
    boxes.push([l.x+best[0]*u,l.y+best[1]*u,w*u,h*u]);
    { // trait qui relie l'étiquette à son panneau (évite de confondre quand deux panneaux sont proches)
      const px=-best[0],py=-34-best[1],cx=Math.max(0,Math.min(w,px)),cy=Math.max(0,Math.min(h,py));
      if(Math.hypot(px-cx,py-cy)>4){const ln=sv2("line",{x1:cx,y1:cy,x2:px,y2:py,stroke:l.vide?"#868e96":l.col,"stroke-width":2.5,"stroke-linecap":"round"});lg.insertBefore(ln,r)}}
    r.setAttribute("width",w);r.setAttribute("height",h);t1.setAttribute("x",8);t1.setAttribute("y",t2?15:15.5);if(t2){t2.setAttribute("x",8);t2.setAttribute("y",29)}
    lg.setAttribute("transform","translate("+(l.x+best[0]*u)+" "+(l.y+best[1]*u)+") scale("+u+")");lg.dataset.ax=l.x;lg.dataset.ay=l.y;lg.dataset.ox=best[0];lg.dataset.oy=best[1]});
}
function sv2(tag,attrs,parent){const e=document.createElementNS("http://www.w3.org/2000/svg",tag);for(const k in attrs)e.setAttribute(k,attrs[k]);if(parent)parent.appendChild(e);return e}
function affSet(v){const svg=$("afMap").querySelector("svg");const w=Math.min(Math.max(v[2],150),AFFMAP.w*1.2),h=v[3]*w/v[2];affVB=[Math.min(Math.max(v[0],-w/2),AFFMAP.w-w/2),Math.min(Math.max(v[1],-h/2),AFFMAP.h-h/2),w,h];svg.setAttribute("viewBox",affVB.join(" "));
  const r=svg.getBoundingClientRect();const u=affVB[2]/(r.width||360);svg.querySelectorAll(".afPin").forEach(p=>p.setAttribute("transform",p.getAttribute("transform").replace(/scale\([^)]*\)/,"scale("+u+")")));
  svg.querySelectorAll(".afLbl").forEach(l=>l.setAttribute("transform","translate("+(+l.dataset.ax+l.dataset.ox*u)+" "+(+l.dataset.ay+l.dataset.oy*u)+") scale("+u+")"));
  clearTimeout(affSet.t);affSet.t=setTimeout(()=>{if(svg.isConnected&&!affSet.bouge)affMap()},350)}
function affZoom(f,cx,cy,base){const svg=$("afMap").querySelector("svg");const r=svg.getBoundingClientRect();const px=base[0]+(cx-r.left)/r.width*base[2],py=base[1]+(cy-r.top)/r.height*base[3];
  const w=base[2]*f,h=base[3]*f;affSet([px-(px-base[0])*f,py-(py-base[1])*f,w,h])}
async function affPoser(code,ll){
  D.affichage=D.affichage||{};const avant=(D.affichage.positions||{})[code]||AFF_DEFAUT[code]||{};D.affichage.positions=Object.assign({},D.affichage.positions,{[code]:Object.assign({},avant,ll)});renderAffichage(false);
  if(LIVE){try{await rpc("portail_affichage_positions",{p_pos:D.affichage.positions});const k=LS.get(".cache");if(k&&k.conf){k.conf.affichage=D.affichage;LS.set(".cache",k)}toast(ll.dir!==undefined?"Sens du "+affNom(code)+" enregistré":"Panneau "+code+" placé")}catch(e){toast("Enregistrement refusé : "+errTxt(e))}}
}
const MOIS_C=["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
function semDates(s){const l=new Date(s.lundi+"T12:00:00Z"),d=new Date(l.getTime()+6*864e5);return [l,d]}
const semJeudi=s=>new Date(semDates(s)[0].getTime()+3*864e5); // le mois d'une semaine = celui de son jeudi
function fmtSem(s){const [l,d]=semDates(s);return l.getUTCMonth()===d.getUTCMonth()?"Du "+l.getUTCDate()+" au "+d.getUTCDate()+" "+MOIS_C[d.getUTCMonth()]:"Du "+l.getUTCDate()+" "+MOIS_C[l.getUTCMonth()]+" au "+d.getUTCDate()+" "+MOIS_C[d.getUTCMonth()]}
function affIndexAuj(){const cle=lundiCourant();const i=AFF.semaines.findIndex(s=>s.cle>=cle);return i<0?AFF.semaines.length-1:i}
const MOIS_L=["janvier","février","mars","avril","mai","juin","juillet","août","septembre","octobre","novembre","décembre"];
/* Choix rapide du mois : grille par année, touche = 1re semaine du mois */
function affGrille(ouvrir){const G=$("afGrille");if(!G)return;G.hidden=!ouvrir;$("afPick").setAttribute("aria-expanded",String(!!ouvrir));if(!ouvrir||!AFF)return;
  G.textContent="";const cur=AFF.semaines[affI];const curM=cur?semJeudi(cur):null;const auj=new Date();const ans=new Map();
  AFF.semaines.forEach((w,k)=>{const d=semJeudi(w);const key=d.getUTCFullYear()*12+d.getUTCMonth();if(!ans.has(d.getUTCFullYear()))ans.set(d.getUTCFullYear(),new Map());const m=ans.get(d.getUTCFullYear());if(!m.has(key))m.set(key,k)});
  const top=mk("div",{class:"afGTop"},G);const bA=mk("button",{type:"button",class:"btn mini primary",text:"Revenir à cette semaine"},top);bA.onclick=()=>{affGrille(false);affAller(affIndexAuj())};
  const bF=mk("button",{type:"button",class:"btn mini",text:"Fermer"},top);bF.onclick=()=>affGrille(false);
  ans.forEach((m,an)=>{mk("h4",{text:String(an)},G);const row=mk("div",{class:"afGM"},G);
    m.forEach((k,key)=>{const mo=key%12;const b=mk("button",{type:"button",text:MOIS_L[mo]},row);
      if(curM&&curM.getUTCFullYear()===an&&curM.getUTCMonth()===mo)b.setAttribute("aria-pressed","true");
      if(auj.getFullYear()===an&&auj.getMonth()===mo)b.classList.add("now");
      b.onclick=()=>{affGrille(false);affAller(k)}})});
}
function affAller(i,centrer){if(!AFF)return;affI=Math.max(0,Math.min(AFF.semaines.length-1,i));renderAffichage(centrer!==false)}
function renderAffichage(centrer){
  if(!AFF||!location.hash.startsWith("#/affichage"))return;
  if(affI<0||affI>=AFF.semaines.length)affI=affIndexAuj();
  const s=AFF.semaines[affI];const cur=lundiCourant();
  if(s){const [l,d]=semDates(s);const j=semJeudi(s);$("afMois").textContent=MOIS_L[j.getUTCMonth()]+" "+j.getUTCFullYear()+" · semaine "+s.w;$("afSem").textContent=fmtSem(s)}
  $("afQuand").textContent=!s?"":s.cle===cur?"Cette semaine":s.cle<cur?"Passée":"À venir";$("afQuand").className="afQuand"+(s&&s.cle===cur?" now":"");
  $("afPrev").disabled=affI<=0;$("afNext").disabled=affI>=AFF.semaines.length-1;
  // frise des semaines
  const st=$("afStrip");if(st.childElementCount!==AFF.semaines.length){st.textContent="";AFF.semaines.forEach((w,k)=>{const [l]=semDates(w);
    const b=mk("button",{type:"button",class:"afW"+(w.cle===cur?" now":""),role:"option"},st);mk("small",{text:"Sem."},b);mk("b",{text:String(w.w)},b);mk("span",{text:l.getUTCDate()+" "+MOIS_C[l.getUTCMonth()]},b);mk("i",{},b);
    b.onclick=()=>affAller(k,false)})}
  [...st.children].forEach((b,k)=>{b.setAttribute("aria-selected",String(k===affI));const w=AFF.semaines[k];const dots=b.querySelector("i");dots.textContent="";
    [...new Set(AFF.panneaux.map(p=>p.aff[w.cle]).filter(Boolean))].slice(0,4).forEach(t=>{const e=mk("em",{},dots);e.style.background=coulTheme(t)})});
  if(centrer!==false){const b=st.children[affI];if(b)st.scrollTo({left:b.offsetLeft-st.clientWidth/2+b.offsetWidth/2,behavior:centrer==="vite"?"auto":"smooth"})}
  $("afInfo").textContent=AFF.panneaux.length?"Touchez un panneau pour voir son adresse.":"Aucun panneau trouvé dans le planning.";
  // liste (administrateurs, pour placer les panneaux)
  $("afAdmin").hidden=!aRole("affichage");const fid=LS.get(".affId");$("afEdit").hidden=!fid;if(fid)$("afEdit").href=D.cloud.url.replace(/\/+$/,"")+"/index.php/f/"+fid;$("afPlacer").textContent=affPlacer?"Terminer":"Placer les panneaux";$("afAide").hidden=!affPlacer;$("afList").hidden=!affPlacer;
  $("afAide").textContent=affPlacer?(affSel?"Touchez la carte à l'endroit du "+affNom(affSel)+".":"Choisissez un panneau ci-dessous, puis touchez la carte."):"";
  const L=$("afList");L.textContent="";
  if(affPlacer&&affSel){const c=affPos({code:affSel});
    if(c){const bx=mk("div",{class:"card afSens"},L);mk("b",{text:"Sens du "+affNom(affSel)},bx);mk("p",{class:"note",text:"Vers où regarde l'affiche ? La flèche part du panneau vers les gens qui la lisent."},bx);
      const gr=mk("div",{class:"afRose"},bx);[["↖",315],["↑",0],["↗",45],["←",270],["∅",null],["→",90],["↙",225],["↓",180],["↘",135]].forEach(([t,d])=>{
        const b=mk("button",{type:"button",text:t,"aria-label":d===null?"Sans sens":"Direction "+d+"°","aria-pressed":String((c.dir??null)===d)},gr);b.onclick=()=>affPoser(affSel,{dir:d})})}}
  if(affPlacer)AFF.panneaux.forEach(p=>{const c=mk("button",{type:"button",class:"btn"+(affSel===p.code?" primary":""),text:affNom(p.code)+" · "+(p.lieu||"")},L);c.onclick=()=>{affSel=p.code;renderAffichage(false)}});
  affMap();
}
$("afPrev").onclick=()=>affAller(affI-1);
$("afPick").onclick=()=>affGrille($("afGrille").hidden);
$("afNext").onclick=()=>affAller(affI+1);
$("afPlacer").onclick=()=>{affPlacer=!affPlacer;renderAffichage(false)};

function renderOutil(id){const o=OUTILS[id],B=$("otBtns");B.textContent="";$("otTxt").textContent=o.texte;
  outilBtns(id).forEach(b=>{if(!b.href&&!isAdmin())return;
    const a=mk("a",b.href?{class:"otA",href:b.href,target:"_blank",rel:"noopener"}:{class:"otA off",href:"#/set"},B);
    mk("span",{class:"otI",html:svg(I[b.ic]||I.link)},a);const t=mk("span",{class:"otT"},a);mk("b",{text:b.t},t);mk("small",{text:b.href?b.s:"Adresse à régler : Administration, « Adresses du Backoffice »"},t);
    mk("span",{class:"otG","aria-hidden":"true",text:b.href?"↗":"⚙"},a)});
  if(!B.children.length)mk("p",{class:"note",text:"Pas encore disponible."},B);
  if(id==="intramuros"&&isAdmin()){const n=((EVTS&&EVTS.evenements)||[]);const p=mk("p",{class:"note",style:"overflow-wrap:anywhere"},B);
    p.textContent="Admin · bandeau de l'accueil : "+n.length+" événement(s) à venir, "+n.filter(e=>e.image).length+" avec affiche, "+n.filter(e=>e.lien).length+" avec lien. "+
      (IM_INFO?(IM_INFO.ok?"Lecture directe OK ("+IM_INFO.n+" reçus). Champs : "+IM_INFO.cles:"Lecture directe impossible : "+IM_INFO.err):"Rouvrez l'accueil pour relire IntraMuros.")}
}
