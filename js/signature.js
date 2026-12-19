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
/* 3.21 (Micha) : bandeau de fêtes à droite de la signature (choisi au-dessus du blason). */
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
  sigCouls();sigPrev();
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
function sigPrev(){$("sgPrev").innerHTML=sigHtml()}
async function copyRich(html){const box=$("sgPrev");
  try{if(window.ClipboardItem&&navigator.clipboard?.write){await navigator.clipboard.write([new ClipboardItem({"text/html":new Blob([html],{type:"text/html"}),"text/plain":new Blob([box.innerText],{type:"text/plain"})})]);return true}}catch(e){}
  try{const r=document.createRange();r.selectNodeContents(box);const s=getSelection();s.removeAllRanges();s.addRange(r);const ok=document.execCommand("copy");s.removeAllRanges();return ok}catch(e){return false}
}
$("sgCopy").onclick=async()=>toast(await copyRich(sigHtml())?"Signature copiée":"Copie impossible : sélectionnez-la à la main");
$("sgCopyHtml").onclick=async()=>{try{await navigator.clipboard.writeText(sigHtml());toast("Code HTML copié")}catch(e){toast("Copie impossible")}};

