/* Élu'minati · js/aides.js : FAQ Nextcloud : aides en notes .md.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* Aides « Comment fait-on… ? » : lues dans le dossier Nextcloud réglé par l'admin, avec le compte de l'élu */
let AD=null,adCat="";
const catNom=c=>!c?"":c===c.toUpperCase()?c.charAt(0)+c.slice(1).toLowerCase():c;
function surligne(txt,mots,box){const low=normS(txt);let pos=0;const hits=[];mots.forEach(m=>{let i=0;while(m&&(i=low.indexOf(m,i))>-1){hits.push([i,i+m.length]);i+=m.length}});
  hits.sort((a,b)=>a[0]-b[0]).forEach(([a,b])=>{if(a<pos)return;box.append(txt.slice(pos,a));mk("mark",{text:txt.slice(a,b)},box);pos=b});box.append(txt.slice(pos))}
async function renderAides(load){
  const L=$("adList"),none=$("adNone");
  if(load){if(!AD){AD=LS.get(".aides");if(!AD){L.textContent="";none.hidden=false;none.textContent="Lecture des aides dans Nextcloud…"}}
    try{const d=await ncCall("aides");AD=d.aides||[];LS.set(".aides",AD)}
    catch(e){if(e.code==="NON_LIE"){ncCache();location.replace("#/cloud");toast("Reliez d'abord votre Nextcloud");return}toast(e.message);if(!AD){none.textContent=e.message;return}}}
  if(!location.hash.startsWith("#/aides"))return;
  const cats=[...new Set((AD||[]).map(a=>a.categorie||"Autres"))];const seg=$("adSeg");seg.textContent="";seg.hidden=cats.length<2;
  [["Toutes",""],...cats.map(c=>[catNom(c),c])].forEach(([t,c])=>{const b=mk("button",{type:"button",text:t,"aria-pressed":String(c===adCat)},seg);b.onclick=()=>{adCat=c;renderAides(false)}});
  const mots=normS($("adQ").value).split(/\s+/).filter(m=>m.length>1);L.textContent="";let n=0,cur=null;
  const FQ=$("adFaq");FQ.textContent="";const fq=(D.faq||[]).filter(f=>!mots.some(m=>!normS(f.q+" "+f.a+" "+(f.tag||"")).includes(m)));
  if(fq.length&&!adCat){mk("h3",{class:"annH",text:"Questions rapides"},FQ);fq.forEach(f=>{n++;const d=mk("details",{class:"q"},FQ);const sm=mk("summary",{},d);mk("span",{text:f.q},sm);mk("div",{class:"a",text:f.a},d)})}
  (AD||[]).forEach(a=>{const cat=a.categorie||"Autres";if(adCat&&cat!==adCat)return;const hay=normS(a.titre+" "+cat+" "+a.texte);if(mots.some(m=>!hay.includes(m)))return;n++;
    if(cat!==cur){cur=cat;mk("h3",{class:"annH",text:catNom(cat)},L)}
    const c=mk("div",{class:"card fiche",role:"link",tabindex:"0"},L);c.onkeydown=e=>{if(e.key==="Enter")ouvrirAide(a)};mk("b",{text:a.titre},c);
    let ex=a.texte.replace(/^.*?\b(?=[A-ZÉ][a-zé])/,"");if(mots.length){const low=normS(a.texte);const i=Math.min(...mots.map(m=>{const k=low.indexOf(m);return k<0?1e9:k}));if(i<1e9)ex=(i>60?"… ":"")+a.texte.slice(Math.max(0,i-60),i+140)+" …";}
    else ex=a.texte.replace(new RegExp("^"+cat.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\s*"),"").replace(new RegExp("^"+a.titre.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"\\s*"),"").slice(0,150)+"…";
    const x=mk("div",{class:"ficheX"},c);surligne(ex,mots,x);
    const bt=mk("div",{class:"ficheB"},c);
    c.onclick=e=>{if(!e.target.closest("a"))ouvrirAide(a)};c.style.cursor="pointer";
    const eid=a.md_id;if(eid&&isAdmin()){bt.hidden=false;mk("a",{class:"btn mini",href:D.cloud.url.replace(/\/+$/,"")+"/index.php/f/"+eid,target:"_blank",rel:"noopener",text:"Modifier"},bt)}else bt.remove()});
  none.hidden=n>0;if(!n)none.textContent=AD&&AD.length?"Aucune aide ne correspond.":"Aucune aide dans le dossier pour le moment.";
}
$("adQ").oninput=()=>renderAides(false);
/* ---------- Lecture d'un fichier zippé (.xlsx du planning d'affichage) ---------- */
async function zipLire(buf){
  const v=new DataView(buf),u8=new Uint8Array(buf);let e=-1;
  for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-66000);i--)if(v.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw new Error("Fichier illisible");
  const ent={};let p=v.getUint32(e+16,true);const n=v.getUint16(e+10,true);
  for(let k=0;k<n;k++){if(v.getUint32(p,true)!==0x02014b50)break;
    const meth=v.getUint16(p+10,true),cs=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),lo=v.getUint32(p+42,true);
    ent[new TextDecoder().decode(u8.subarray(p+46,p+46+nl))]={meth,cs,lo};p+=46+nl+xl+cl}
  const bytes=async name=>{const x=ent[name];if(!x)return null;const st=x.lo+30+v.getUint16(x.lo+26,true)+v.getUint16(x.lo+28,true);const d=u8.subarray(st,st+x.cs);
    if(x.meth===0)return d;return new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer())};
  return {bytes,text:async n=>{const b=await bytes(n);return b?new TextDecoder().decode(b):null}};
}
/* ---------- Lecture d'une note Nextcloud Texte (.md) dans l'appli ---------- */
function mdInline(t,box,img){
  const re=/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|\*([^*\s][^*]*)\*|(?<![\w])_([^_\s][^_]*)_(?![\w])|`([^`]+)`|(https?:\/\/[^\s<>«»"]+[^\s<>«»".,;:!?)])|~~([^~]+)~~/g;
  let last=0,m;
  while((m=re.exec(t))){if(m.index>last)box.append(t.slice(last,m.index));
    if(m[2]!==undefined)img(m[2],m[1],box);
    else if(m[4]!==undefined){const u=m[4];if(/^(https?:|mailto:|tel:)/i.test(u)){const a=mk("a",{href:u,target:"_blank",rel:"noopener"},box);mdInline(m[3],a,img)}else box.append(m[3])}
    else if(m[5]!==undefined||m[6]!==undefined)mdInline(m[5]??m[6],mk("b",{},box),img);
    else if(m[7]!==undefined||m[8]!==undefined)mdInline(m[7]??m[8],mk("i",{},box),img);
    else if(m[9]!==undefined)mk("code",{text:m[9]},box);
    else if(m[10]!==undefined)mk("a",{href:m[10],text:m[10],target:"_blank",rel:"noopener"},box);
    else if(m[11]!==undefined)mk("s",{text:m[11]},box);
    last=m.index+m[0].length}
  if(last<t.length)box.append(t.slice(last));
}
function mdLines(lines,box,img){ // lignes → paragraphe avec retours à la ligne
  lines.forEach((l,i)=>{if(i)mk("br",{},box);mdInline(l.replace(/\\$|\s{2,}$/,""),box,img)});
}
function mdBlocs(src,box,img){
  const L=src.replace(/\r/g,"").split("\n");let i=0;
  const isList=l=>/^\s*([-*+]|\d+[.)])\s+/.test(l);
  while(i<L.length){const l=L[i];
    if(!l.trim()){i++;continue}
    let m;
    if((m=l.match(/^:::\s*(\w+)?/))){const typ=(m[1]||"info").toLowerCase();const body=[];i++;while(i<L.length&&!/^:::\s*$/.test(L[i]))body.push(L[i++]);i++;
      const b=mk("div",{class:"fBox "+typ},box);mdBlocs(body.join("\n"),b,img);continue}
    if((m=l.match(/^(#{1,6})\s+(.*)$/))){const n=m[1].length;const h=mk(n<=1?"h2":n===2?"h3":"h4",{class:"fH"},box);mdInline(m[2],h,img);i++;continue}
    if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)){mk("hr",{},box);i++;continue}
    if(/^\s*>/.test(l)){const body=[];while(i<L.length&&/^\s*>/.test(L[i]))body.push(L[i++].replace(/^\s*>\s?/,""));const b=mk("div",{class:"fBox info"},box);mdBlocs(body.join("\n"),b,img);continue}
    if(/^\s*\|/.test(l)&&i+1<L.length&&/^\s*\|?\s*:?-{2,}/.test(L[i+1])){
      const cells=r=>r.trim().replace(/^\||\|$/g,"").split("|").map(c=>c.trim());const w=mk("div",{class:"fTblW"},box);const t=mk("table",{class:"fTbl"},w);
      const hr=mk("tr",{},t);cells(l).forEach(c=>mdInline(c,mk("th",{},hr),img));i+=2;
      while(i<L.length&&/^\s*\|/.test(L[i])){const r=mk("tr",{},t);cells(L[i]).forEach(c=>mdInline(c,mk("td",{},r),img));i++}continue}
    if(isList(l)){const ind=l.match(/^\s*/)[0].length;const ordered=/^\s*\d/.test(l);const list=mk("div",{class:"fList"},box);let n=ordered?parseInt(l.trim(),10):0;
      while(i<L.length&&isList(L[i])&&L[i].match(/^\s*/)[0].length===ind&&(/^\s*\d/.test(L[i])===ordered)){
        const first=L[i].replace(/^\s*([-*+]|\d+[.)])\s+/,"");const body=[first];i++;
        while(i<L.length){const x=L[i];if(!x.trim()){if(i+1<L.length&&L[i+1].match(/^\s*/)[0].length>ind&&L[i+1].trim()){body.push("");i++;continue}break}
          if(x.match(/^\s*/)[0].length>ind){body.push(x.replace(new RegExp("^\\s{0,"+(ind+4)+"}"),""));i++}else break}
        let task=null;const tm=body[0].match(/^\[( |x|X)\]\s+/);if(tm){task=tm[1]!==" ";body[0]=body[0].slice(tm[0].length)}
        const li=mk("div",{class:"fLi"+(ordered?"":" puce")+(task!==null?" tache":"")},list);
        mk("span",{class:"fNum",text:task!==null?(task?"☑":"☐"):ordered?(n++)+".":"•"},li);const c=mk("div",{},li);mdBlocs(body.join("\n"),c,img)}
      continue}
    const para=[];while(i<L.length&&L[i].trim()&&!/^(#{1,6}\s|:::|\s*>|\s*\|)/.test(L[i])&&!isList(L[i]))para.push(L[i++]);
    if(!para.length){para.push(L[i++])}
    const only=para.length===1&&/^!\[[^\]]*\]\([^)]+\)$/.test(para[0].trim());
    const p=mk(only?"div":"p",{class:/^\*.*Mise à jour/.test(para[0])?"note fNote":"fP"},box);mdLines(para,p,img);
  }
}
async function mdRendu(text,base,box){
  const urls=[];box.textContent="";
  const img=(src,alt,parent)=>{const im=mk("img",{alt:alt||"",class:"fImg",loading:"lazy"},parent);
    if(/^https:\/\//i.test(src)){im.src=src;return}
    let p=decodeURI(src.split(/[?#]/)[0]).replace(/^\.\//,"");if(p.startsWith("/"))return im.remove();
    const parts=(base?base.split("/"):[]).concat(p.split("/"));const out=[];for(const x of parts){if(x==="..")out.pop();else if(x&&x!==".")out.push(x)}
    relais({action:"fiche",chemin:out.join("/")})
      .then(r=>r.ok?r.blob():null).then(b=>{if(!b){im.alt="(image introuvable) "+(alt||"");im.classList.add("manque");return}const u=URL.createObjectURL(b);urls.push(u);im.src=u}).catch(()=>{});
  };
  mdBlocs(text,box,img);return urls;
}

let FICHE_IMGS=[];
async function ouvrirAide(a){
  if(!a.md){toast("Cette aide est vide");return}
  location.hash="#/fiche/"+encodeURIComponent(a.titre);
}
async function renderFiche(titre){
  const a=(AD||[]).find(x=>x.titre===titre);const box=$("fcBody");FICHE_IMGS.forEach(u=>URL.revokeObjectURL(u));FICHE_IMGS=[];
  if(!a){location.replace("#/aides");return}
  $("fcCat").textContent=catNom(a.categorie);$("fcCat").hidden=!a.categorie;$("fcT").textContent=a.titre;
  const eid=a.md_id;$("fcEdit").hidden=!(eid&&isAdmin());if(eid)$("fcEdit").href=D.cloud.url.replace(/\/+$/,"")+"/index.php/f/"+eid;
  box.textContent="";mk("p",{class:"note",text:"Ouverture de la fiche…"},box);
  try{const r=await relais({action:"fiche",chemin:a.md});
    if(!r.ok){let d={};try{d=await r.json()}catch(e){}throw new Error(d.erreur==="NON_LIE"?"Reliez d'abord votre Nextcloud":d.erreur||"Fiche illisible")}
    const t=await r.text();if(!location.hash.startsWith("#/fiche/"))return;FICHE_IMGS=await mdRendu(t,a.md.split("/").slice(0,-1).join("/"),box)}
  catch(e){box.textContent="";mk("p",{class:"note",text:e.message},box)}
}
