/* Élu'minati · js/annuaire.js : Annuaire : import Word, photos, listes internes.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* ---------- Annuaire : lecture du fichier Word (.docx) dans le navigateur, rien n'est envoyé ailleurs que dans Supabase ---------- */
async function unzipEntry(buf,name){
  const v=new DataView(buf),u8=new Uint8Array(buf);let e=-1;
  for(let i=buf.byteLength-22;i>=Math.max(0,buf.byteLength-66000);i--)if(v.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw new Error("Ce fichier n'est pas un document Word (.docx)");
  let p=v.getUint32(e+16,true);const n=v.getUint16(e+10,true);
  for(let k=0;k<n;k++){
    if(v.getUint32(p,true)!==0x02014b50)break;
    const meth=v.getUint16(p+10,true),cs=v.getUint32(p+20,true),nl=v.getUint16(p+28,true),xl=v.getUint16(p+30,true),cl=v.getUint16(p+32,true),lo=v.getUint32(p+42,true);
    const nm=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));
    if(nm===name){const st=lo+30+v.getUint16(lo+26,true)+v.getUint16(lo+28,true);const data=u8.subarray(st,st+cs);
      if(meth===0)return new TextDecoder().decode(data);
      if(meth!==8||!window.DecompressionStream)throw new Error("Navigateur trop ancien pour lire ce fichier");
      return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text()}
    p+=46+nl+xl+cl}
  throw new Error("Ce fichier n'est pas un document Word (.docx)");
}
function docxSections(xml){
  const doc=new DOMParser().parseFromString(xml,"application/xml");const kids=(el,n)=>[...el.children].filter(c=>c.localName===n);
  const att=(el,a)=>el&&(el.getAttribute("w:"+a)??el.getAttributeNS(el.namespaceURI,a));
  const cellTxt=tc=>kids(tc,"p").map(p=>{let s="";p.querySelectorAll("*").forEach(x=>{if(x.localName==="t")s+=x.textContent;else if(x.localName==="tab")s+=" ";else if(x.localName==="br")s+="\n"});return s}).join("\n").replace(/[  ]+/g," ").replace(/ *\n */g,"\n").trim();
  const out=[];
  [...doc.getElementsByTagName("*")].filter(t=>t.localName==="tbl"&&!t.parentElement.closest("tbl")).forEach(tbl=>{
    const grid=[];
    kids(tbl,"tr").forEach((tr,ri)=>{const row=[];
      kids(tr,"tc").forEach(tc=>{const pr=kids(tc,"tcPr")[0];const gs=pr&&kids(pr,"gridSpan")[0];const span=+att(gs,"val")||1;const vm=pr&&kids(pr,"vMerge")[0];
        const cont=vm&&(att(vm,"val")||"continue")==="continue";const col=row.length;
        for(let s=0;s<span;s++)row.push(cont&&ri>0?(grid[ri-1][col+s]??""):cellTxt(tc))});
      grid.push(row)});
    if(grid.length<3)return;
    const title=(grid[0].find(x=>x)||"Contacts").replace(/\n/g," ");
    const H=grid[1],groups=[];H.forEach((h,i)=>{h=(h||"").replace(/\n/g," ");const g=groups[groups.length-1];if(g&&g.h===h&&h)g.idx.push(i);else groups.push({h:h||"Info",idx:[i]})});
    const rows=grid.slice(2).map(r=>groups.map(g=>[...new Set(g.idx.map(i=>(r[i]||"").trim()).filter(Boolean))].join(" · "))).filter(r=>r.some(Boolean));
    if(rows.length)out.push({title,cols:groups.map(g=>g.h),rows});
  });
  return out;
}
async function lireAnnuaire(file){
  if(!/\.docx$/i.test(file.name))throw new Error("Choisissez le fichier Word (.docx) de l'annuaire");
  const secs=docxSections(await unzipEntry(await file.arrayBuffer(),"word/document.xml"));
  if(!secs.length)throw new Error("Aucun tableau trouvé dans ce fichier");
  return {sections:secs,source:file.name,le:new Date().toISOString()};
}
const ANN_CONTACT=/mail|fixe|portable|t[ée]l|astreinte/i;
const MAIL_RE=/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,TEL_RE=/(?:\+33 ?|0)[1-9](?:[ .\-]?\d{2}){4}/g;
const normS=s=>String(s||"").toLowerCase().normalize("NFD").replace(/\p{M}/gu,"");
function linkify(txt,box){
  const re=new RegExp(MAIL_RE.source+"|"+TEL_RE.source,"gi");let last=0,m;
  const txtOk=t=>!/^[\s·,;\/\-]*$/.test(t);
  while((m=re.exec(txt))){if(m.index>last&&txtOk(txt.slice(last,m.index)))box.append(txt.slice(last,m.index).trim());const v=m[0];
    mk("a",{href:v.includes("@")?"mailto:"+v:"tel:"+v.replace(/[^\d+]/g,""),text:v,class:v.includes("@")?"mailto":"tel"},box);last=m.index+v.length}
  if(last<txt.length&&txtOk(txt.slice(last)))box.append(txt.slice(last).trim());
}
let ANN=null,annSec=-1,ANN_EDIT=false,PHOTOS=LS.get(".photos")||{},ANNL=LS.get(".annl")||[],AL_ED=null;
const AV_COL=["#1f6b4a","#0f5f8a","#7a4fb5","#c0532b","#a07a12","#8a3b5c","#4b6358"];
const initiales=n=>{const w=n.replace(/\(.*?\)/g,"").split(/[\s\-]+/).filter(x=>/^\p{L}/u.test(x));return((w[0]||"?")[0]+(w.length>1?w[w.length-1][0]:"")).toUpperCase()};
async function photoReduite(file){
  const img=await createImageBitmap(file);const S=192,c=document.createElement("canvas");c.width=c.height=S;const k=Math.min(img.width,img.height);
  c.getContext("2d").drawImage(img,(img.width-k)/2,Math.max(0,(img.height-k)/2-k*0.08),k,k,0,0,S,S);return c.toDataURL("image/jpeg",0.82);
}
async function photoMaj(cle,data){
  if(LIVE){try{await rpc("portail_photo_maj",{p_cle:cle,p_img:data||""})}catch(e){toast("Photo refusée : "+errTxt(e));return}}
  if(data)PHOTOS[cle]=data;else delete PHOTOS[cle];LS.set(".photos",PHOTOS);renderAnn();toast(data?"Photo enregistrée":"Photo retirée");
}
async function annLoad(){
  if(!LIVE){ANN=LS.get(".annu");return}
  try{const [r,ph]=await Promise.all([rpc("portail_annuaire_lire"),rpc("portail_photos_lire")]);ANN=r&&r.sections?r:null;LS.set(".annu",ANN);PHOTOS=ph||{};LS.set(".photos",PHOTOS)}
  catch(e){ANN=LS.get(".annu");if(ANN)toast("Hors connexion : dernière version connue")}
  try{const l=await rpc("portail_ann_listes_lire");if(Array.isArray(l)){ANNL=l;LS.set(".annl",l)}}catch(e){}
}
/* Listes de diffusion (3.17, simplifiées en 3.19.4 à la demande de Micha) : un nom + une adresse mail par liste.
   Stockage inchangé (portail_ann_listes) : titre = nom, lignes = [{mail}], prive = cachée à l'opposition (filtrée par la base). */
const alMail=l=>((l.lignes||[]).map(r=>r.mail).find(Boolean)||"");
const annListesSecs=()=>ANNL.length?[{title:"Listes de diffusion",cols:["Nom","Mail"],rows:ANNL.map(l=>[l.titre+(l.prive?" 🔒":""),alMail(l)]),diffusion:1}]:[];
/* 3.19.6 (Micha) : si le Word a déjà une rubrique « Liste(s) de diffusion », les listes de l'appli y sont ajoutées
   (une seule rubrique ; doublon d'adresse = la version de l'appli gagne ; tri par nom). Sinon rubrique à part. */
function annFusion(base){
  const k=base.findIndex(s=>/diffusion/i.test(s.title));if(k<0||!ANNL.length)return base.concat(annListesSecs());
  const s=base[k],mi=s.cols.findIndex(c=>/mail/i.test(c)),ni=Math.max(0,s.cols.findIndex((c,i)=>i!==mi));if(mi<0)return base.concat(annListesSecs());
  const norm=m=>String(m||"").trim().toLowerCase(),app=new Set(ANNL.map(l=>norm(alMail(l))));
  const rows=s.rows.filter(r=>!app.has(norm(r[mi]))).concat(ANNL.map(l=>{const r=s.cols.map(()=>"");r[ni]=l.titre+(l.prive?" 🔒":"");r[mi]=alMail(l);return r}))
    .sort((a,b)=>String(a[ni]).localeCompare(String(b[ni]),"fr"));
  const out=base.slice();out[k]={...s,rows};return out;
}
function alRendu(){const B=$("alBox");B.textContent="";const e=AL_ED;$("alNew").hidden=!!e;
  if(!e){ANNL.forEach(l=>{const r=mk("div",{class:"alRow"},B);mk("span",{text:l.titre+" · "+(alMail(l)||"sans adresse")+(l.prive?" · 🔒 cachée à l'opposition":"")},r);
      const b=mk("button",{class:"btn mini",type:"button",text:"Modifier"},r);b.onclick=()=>{AL_ED={id:l.id,titre:l.titre,prive:l.prive,mail:alMail(l)};alRendu()}});return}
  const c=mk("div",{class:"card"},B);
  const lt=mk("label",{class:"f",text:"Nom de la liste"},c);const ti=mk("input",{type:"text",maxlength:"80",placeholder:"ex. Conseil municipal"},lt);ti.value=e.titre||"";ti.oninput=()=>{e.titre=ti.value};
  const lm=mk("label",{class:"f",text:"Adresse mail de la liste"},c);const mi=mk("input",{type:"email",maxlength:"200",placeholder:"ex. conseil@cepet.fr"},lm);mi.value=e.mail||"";mi.oninput=()=>{e.mail=mi.value};
  const lp=mk("label",{class:"chk"},c);const cp=mk("input",{type:"checkbox"},lp);cp.checked=e.prive!==false;lp.append(" Cachée à l'opposition");cp.onchange=()=>{e.prive=cp.checked};
  const row=mk("div",{class:"row"},c);
  const sv=mk("button",{class:"btn primary",type:"button",text:"Enregistrer"},row);
  sv.onclick=async()=>{const titre=(e.titre||"").trim(),mail=(e.mail||"").trim();if(!titre){toast("Donnez un nom à la liste");return}
    if(!(mail.match(MAIL_RE)||[])[0]||mail.match(MAIL_RE)[0]!==mail){toast("Adresse mail invalide");return}
    const lignes=[{mail}];
    let id=e.id;if(LIVE){try{id=await rpc("portail_ann_liste_maj",{p_id:e.id||null,p_titre:titre,p_prive:e.prive!==false,p_lignes:lignes})}catch(err){toast("Refusé : "+errTxt(err));return}}else id=id||String(Date.now());
    const l={id,titre,prive:e.prive!==false,lignes};const k=ANNL.findIndex(x=>x.id===id);if(k<0)ANNL.push(l);else ANNL[k]=l;ANNL.sort((a,b)=>a.titre.localeCompare(b.titre,"fr"));
    LS.set(".annl",ANNL);AL_ED=null;alRendu();renderAnn();toast("Liste enregistrée")};
  if(e.id){const del=mk("button",{class:"btn",type:"button",text:"Supprimer"},row);
    del.onclick=async()=>{if(!confirm("Supprimer la liste « "+(e.titre||"")+" » ?"))return;if(LIVE){try{await rpc("portail_ann_liste_retirer",{p_id:e.id})}catch(err){toast("Refusé : "+errTxt(err));return}}
      ANNL=ANNL.filter(x=>x.id!==e.id);LS.set(".annl",ANNL);AL_ED=null;alRendu();renderAnn();toast("Liste supprimée")}}
  const an=mk("button",{class:"btn",type:"button",text:"Annuler"},row);an.onclick=()=>{AL_ED=null;alRendu()};
}
$("alNew").onclick=()=>{AL_ED={titre:"",mail:"",prive:true};alRendu()};
function annPdfUrl(){const u=String((D.annuaire||{}).pdf||"").trim();if(!/^https:\/\//.test(u))return "";return /\/s\/[A-Za-z0-9]+\/?$/.test(u)?u.replace(/\/?$/,"/download"):u}
/* Une rubrique avec une colonne « Groupe » à 2-3 valeurs (Majorité / Opposition) est séparée en rubriques distinctes */
/* Une case « nom » qui contient plusieurs personnes (une par ligne) donne une fiche par personne :
   si une autre case a autant de lignes que de personnes, chaque ligne va à sa personne (2 noms + 2 portables) ;
   sinon la case entière est reprise pour chacune (un seul mail de service, un seul fixe…). */
function annSeparer(s){
  const nameI=s.cols.findIndex(c=>/nom|repr[ée]sentant/i.test(c));if(nameI<0)return s;
  const rows=[];s.rows.forEach(r=>{const noms=String(r[nameI]||"").split("\n").map(x=>x.trim()).filter(Boolean);
    if(noms.length<2){rows.push(r);return}
    noms.forEach((n,k)=>rows.push(r.map((v,i)=>{if(i===nameI)return n;const l=String(v||"").split("\n").map(x=>x.trim()).filter(Boolean);return l.length===noms.length?l[k]:v})))});
  return {...s,rows};
}
function annVue(a){
  const out=[];a.sections.map(annSeparer).forEach(s=>{const g=s.cols.findIndex(c=>/^groupe$/i.test(c.trim()));const vals=g<0?[]:[...new Set(s.rows.map(r=>(r[g]||"").trim()))];
    if(g<0||vals.length<2||vals.length>3||/diffusion/i.test(s.title)){out.push(s);return}
    vals.forEach(v=>{const t=/majorit/i.test(v)?"Élus de la majorité":/opposition/i.test(v)?"Élus de l'opposition":s.title+" · "+(v||"autres");
      out.push({title:t,cols:s.cols.filter((c,i)=>i!==g),rows:s.rows.filter(r=>(r[g]||"").trim()===v).map(r=>r.filter((x,i)=>i!==g))})})});
  return out;
}
function renderAnn(){
  const pdf=annPdfUrl();$("annPdf").hidden=!pdf;if(pdf){$("annPdf").href=ncBloque()?"#/cloud":pdf;$("annPdf").target=ncBloque()?"":"_blank";$("annPdf").textContent=ncBloque()?"🔒 PDF : reliez d'abord votre Nextcloud":"Télécharger l'annuaire (PDF)"}
  $("annAdmin").hidden=!isAdmin();$("alCard").hidden=!aRole("annuaire");
  const SECS=annFusion(ANN?annVue(ANN):[]);
  $("annMaj").textContent=ANN?"Mis à jour le "+new Date(ANN.le).toLocaleDateString("fr-FR",{day:"numeric",month:"long",year:"numeric"})+(ANN.source?" · "+ANN.source:""):"";
  const chips=$("annChips");chips.textContent="";const vide=!SECS.length;$("annEmpty").hidden=!vide;$("annQ").hidden=vide;chips.hidden=vide;
  const L=$("annList");L.textContent="";if(vide)return;
  if(annSec>=SECS.length)annSec=-1;
  [["Tout",-1],...SECS.map((s,i)=>[s.title,i])].forEach(([t,i])=>{const b=mk("button",{type:"button",text:t,"aria-pressed":String(i===annSec)},chips);b.onclick=()=>{annSec=i;renderAnn()}});
  const q=normS($("annQ").value.trim());let n=0;
  SECS.forEach((s,si)=>{if(annSec>=0&&si!==annSec)return;
    const contact=s.cols.map(c=>ANN_CONTACT.test(c));const nameI=Math.max(0,s.cols.findIndex(c=>/nom|repr[ée]sentant/i.test(c)));
    const commun=s.cols.map((c,i)=>contact[i]&&s.rows.length>1&&s.rows.every(r=>r[i]&&r[i]===s.rows[0][i]));
    const rows=s.rows.filter(r=>!q||normS(r.join(" ")+" "+s.title).includes(q));if(!rows.length)return;
    const h=mk("h3",{class:"annH",text:s.title},L);if(s.prive)mk("p",{class:"note annPriv",text:"🔒 Liste interne, non visible par l'opposition"},L);
    s.cols.forEach((c,i)=>{if(commun[i]){const p=mk("p",{class:"note annCommun"},L);p.append(c+" : ");linkify(s.rows[0][i],p)}});
    const hue=AV_COL[si%AV_COL.length];
    rows.forEach(r=>{n++;const card=mk("div",{class:"card annCard"},L);const top=mk("div",{class:"annTop"},card);
      const nom=(r[nameI]||"").replace(/\n/g," ")||"—";const cle=normS(nom).replace(/[^a-z0-9]+/g," ").trim();const ph=PHOTOS[cle];
      const av=mk(ANN_EDIT?"button":"div",ANN_EDIT?{class:"av",type:"button","aria-label":"Photo de "+nom}:{class:"av","aria-hidden":"true"},top);av.style.setProperty("--avc",hue);
      if(ph)mk("img",{src:ph,alt:""},av);else av.textContent=initiales(nom);
      if(ANN_EDIT)av.onclick=()=>{$("annPhoto").dataset.cle=cle;$("annPhoto").click()};
      const id=mk("div",{class:"annId"},top);mk("b",{class:"annT",text:nom},id);
      const sub=s.cols.map((c,i)=>i!==nameI&&!contact[i]&&r[i]?r[i].replace(/\n/g," "):"").filter(Boolean).join(" · ");if(sub)mk("span",{class:"annS",text:sub},id);
      if(ANN_EDIT&&ph){const x=mk("button",{class:"annDel",type:"button",text:"Retirer la photo"},id);x.onclick=()=>photoMaj(cle,null)}
      const act=mk("div",{class:"annAct"},top);const own=s.cols.map((c,i)=>commun[i]?"":r[i]||"");
      const tel=(own.filter((v,i)=>/portable/i.test(s.cols[i])).join(" ").match(TEL_RE)||own.join(" ").match(TEL_RE)||[])[0];
      const mail=(own.join(" ").match(MAIL_RE)||[])[0];
      if(tel)mk("a",{class:"rb",href:"tel:"+tel.replace(/[^\d+]/g,""),"aria-label":"Appeler "+nom,html:svg(I.phone)},act);
      if(mail)mk("a",{class:"rb",href:"mailto:"+mail,"aria-label":"Écrire à "+nom,html:svg(I.mail)},act);
      const more=mk("div",{class:"annMore"},card);
      s.cols.forEach((c,i)=>{if(!contact[i]||commun[i]||!r[i])return;const d=mk("div",{class:"annC"},more);mk("small",{text:c},d);const v=mk("span",{},d);linkify(r[i],v)});
      if(!more.children.length)more.remove()});
  });
  $("annNone").hidden=vide||n>0;
}
$("annQ").oninput=renderAnn;
$("annEdit").onclick=()=>{ANN_EDIT=!ANN_EDIT;$("annEdit").textContent=ANN_EDIT?"Terminer les photos":"Ajouter des photos";renderAnn();if(ANN_EDIT){toast("Touchez la pastille d'une personne");window.scrollTo({top:0,behavior:"smooth"})}};
$("annPhoto").onchange=async ev=>{const f=ev.target.files[0];ev.target.value="";if(!f)return;let d;try{d=await photoReduite(f)}catch(e){toast("Image illisible");return}photoMaj(ev.target.dataset.cle,d)};
$("annFile").onchange=async ev=>{
  const f=ev.target.files[0];ev.target.value="";if(!f)return;
  let a;try{a=await lireAnnuaire(f)}catch(e){toast(e.message||"Lecture impossible");return}
  const nb=a.sections.reduce((t,s)=>t+s.rows.length,0);
  if(LIVE){try{await rpc("portail_annuaire_maj",{p_data:a})}catch(e){toast("Enregistrement refusé : "+errTxt(e));return}}
  ANN=a;LS.set(".annu",a);annSec=-1;renderAnn();toast("Annuaire mis à jour : "+a.sections.length+" rubriques, "+nb+" lignes");
};
