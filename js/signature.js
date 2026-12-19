/* Élu'minati · js/signature.js : Signature de mail.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* Signature */
const SIG_ANIMS=[["","Fixe"],["pivert","Pivert"],["papillon","Papillon"],["cigogne","Cigogne"],["flocons","Flocons"],["feu","Feu d'artifice"],["reflet","Reflet"],["noel","Noël"],["automne","Automne"],["ete","Été"],["cargo","A400M"],["rugby","Rugby"],["tirelire","Tirelire"]];
const sigAnim=()=>{const a=LS.get(".sigAnim");return SIG_ANIMS.some(x=>x[0]&&x[0]===a)?a:""};
const LOGO_URL=()=>new URL(sigAnim()?"logo-"+sigAnim()+".gif":"logo.png",location.href).href;
const SIG_COULS=[["#0e69bd","Bleu Cépet"],["#0e5a43","Vert"],["#c60d0d","Rouge du blason"],["#b08d00","Or du blason"],["#1d2b24","Gris foncé"]];
const sigCoul=()=>{const c=(LS.get(".sigCoul")||"#0e69bd");return /^#[0-9a-f]{6}$/i.test(c)?c:"#0e69bd"};
function sigFonce(h,k){const n=parseInt(h.slice(1),16);const f=x=>Math.round(x*k).toString(16).padStart(2,"0");return "#"+f(n>>16)+f((n>>8)&255)+f(n&255)}
function sigCouls(){const B=$("sgCols");B.textContent="";const cur=sigCoul();
  SIG_COULS.forEach(([c,n])=>{const b=mk("button",{type:"button","aria-label":n,title:n,"aria-pressed":String(c===cur)},B);b.style.background=c;b.onclick=()=>{LS.set(".sigCoul",c);sigCouls();sigPrev()}});
  const i=mk("input",{type:"color","aria-label":"Autre couleur",title:"Autre couleur"},B);i.value=cur;i.oninput=()=>{LS.set(".sigCoul",i.value);sigPrev()};i.onchange=()=>sigCouls()}
/* 3.21 (Micha) : bandeau de fêtes à droite de la signature, et signatures en lot pour les agents (admin). */
const SIG_BANDS=[["","Aucun"],["fetes","Joyeuses fêtes"],["voeux","Meilleurs vœux 2027"]];
const sigBand=()=>{const a=LS.get(".sigBand");return SIG_BANDS.some(x=>x[0]&&x[0]===a)?a:""};
const BAND_URL=()=>new URL("bandeau-"+sigBand()+".gif",location.href).href;
const sigSite=()=>LS.get(".sigSite")!==false;
function sigHtmlDe(p){
  const n=esc(p.name||"Prénom Nom"),r=esc(p.role||""),t=esc(p.tel||""),m=esc(p.mail||""),c=sigCoul();
  return '<table cellpadding="0" cellspacing="0" border="0" style="font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#222;line-height:1.4">'+
   '<tr><td style="padding-right:14px;border-right:3px solid '+c+';vertical-align:top"><img src="'+esc(LOGO_URL())+'" width="'+(sigAnim()?105:48)+'"'+(sigAnim()?' height="75"':'')+' alt="Blason de Cépet" style="display:block;border:0"></td>'+
   '<td style="padding-left:14px;vertical-align:top"><div style="font-size:15px;font-weight:bold;color:'+sigFonce(c,.85)+'">'+n+'</div>'+
   (r?'<div>'+r+'</div>':'')+'<div style="color:#555">Mairie de Cépet</div>'+
   (t?'<div style="margin-top:4px">Tél. '+t+'</div>':'')+(m?'<div><a href="mailto:'+m+'" style="color:'+c+';text-decoration:none">'+m+'</a></div>':'')+
   (sigSite()?'<div><a href="https://www.cepet.fr" style="color:'+c+';text-decoration:none">www.cepet.fr</a></div>':'')+
   '</td>'+(sigBand()?'<td style="padding-left:18px;vertical-align:middle"><img src="'+esc(BAND_URL())+'" width="220" height="85" alt="'+esc(SIG_BANDS.find(x=>x[0]===sigBand())[1])+'" style="display:block;border:0;border-radius:6px"></td>':'')+
   '</tr></table>';
}
function sigHtml(){return sigHtmlDe({name:$("sgName").value,role:$("sgRole").value,tel:$("sgTel").value,mail:$("sgMail").value})}
let sigReady=false;
function sigInit(){
  if(!sigReady){sigReady=true;$("sgName").value=D.profile.name;$("sgRole").value=D.profile.role;$("sgTel").value=D.profile.tel||"";$("sgMail").value=D.profile.mail||"";
    ["sgName","sgRole","sgTel","sgMail"].forEach(id=>$(id).addEventListener("input",()=>{sigPrev();D.profile.tel=$("sgTel").value;D.profile.mail=$("sgMail").value;save()}))}
  sigAnimSeg();sigBandSeg();$("sgSite").checked=sigSite();
  sigCouls();sigPrev();$("sgLotCard").hidden=!isAdmin();if(isAdmin()){lotRendu();annLoad().then(lotRendu)}
}
$("sgSite").onchange=()=>{LS.set(".sigSite",$("sgSite").checked);sigPrev()};
function sigBandSeg(){const B=$("sgBand");B.textContent="";const cur=sigBand();
  SIG_BANDS.forEach(([a,n])=>{const b=mk("button",{type:"button","aria-pressed":String(a===cur)},B);
    if(a)mk("img",{alt:"",width:"110",height:"43",loading:"lazy",src:"bandeau-"+a+".png"},b);else mk("span",{class:"sgSans",text:"—"},b);mk("span",{text:n},b);
    b.onclick=()=>{LS.set(".sigBand",a||null);[...B.children].forEach(x=>x.setAttribute("aria-pressed",String(x===b)));sigPrev()}})}
function sigAnimSeg(){const B=$("sgAnim");B.textContent="";const cur=sigAnim();
  SIG_ANIMS.forEach(([a,n])=>{const b=mk("button",{type:"button","aria-pressed":String(a===cur)},B);
    mk("img",{alt:"",width:"84",height:"60",loading:"lazy",src:a?"blasons-mini/"+a+".png":"logo.png"},b);mk("span",{text:n},b);
    b.onclick=()=>{LS.set(".sigAnim",a||null);[...B.children].forEach(x=>x.setAttribute("aria-pressed",String(x===b)));sigPrev()}})}
function sigPrev(){$("sgPrev").innerHTML=sigHtml();if(isAdmin()&&!$("sgLotCard").hidden)lotRendu()}
async function copyRich(html,box){box=box||$("sgPrev");
  try{if(window.ClipboardItem&&navigator.clipboard?.write){await navigator.clipboard.write([new ClipboardItem({"text/html":new Blob([html],{type:"text/html"}),"text/plain":new Blob([box.innerText],{type:"text/plain"})})]);return true}}catch(e){}
  try{const r=document.createRange();r.selectNodeContents(box);const s=getSelection();s.removeAllRanges();s.addRange(r);const ok=document.execCommand("copy");s.removeAllRanges();return ok}catch(e){return false}
}
$("sgCopy").onclick=async()=>toast(await copyRich(sigHtml())?"Signature copiée":"Copie impossible : sélectionnez-la à la main");
$("sgCopyHtml").onclick=async()=>{try{await navigator.clipboard.writeText(sigHtml());toast("Code HTML copié")}catch(e){toast("Copie impossible")}};

/* ---------- Signatures en lot (admin) : reprises de l'annuaire (3.21, demande Micha : automatique, tout coché par défaut)
   + personnes ajoutées à la main (collage Excel, une par ligne). ---------- */
let LOT=[];
const LOT_TEL=/(?:\+33 ?|0)[1-9](?:[ .\-]?\d{2}){4}/;
const lotOff=()=>LS.get(".sigLotOff")||[];                       // rubriques décochées (par titre)
const LOT_DECOCHE=/b[aâ]timent|partag|opposition/i;               // pas des agents ni des élus de la majorité : décochées au départ
function lotRubriques(){if(!ANN)return[];
  return annVue(ANN).filter(s=>!/diffusion/i.test(s.title)).map(s=>{
    const nameI=s.cols.findIndex(c=>/nom|repr[ée]sentant/i.test(c));if(nameI<0)return null;
    const ci=re=>s.cols.findIndex(c=>re.test(c)),mI=ci(/mail/i),fI=ci(/fixe/i),pI=ci(/portable/i);
    const autres=s.cols.map((c,i)=>i).filter(i=>i!==nameI&&!ANN_CONTACT.test(s.cols[i])&&!/^groupe$/i.test(s.cols[i].trim()));
    const service=/service/i.test(s.title),elu=/[ée]lu/i.test(s.title);
    const gens=s.rows.map(r=>{const name=String(r[nameI]||"").replace(/\s*\n\s*/g," ").trim();if(!name)return null;
      let role=autres.map(i=>String(r[i]||"").split("\n").map(x=>x.trim()).filter(Boolean).join(" · ")).filter(Boolean).join(" · ");
      if(service&&role&&!/^service/i.test(role))role="Service "+role;
      if(!role&&elu)role="Conseil municipal";
      const tel=((fI>=0&&String(r[fI]||"").match(LOT_TEL))||(pI>=0&&String(r[pI]||"").match(LOT_TEL))||[])[0]||"";
      const mail=((mI>=0&&String(r[mI]||"").match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i))||[])[0]||"";
      return {name,role,tel,mail}}).filter(Boolean);
    return gens.length?{title:s.title,gens}:null}).filter(Boolean)}
function lotLire(txt){const out=[];
  String(txt||"").split(/\r?\n/).forEach(l=>{const c=l.split(/\t|;/).map(x=>x.trim()).filter(Boolean);if(!c.length)return;
    const mail=c.find(x=>/@/.test(x))||"",tel=c.find(x=>x!==mail&&LOT_TEL.test(x))||"",reste=c.filter(x=>x!==mail&&x!==tel);
    if(!mail&&!tel&&reste.some(x=>/^(nom|pr[ée]nom|mail|courriel|t[ée]l)/i.test(x)))return; // ligne d'en-tête
    if(reste[0])out.push({name:reste[0],role:reste.slice(1).join(" · "),tel,mail})});
  return out}
const lotNomFichier=p=>("Signature - "+p.name).replace(/[\\/:*?"<>|]+/g," ").replace(/\s+/g," ").trim()+".htm";
const lotPage=(titre,corps)=>'<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>'+esc(titre)+'</title></head><body>'+corps+'</body></html>';
const lotCle=p=>normS(p.name+"|"+p.mail);
/* Une personne est gardée par défaut si son adresse est en @cepet.fr (pas l'école, ni la police intercommunale) */
function lotGarde(p){const k=lotCle(p);if((LS.get(".sigLotEx")||[]).includes(k))return false;if((LS.get(".sigLotIn")||[]).includes(k))return true;return !p.mail||/@cepet\.fr$/i.test(p.mail)}
function lotCoche(t){const o=lotOff();return o.includes(t)?false:(LS.get(".sigLotOn")||[]).includes(t)?true:!LOT_DECOCHE.test(t)}
function lotRendu(){
  const R=lotRubriques(),C=$("sgLotRub");C.textContent="";$("sgLotVide").hidden=!!R.length;
  R.forEach(r=>{const l=mk("label",{class:"chk"},C);const i=mk("input",{type:"checkbox"},l);i.checked=lotCoche(r.title);l.append(" "+r.title+" ("+r.gens.length+")");
    i.onchange=()=>{const on=new Set(LS.get(".sigLotOn")||[]),off=new Set(lotOff());if(i.checked){off.delete(r.title);on.add(r.title)}else{on.delete(r.title);off.add(r.title)}
      LS.set(".sigLotOn",[...on]);LS.set(".sigLotOff",[...off]);lotRendu()}});
  const vus=new Set(),tous=[];
  R.filter(r=>lotCoche(r.title)).forEach(r=>r.gens.forEach(p=>{const k=normS(p.name+"|"+p.mail);if(!vus.has(k)){vus.add(k);tous.push(p)}})); // même personne, autre boîte (urbanisme, associations) = autre signature
  lotLire($("sgLotTxt").value).forEach(p=>tous.push(p));
  LOT=tous.filter(lotGarde);
  const B=$("sgLotList");B.textContent="";$("sgLotZip").disabled=!LOT.length;
  $("sgLotNb").textContent=LOT.length?LOT.length+" signature"+(LOT.length>1?"s":"")+" sur "+tous.length+", avec la couleur, le blason et le bandeau choisis plus haut":"Aucune personne cochée";
  tous.forEach(p=>{const ok=lotGarde(p);const c=mk("div",{class:"sgLotIt"+(ok?"":" off")},B);
    const h=mk("div",{class:"sgLotH"},c);const l=mk("label",{class:"chk"},h);const i=mk("input",{type:"checkbox"},l);i.checked=ok;l.append(" "+p.name+(p.mail?" · "+p.mail:""));
    i.onchange=()=>{const k=lotCle(p),ex=new Set(LS.get(".sigLotEx")||[]),inc=new Set(LS.get(".sigLotIn")||[]);
      if(i.checked){ex.delete(k);inc.add(k)}else{inc.delete(k);ex.add(k)}LS.set(".sigLotEx",[...ex]);LS.set(".sigLotIn",[...inc]);lotRendu()};
    if(!ok)return;
    const b=mk("button",{class:"btn mini",type:"button",text:"Copier"},h);const pv=mk("div",{class:"sigprev",html:sigHtmlDe(p)},c);
    b.onclick=async()=>toast(await copyRich(sigHtmlDe(p),pv)?"Signature de "+p.name+" copiée":"Copie impossible")})}
let lotT=0;$("sgLotTxt").oninput=()=>{clearTimeout(lotT);lotT=setTimeout(lotRendu,400)};
/* Zip sans compression, écrit à la main (aucune bibliothèque) */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC_T[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0};
function zipStore(files){const enc=new TextEncoder(),parts=[],cen=[];let off=0;
  const h=(n,o)=>{const b=new Uint8Array(n);const v=new DataView(b.buffer);return[b,v]};
  files.forEach(f=>{const nm=enc.encode(f.name),data=enc.encode(f.data),crc=crc32(data);
    const [l,lv]=h(30+nm.length);lv.setUint32(0,0x04034b50,true);lv.setUint16(4,20,true);lv.setUint16(6,0x0800,true);lv.setUint32(14,crc,true);lv.setUint32(18,data.length,true);lv.setUint32(22,data.length,true);lv.setUint16(26,nm.length,true);l.set(nm,30);
    const [c,cv]=h(46+nm.length);cv.setUint32(0,0x02014b50,true);cv.setUint16(4,20,true);cv.setUint16(6,20,true);cv.setUint16(8,0x0800,true);cv.setUint32(16,crc,true);cv.setUint32(20,data.length,true);cv.setUint32(24,data.length,true);cv.setUint16(28,nm.length,true);cv.setUint32(42,off,true);c.set(nm,46);
    parts.push(l,data);cen.push(c);off+=l.length+data.length});
  const cl=cen.reduce((a,c)=>a+c.length,0);const [e,ev]=h(22);ev.setUint32(0,0x06054b50,true);ev.setUint16(8,files.length,true);ev.setUint16(10,files.length,true);ev.setUint32(12,cl,true);ev.setUint32(16,off,true);
  return new Blob([...parts,...cen,e],{type:"application/zip"})}
$("sgLotZip").onclick=()=>{if(!LOT.length)return;const vus={};
  const files=LOT.map(p=>{let n=lotNomFichier(p);vus[n]=(vus[n]||0)+1;if(vus[n]>1)n=n.replace(/\.htm$/," ("+(p.mail.split("@")[0]||vus[n])+").htm");return{name:n,data:lotPage("Signature de "+p.name,sigHtmlDe(p))}});
  const tout=LOT.map(p=>'<h2 style="font:bold 16px Arial,sans-serif;color:#555;margin:28px 0 8px">'+esc(p.name)+'</h2><div style="border:1px dashed #bbb;padding:14px;display:inline-block">'+sigHtmlDe(p)+'</div>').join("");
  files.unshift({name:"Toutes les signatures.html",data:lotPage("Signatures de la mairie de Cépet",'<p style="font:14px Arial,sans-serif">Pour chaque personne : sélectionnez sa signature dans le cadre, copiez-la, puis collez-la dans les réglages de signature de sa messagerie.</p>'+tout)});
  const a=mk("a",{href:URL.createObjectURL(zipStore(files)),download:"signatures-cepet.zip"},document.body);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000);toast("Fichier zip téléchargé")};
