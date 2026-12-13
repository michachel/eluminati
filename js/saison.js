/* Élu'minati : bandeau de saison (couleurs + petit décor animé selon la période).
   Désactivable dans Réglages > Apparence (réglage propre à chaque appareil).
   Aperçu forcé possible avec ?saison=noel|hiver|printemps|ete|automne dans l'adresse. */
const SAISONS={
  noel:{nom:"Noël"},hiver:{nom:"Hiver"},printemps:{nom:"Printemps"},ete:{nom:"Été"},automne:{nom:"Automne"}
};
function saisonDuJour(d){
  d=d||new Date();const m=d.getMonth()+1,j=d.getDate(),v=m*100+j;
  if(v>=1201||v<=106)return"noel";
  if(v<320)return"hiver";
  if(v<621)return"printemps";
  if(v<923)return"ete";
  return"automne";
}
function saisonChoisie(){
  const q=new URLSearchParams(location.search).get("saison");
  if(q&&SAISONS[q])return q;
  return LS.get(".saison")==="non"?null:saisonDuJour();
}
function hasard(a,b){return a+Math.random()*(b-a)}
function saisonDecor(s){
  const p=[];
  const chute=(n,f)=>{for(let i=0;i<n;i++)p.push(f(i))};
  const st=(o)=>Object.entries(o).map(([k,v])=>k+":"+v).join(";");
  if(s==="hiver"||s==="noel"){
    chute(s==="noel"?14:22,()=>{const t=hasard(2,5).toFixed(1);
      return`<i class="sz flo" style="${st({left:hasard(0,100).toFixed(1)+"%",width:t+"px",height:t+"px",opacity:hasard(.45,.95).toFixed(2),"animation-duration":hasard(5,11).toFixed(1)+"s","animation-delay":"-"+hasard(0,11).toFixed(1)+"s"})}"></i>`});
  }
  if(s==="hiver"){
    p.push(`<svg class="sz colline" viewBox="0 0 200 40" preserveAspectRatio="none"><path d="M0 40V26C30 14 55 12 85 22S140 8 200 18V40Z" fill="#fff" opacity=".22"/><path d="M60 40V30c25-9 50-10 80-2s45-4 60-8V40Z" fill="#fff" opacity=".3"/></svg>`);
  }
  if(s==="noel"){
    const coul=["#ffd84d","#ff6b6b","#7ee081","#6cc6ff","#ffffff"];
    p.push(`<svg class="sz guirlande" viewBox="0 0 200 18" preserveAspectRatio="none"><path d="M0 4C30 14 60 14 100 6S170 14 200 4" stroke="#0b3d22" stroke-width="1.2" vector-effect="non-scaling-stroke" fill="none" opacity=".6"/></svg>`);
    const fil=x=>{const t=x/200;return 18-(t<.5?(4+3*(1-Math.pow(2*t-1,2))*3.2):(6+ (1-Math.pow(4*t-3,2))*3.2*(t>.5?1:0)))};
    for(let i=0;i<13;i++){const x=8+i*15.3;
      p.push(`<i class="sz lum" style="left:calc(${(x/2).toFixed(1)}% - 3px);bottom:${(2+fil(x)-6).toFixed(1)}px;background:${coul[i%coul.length]};color:${coul[i%coul.length]};animation-delay:${(i%5)*.35}s"></i>`)}
    p.push(`<svg class="sz etoile" viewBox="0 0 24 24"><path d="M12 2l2.6 6.6L21.5 9l-5.3 4.5L18 20.5 12 16.8 6 20.5l1.8-7L2.5 9l6.9-.4z" fill="#ffd84d"/></svg>`);
  }
  if(s==="printemps"){
    chute(12,()=>`<i class="sz petale" style="${st({left:hasard(30,100).toFixed(1)+"%","animation-duration":hasard(7,13).toFixed(1)+"s","animation-delay":"-"+hasard(0,13).toFixed(1)+"s",transform:"rotate("+hasard(0,360).toFixed(0)+"deg)"})}"></i>`);
    let fl="";[[150,14],[172,30],[128,34],[188,10],[160,44]].forEach(([x,y],i)=>{
      fl+=`<g transform="translate(${x} ${y})">${[0,72,144,216,288].map(a=>`<ellipse rx="3.4" ry="5.6" cy="-5" transform="rotate(${a})" fill="${i%2?"#ffd1e3":"#ffe6f0"}"/>`).join("")}<circle r="2.2" fill="#ffcf4d"/></g>`});
    p.push(`<svg class="sz branche" viewBox="0 0 200 60" preserveAspectRatio="xMaxYMid meet"><path d="M205 2C180 12 160 22 140 40M172 16c-4 8-6 14-4 24M150 31c-10 0-18 3-26 8" stroke="#5b3a29" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".75"/>${fl}</svg>`);
  }
  if(s==="ete"){
    let r="";for(let i=0;i<12;i++)r+=`<rect x="-1.6" y="-44" width="3.2" height="12" rx="1.6" transform="rotate(${i*30})" fill="#ffe27a"/>`;
    p.push(`<svg class="sz soleil" viewBox="-50 -50 100 100"><g class="rayons">${r}</g><circle r="24" fill="#ffd23f"/><circle r="24" fill="url(#sg)"/><defs><radialGradient id="sg" cx=".35" cy=".35"><stop offset="0" stop-color="#fff6c4"/><stop offset="1" stop-color="#ffb627" stop-opacity="0"/></radialGradient></defs></svg>`);
    p.push(`<svg class="sz vague" viewBox="0 0 400 20" preserveAspectRatio="none"><path d="M0 10Q25 0 50 10T100 10T150 10T200 10T250 10T300 10T350 10T400 10V20H0Z" fill="#fff" opacity=".25"/></svg>`);
  }
  if(s==="automne"){
    const cf=["#ffb03a","#e8582c","#f5d04b","#c0392b","#d9822b"];
    chute(11,(i)=>`<svg class="sz feuille" viewBox="0 0 20 20" style="${st({left:hasard(0,100).toFixed(1)+"%",width:hasard(11,17).toFixed(0)+"px","animation-duration":hasard(7,12).toFixed(1)+"s","animation-delay":"-"+hasard(0,12).toFixed(1)+"s"})}"><path d="M10 1C14 4 18 8 17 13c-1 4-5 6-7 6S4 17 3 13C2 8 6 4 10 1z" fill="${cf[i%cf.length]}"/><path d="M10 3v16" stroke="rgba(0,0,0,.25)" stroke-width=".8"/></svg>`);
  }
  return p.join("");
}
function appliquerSaison(){
  const h=document.querySelector("header.top");if(!h)return;
  const s=saisonChoisie();
  h.querySelector(".saisonDeco")?.remove();
  if(!s){delete h.dataset.saison;return}
  h.dataset.saison=s;
  const d=document.createElement("div");d.className="saisonDeco";d.setAttribute("aria-hidden","true");d.innerHTML=saisonDecor(s);
  h.prepend(d);
}
function saisonSeg(){
  const cur=LS.get(".saison")==="non"?"non":"oui";
  document.querySelectorAll("#stSaison button").forEach(b=>{b.setAttribute("aria-pressed",String(b.dataset.s===cur));
    b.onclick=()=>{LS.set(".saison",b.dataset.s==="non"?"non":null);appliquerSaison();saisonSeg()}});
  const n=$("stSaisonNom");if(n)n.textContent=SAISONS[saisonDuJour()].nom;
}
appliquerSaison();
