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
   '<tr><td valign="top" style="padding-right:14px;vertical-align:top"><img src="'+esc(LOGO_URL())+'" width="'+(sigAnim()?105:48)+'"'+(sigAnim()?' height="75"':'')+' alt="Blason de Cépet" style="display:block;border:0"></td>'+
   /* 3.21.3 : trait vertical = cellule colorée (plus de border-right, mal recopiée par Outlook sur Android : grande barre à droite) */
   '<td width="3" bgcolor="'+c+'" style="width:3px;min-width:3px;background-color:'+c+';font-size:1px;line-height:1px">&nbsp;</td>'+
   '<td valign="top" style="padding-left:14px;vertical-align:top"><div style="font-size:15px;font-weight:bold;color:'+sigFonce(c,.85)+'">'+n+'</div>'+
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


/* 3.21.1 (Micha) : la signature en une seule image (PNG fixe, ou GIF animé), même mise en page que le HTML */
const sigImg=src=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=src});
function sigMise(){
  const c=sigCoul(),F="Arial, Helvetica, sans-serif";
  const lignes=[[$("sgName").value||"Prénom Nom","bold 15px",sigFonce(c,.85),0],[$("sgRole").value,"13px","#222",0],["Mairie de Cépet","13px","#555",0],
    [$("sgTel").value?"Tél. "+$("sgTel").value:"","13px","#222",4],[$("sgMail").value,"13px",c,0],[sigSite()?"www.cepet.fr":"","13px",c,0]].filter(l=>l[0]).map(([t,f,col,mt])=>({t,f:f+" "+F,col,mt,h:parseInt(f.match(/\d+/))*1.4}));
  const m=document.createElement("canvas").getContext("2d");let tw=0,th=0;lignes.forEach(l=>{m.font=l.f;tw=Math.max(tw,m.measureText(l.t).width);th+=l.mt+l.h});
  return {c,lignes,th,tw};
}
/* Dessine la signature sur g (1 unité = 1 px CSS) avec l'image du blason et celle du bandeau données (image ou canvas) */
function sigDessin(g,M,logo,lw,lh,band){
  const P=10,xT=P+lw+14+3+14,xB=xT+Math.ceil(M.tw)+18,W=Math.ceil(band?xB+220+P:xT+M.tw+P),H=Math.ceil(Math.max(M.th,lh,band?85:0)+2*P);
  if(!g)return {W,H};
  g.fillStyle="#fff";g.fillRect(0,0,W,H);g.drawImage(logo,P,P,lw,lh);
  g.fillStyle=M.c;g.fillRect(P+lw+14,P,3,Math.max(M.th,lh));
  let y=P;g.textBaseline="middle";M.lignes.forEach(l=>{y+=l.mt;g.font=l.f;g.fillStyle=l.col;g.fillText(l.t,xT,y+l.h/2);y+=l.h});
  if(band){const by=(H-85)/2;g.save();g.beginPath();g.roundRect?g.roundRect(xB,by,220,85,6):g.rect(xB,by,220,85);g.clip();g.drawImage(band,xB,by,220,85);g.restore()}
  return {W,H};
}
const sigTaille=logo=>sigAnim()?[105,75]:[48,Math.round(48*(logo.naturalHeight||logo.height)/(logo.naturalWidth||logo.width))];
async function sigPng(){
  const K=2,M=sigMise(),logo=await sigImg(LOGO_URL()),band=sigBand()?await sigImg("bandeau-"+sigBand()+".png"):null;const [lw,lh]=sigTaille(logo);
  const {W,H}=sigDessin(null,M,logo,lw,lh,band);const cv=document.createElement("canvas");cv.width=W*K;cv.height=H*K;const g=cv.getContext("2d");g.scale(K,K);
  sigDessin(g,M,logo,lw,lh,band);return new Promise(ok=>cv.toBlob(ok,"image/png"));
}
/* ----- GIF animé : images du blason et du bandeau lues avec ImageDecoder, puis GIF écrit à la main (palette commune, LZW) ----- */
async function gifImages(url){
  const d=new ImageDecoder({data:await (await fetch(url)).arrayBuffer(),type:"image/gif"});await d.tracks.ready;
  const n=d.tracks.selectedTrack.frameCount,out=[];
  for(let i=0;i<n;i++){const {image}=await d.decode({frameIndex:i});const c=document.createElement("canvas");c.width=image.displayWidth;c.height=image.displayHeight;
    c.getContext("2d").drawImage(image,0,0);out.push({c,ms:Math.max(20,(image.duration||100000)/1000)});image.close()}
  d.close();return out;
}
function gifPalette(datas){
  const cnt=new Map();datas.forEach(d=>{for(let i=0;i<d.length;i+=12){const k=((d[i]>>3)<<10)|((d[i+1]>>3)<<5)|(d[i+2]>>3);const e=cnt.get(k);if(e){e[0]++;e[1]+=d[i];e[2]+=d[i+1];e[3]+=d[i+2]}else cnt.set(k,[1,d[i],d[i+1],d[i+2]])}});
  const pal=[[255,255,255]].concat([...cnt.values()].sort((a,b)=>b[0]-a[0]).slice(0,254).map(e=>[e[1]/e[0]|0,e[2]/e[0]|0,e[3]/e[0]|0])); // 255 = transparent (pixel inchangé)
  while(pal.length<256)pal.push([0,0,0]);return pal;
}
function gifIndexer(pal){const cache=new Uint16Array(32768).fill(65535);
  return(r,g,b)=>{const k=((r>>3)<<10)|((g>>3)<<5)|(b>>3);let v=cache[k];if(v!==65535)return v;let best=0,bd=1e9;
    for(let i=0;i<255;i++){const p=pal[i],dr=p[0]-r,dg=p[1]-g,db=p[2]-b,dd=dr*dr*2+dg*dg*4+db*db*3;if(dd<bd){bd=dd;best=i}}cache[k]=best;return best}}
function gifLzw(px){ // codes LZW du GIF, taille minimale 8 bits
  const out=[];let cur=0,nb=0;const put=(code,size)=>{cur|=code<<nb;nb+=size;while(nb>=8){out.push(cur&255);cur>>>=8;nb-=8}};
  const CLR=256,EOI=257;let size=9,next=258,dict=new Map();put(CLR,size);let w=px[0];
  for(let i=1;i<px.length;i++){const k=px[i],key=w*256+k;const f=dict.get(key);
    if(f!==undefined){w=f;continue}
    put(w,size);if(next<4096){dict.set(key,next++);if(next>(1<<size)&&size<12)size++}else{put(CLR,size);dict=new Map();size=9;next=258}
    w=k}
  put(w,size);put(EOI,size);if(nb>0)out.push(cur&255);
  const b=[8];for(let i=0;i<out.length;i+=255){const s=out.slice(i,i+255);b.push(s.length,...s)}b.push(0);return b;
}
function gifEcrire(W,H,frames,pal){
  const b=[],u16=v=>b.push(v&255,(v>>8)&255),txt=t=>{for(const ch of t)b.push(ch.charCodeAt(0))};
  txt("GIF89a");u16(W);u16(H);b.push(0xF7,0,0);pal.forEach(p=>b.push(p[0],p[1],p[2]));
  b.push(0x21,0xFF,11);txt("NETSCAPE2.0");b.push(3,1);u16(0);b.push(0);           // en boucle (3.21.4, demande Micha)
  const parts=[new Uint8Array(b)];
  frames.forEach(f=>{const h=[0x21,0xF9,4,f.tr?5:4,f.cs&255,(f.cs>>8)&255,255,0,0x2C,0,0,0,0,W&255,W>>8,H&255,H>>8,0];parts.push(new Uint8Array(h),new Uint8Array(gifLzw(f.px)))});
  parts.push(new Uint8Array([0x3B]));return new Blob(parts,{type:"image/gif"});
}
async function sigGif(){
  if(!window.ImageDecoder)throw new Error("navigateur trop ancien (essayez Chrome ou Edge)");
  const M=sigMise(),logo0=await sigImg(LOGO_URL()),[lw,lh]=sigTaille(logo0);
  const L=sigAnim()?await gifImages(LOGO_URL()):[{c:logo0,ms:1e9}],B=sigBand()?await gifImages("bandeau-"+sigBand()+".gif"):[null].map(()=>({c:null,ms:1e9}));
  const tot=a=>a.reduce((s,f)=>s+f.ms,0),TL=tot(L),TB=tot(B);
  const T=Math.min(8000,Math.max(TL<1e8?TL:0,TB<1e8?TB:0))||100;
  const at=(a,tt,t)=>{if(tt>=1e8)return 0;t%=tt;for(let i=0;i<a.length;i++){if(t<a[i].ms)return i;t-=a[i].ms}return a.length-1};
  const K=1.5,{W,H}=sigDessin(null,M,logo0,lw,lh,B[0].c),cw=Math.round(W*K),ch=Math.round(H*K);
  const cv=document.createElement("canvas");cv.width=cw;cv.height=ch;const g=cv.getContext("2d",{willReadFrequently:true});
  const seq=[];for(let t=0;t<T;t+=50){const k=[at(L,TL,t),at(B,TB,t)];const last=seq[seq.length-1];if(last&&last.k[0]===k[0]&&last.k[1]===k[1])last.ms+=50;else seq.push({k,ms:50})}
  const datas=seq.map(s=>{g.setTransform(K,0,0,K,0,0);sigDessin(g,M,L[s.k[0]].c,lw,lh,B[s.k[1]].c);return g.getImageData(0,0,cw,ch).data});
  const pal=gifPalette(datas),idx=gifIndexer(pal);
  let prev=null;const frames=datas.map((d,i)=>{const full=new Uint8Array(cw*ch);for(let j=0,p=0;j<full.length;j++,p+=4)full[j]=idx(d[p],d[p+1],d[p+2]);
    const px=prev?full.map((v,j)=>v===prev[j]?255:v):full;prev=full;return{px,tr:i>0,cs:Math.max(2,Math.round(seq[i].ms/10))}}); // seuls les pixels qui changent sont écrits
  return gifEcrire(cw,ch,frames,pal);
}
function sigTelecharger(b,ext){const n="signature-"+normS($("sgName").value||"cepet").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+"."+ext;
  const a=mk("a",{href:URL.createObjectURL(b),download:n},document.body);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}
$("sgPng").onclick=async()=>{try{sigTelecharger(await sigPng(),"png");toast("Image téléchargée")}catch(e){toast("Image impossible : "+(e&&e.message||"erreur"))}};
$("sgGif").onclick=async()=>{const bt=$("sgGif");bt.disabled=true;const t0=bt.textContent;bt.textContent="Fabrication du GIF…";
  try{sigTelecharger(await sigGif(),"gif");toast("GIF animé téléchargé")}catch(e){toast("GIF impossible : "+(e&&e.message||"erreur"))}finally{bt.disabled=false;bt.textContent=t0}};
