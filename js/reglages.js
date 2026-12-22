/* Élu'minati · js/reglages.js : Apparence, Réglages, Administration › Élus.
   Les fichiers js/ se partagent les mêmes variables : ils sont chargés dans l'ordre d'index.html. */
/* Apparence */
function applyTheme(t){const r=document.documentElement;if(t==="light"||t==="dark")r.dataset.theme=t;else delete r.dataset.theme;
  const dark=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.querySelector('meta[name="theme-color"]').content=dark?"#0b2a20":"#0e5a43"}
function themeSeg(){const cur=LS.get(".theme")||"auto";document.querySelectorAll("#stTheme button").forEach(b=>{b.setAttribute("aria-pressed",String(b.dataset.t===cur));b.onclick=()=>{LS.set(".theme",b.dataset.t==="auto"?null:b.dataset.t);applyTheme(b.dataset.t);themeSeg()}})}
applyTheme(LS.get(".theme")||"auto");

/* Réglages */
function listEditor(box,arr,fields){
  box.textContent="";
  arr.forEach((it,i)=>{const w=mk("div",{class:"setrow"},box);
    fields.forEach(([k,label,type])=>{const l=mk("label",{class:"f",text:label},w);const inp=mk(type==="area"?"textarea":"input",type==="area"?{}:{type:type||"text"},l);inp.value=it[k]||"";inp.oninput=()=>{it[k]=inp.value}});
    const b=mk("button",{class:"btn mini",type:"button",text:"Supprimer"},w);b.onclick=()=>{arr.splice(i,1);listEditor(box,arr,fields)}});
}
let draft;
function setInit(){
  draft=structuredClone(D);
  $("stProfile").hidden=LIVE;$("stReset").hidden=LIVE;themeSeg();saisonSeg();
  $("stWho").textContent=LIVE&&ME?"Connecté : "+(ME.nom||ME.email)+(ME.admin?" (administrateur)":""):"Mode démo";
  $("stName").value=draft.profile.name;$("stRole").value=draft.profile.role;
    $("stMail").value=draft.mail.url;$("stMailSrv").value=draft.mail.server;$("stCloud").value=draft.cloud.url;$("stAnnPdf").value=(draft.annuaire||{}).pdf||"";const dn=draft.nc||{};$("stNcActif").checked=!!dn.actif;$("stNcReserve").checked=dn.reserve!==false;$("stAides").value=(draft.aides||{}).dossier||"";const da=draft.affichage||{};$("stAffF").value=da.fichier||"";$("stAffY").value=da.annee||"";const db=draft.battues||{};$("stBatF").value=db.fichier||"";
  listEditor($("stCals"),draft.cals,[["name","Nom"],["url","Code d'intégration ou lien public","area"]]);
  listEditor($("stFaq"),draft.faq,[["q","Question"],["a","Réponse","area"],["tag","Thème"]]);
  const ot=Object.assign({},DEFAULTS.outils,draft.outils||{}),oa=ot.admin||{};$("otSite").value=ot.site||"";$("otAmetys").value=ot.ametys||"";$("otIntra").value=ot.intramuros||"";$("otLumi").value=ot.lumiplan||"";
  $("otAmetysA").checked=!!oa.ametys;$("otIntraA").checked=!!oa.intramuros;$("otLumiA").checked=!!oa.lumiplan;
  listEditor($("stLinks"),draft.links,[["name","Nom"],["desc","Sous-titre"],["url","Adresse","url"]]);
}
$("stName").onchange=$("stRole").onchange=()=>{D.profile.name=$("stName").value.trim()||"Prénom Nom";D.profile.role=$("stRole").value.trim();save();sigReady=false;toast("Profil enregistré")};
$("stCalAdd").onclick=()=>{draft.cals.push({name:"",url:""});listEditor($("stCals"),draft.cals,[["name","Nom"],["url","Code d'intégration ou lien public","area"]])};
$("stFaqAdd").onclick=()=>{draft.faq.push({q:"",a:"",tag:""});listEditor($("stFaq"),draft.faq,[["q","Question"],["a","Réponse","area"],["tag","Thème"]])};
$("stLinkAdd").onclick=()=>{draft.links.push({name:"",desc:"",url:""});listEditor($("stLinks"),draft.links,[["name","Nom"],["desc","Sous-titre"],["url","Adresse","url"]])};
$("stSave").onclick=async()=>{
  draft.profile=structuredClone(D.profile);
  draft.mail={url:$("stMail").value.trim()||DEFAULTS.mail.url,server:$("stMailSrv").value.trim()};
  draft.cloud={url:$("stCloud").value.trim()||DEFAULTS.cloud.url};
  draft.annuaire={pdf:$("stAnnPdf").value.trim()};draft.nc={actif:$("stNcActif").checked,reserve:$("stNcReserve").checked};let dos=$("stAides").value.trim();try{const u=new URL(dos);dos=u.searchParams.get("dir")||dos}catch(e){}draft.aides={dossier:decodeURIComponent(dos).replace(/^\/+|\/+$/g,"")};
  let af=$("stAffF").value.trim();try{const u=new URL(af);af=(u.searchParams.get("dir")||"")+"/"+(u.searchParams.get("openfile")&&u.searchParams.get("scrollto")||"")||af}catch(e){}
  af=decodeURIComponent(af).replace(/^\/+|\/+$/g,"");if(af&&!/\.xlsx$/i.test(af)){toast("Le planning doit être un fichier .xlsx (chemin complet, avec le nom du fichier)");return}
  draft.affichage=Object.assign({},draft.affichage,{fichier:af,annee:+$("stAffY").value||null});if(draft.annuaire.pdf&&!/^https:\/\//.test(draft.annuaire.pdf)){toast("Le lien du PDF doit commencer par https://");return}
  {let bf=$("stBatF").value.trim();try{const u=new URL(bf);bf=(u.searchParams.get("dir")||"")+"/"+(u.searchParams.get("openfile")&&u.searchParams.get("scrollto")||"")||bf}catch(e){}
    bf=decodeURIComponent(bf).replace(/^\/+|\/+$/g,"");if(bf&&!/\.xls[xm]$/i.test(bf)){toast("Le classeur des battues doit être un fichier .xlsx ou .xlsm (chemin complet, avec le nom du fichier)");return}
    draft.battues={fichier:bf}}
  draft.outils={site:$("otSite").value.trim(),ametys:$("otAmetys").value.trim(),intramuros:$("otIntra").value.trim(),lumiplan:$("otLumi").value.trim(),admin:{ametys:$("otAmetysA").checked,intramuros:$("otIntraA").checked,lumiplan:$("otLumiA").checked}};
  {const b=["site","ametys","intramuros","lumiplan"].find(k=>draft.outils[k]&&!/^https:\/\//i.test(draft.outils[k]));if(b){toast("Les adresses des outils doivent commencer par https://");return}}
  draft.cals=draft.cals.filter(c=>c.name||c.url);draft.faq=draft.faq.filter(f=>f.q);draft.links=draft.links.filter(l=>l.url);
  const bad=draft.cals.find(c=>c.url&&!calEmbedUrl(c.url));if(bad){toast("Lien d'agenda non reconnu : "+(bad.name||"?"));return}
  if(LIVE){const data={};SHARED.forEach(k=>data[k]=draft[k]);
    try{await rpc("portail_config_maj",{p_data:data})}catch(e){toast("Enregistrement refusé : "+errTxt(e));return}
    draft.profile=D.profile;D=draft;LS.set(".cache",{me:ME,conf:data})}
  else{D=draft;save()}
  sigReady=false;toast("Enregistré");location.hash="#/adm";
};

/* Élus autorisés (admin, en ligne) */
let MB=[];
async function loadMembers(){try{MB=await rpc("portail_membres_liste")}catch(e){toast("Liste des élus illisible");return}renderMembers()}
const fmtD=d=>d?new Date(d).toLocaleDateString("fr-FR",{day:"numeric",month:"short"}):"";
function renderMembers(){
  const q=$("mbQ").value.trim().toLowerCase(),L=$("mbList");L.textContent="";
  MB.filter(m=>!q||(m.nom+" "+m.email+" "+m.fonction).toLowerCase().includes(q)).forEach(m=>{
    const w=mk("div",{class:"mb"},L);mk("b",{text:m.nom||m.email},w);
    const del=mk("button",{class:"btn mini",type:"button",text:"Retirer"},w);
    const ap=m.appareils||[];
    mk("span",{class:"note",text:m.email+" · "+(ap.length?ap.length+" appareil"+(ap.length>1?"s":"")+(m.vu_le?", vu le "+fmtD(m.vu_le):""):m.nc?"Nextcloud relié, aucun appareil":"pas encore connecté")+(m.a_code?" · code valable jusqu'au "+fmtD(m.code_expire_le):"")},w);
    const ncw=mk("div",{class:"mbNc"},w);
    const ncI=mk("input",{type:"text","aria-label":"Identifiant Nextcloud de "+(m.nom||m.email),placeholder:"Identifiant Nextcloud (ex. DUPONT.J)",autocapitalize:"off",spellcheck:"false"},ncw);ncI.value=m.nc_uid||"";
    mk("span",{class:"note",text:m.nc?"✓ relié":m.nc_uid?"peut se connecter avec Nextcloud":"sans identifiant : code obligatoire"},ncw);
    ncI.onchange=async()=>{const v=ncI.value.trim();
      if(m.nc&&v.toLowerCase()!==(m.nc_uid||"").toLowerCase()&&!confirm("Changer l'identifiant Nextcloud de "+(m.nom||m.email)+" ? Sa liaison et tous ses appareils seront coupés.")){ncI.value=m.nc_uid||"";return}
      try{await rpc("portail_membre_nc_maj",{p_email:m.email,p_uid:v})}catch(e){toast("Refusé : "+errTxt(e));ncI.value=m.nc_uid||"";return}toast("Enregistré");loadMembers()};
    if(ap.length){const al=mk("div",{class:"mbAp"},w);ap.forEach(a=>{const r=mk("div",{},al);mk("span",{text:"📱 "+(a.nom||"Appareil")+(a.vu_le?" · vu le "+fmtD(a.vu_le):"")},r);
      const b=mk("button",{class:"btn mini",type:"button",text:"Retirer"},r);
      b.onclick=async()=>{if(b.dataset.sure!=="1"){b.dataset.sure="1";b.textContent="Confirmer ?";setTimeout(()=>{b.dataset.sure="";b.textContent="Retirer"},4000);return}
        try{await rpc("portail_appareil_retirer",{p_id:a.id})}catch(e){toast("Refusé : "+errTxt(e));return}toast("Appareil retiré : il est déconnecté");loadMembers()}})}
    const f=mk("input",{type:"text","aria-label":"Fonction de "+(m.nom||m.email),placeholder:"Fonction"},w);f.value=m.fonction||"";
    {const gl=mk("label",{class:"chk"},w);gl.append("Groupe ");const gs=mk("select",{"aria-label":"Groupe de "+(m.nom||m.email)},gl);["Majorité","Opposition"].forEach(v=>mk("option",{value:v,text:v},gs));
      gs.value=/oppos/i.test(m.groupe||"")?"Opposition":"Majorité";
      gs.onchange=async()=>{try{await rpc("portail_membre_groupe",{p_email:m.email,p_groupe:gs.value})}catch(e){toast("Refusé : "+errTxt(e));loadMembers();return}m.groupe=gs.value;toast("Enregistré")}}
    const l=mk("label",{class:"chk"},w);const cb=mk("input",{type:"checkbox"},l);cb.checked=!!m.admin;l.append(" Admin global");
    const rw=mk("div",{class:"mbRo"},w);const roles=new Set(m.roles||[]);
    [["flyers","Admin Flyers"],["affichage","Admin Affichage"],["salle","Admin Salle des fêtes"],["permanences","Admin Permanences"],["annuaire","Admin Annuaire"],["battues","Admin Battues"]].forEach(([r,lib])=>{const lr=mk("label",{class:"chk"},rw);const c=mk("input",{type:"checkbox"},lr);c.checked=roles.has(r);c.disabled=!!m.admin;lr.append(" "+lib);
      c.onchange=async()=>{c.checked?roles.add(r):roles.delete(r);try{await rpc("portail_membre_roles",{p_email:m.email,p_roles:[...roles]})}catch(e){toast("Refusé : "+errTxt(e));loadMembers();return}m.roles=[...roles];toast("Enregistré")}});
    if(m.admin)mk("span",{class:"note",text:"(l'admin global a déjà tous les droits)"},rw);
    const gen=mk("button",{class:"btn mini",type:"button",text:m.a_code?"Nouveau code":"Générer un code"},w);
    const out=mk("div",{class:"codebox"},w);out.hidden=true;
    const isMe=ME&&m.email.toLowerCase()===ME.email.toLowerCase();if(isMe){cb.disabled=true;del.disabled=true}
    f.onchange=()=>upd(m,{p_nom:null,p_fonction:f.value.trim(),p_admin:null});
    cb.onchange=async()=>{await upd(m,{p_nom:null,p_fonction:null,p_admin:cb.checked});renderMembers()};
    gen.onclick=async()=>{
      if(m.a_code&&gen.dataset.sure!=="1"){gen.dataset.sure="1";gen.textContent=isMe?"Votre code actuel ne marchera plus : confirmer ?":"L'ancien code ne marchera plus : confirmer ?";setTimeout(()=>{gen.dataset.sure="";gen.textContent="Nouveau code"},5000);return}
      let c;try{c=await rpc("portail_code_generer",{p_email:m.email})}catch(e){toast("Refusé : "+errTxt(e));return}
      m.a_code=true;m.code_le=new Date().toISOString();m.code_expire_le=new Date(Date.now()+3*864e5).toISOString();gen.dataset.sure="";gen.textContent="Nouveau code";
      const url=new URL("./",location.href).href,prenom=(m.nom||"").split(" ")[0];
      const msg="Bonjour"+(prenom?" "+prenom:"")+" ! Voici ton code personnel pour Élu'minati, l'appli des élus : "+c+"\nOuvre "+url+" sur ton téléphone, ajoute-la à l'écran d'accueil, tape ce code puis relie ton compte Nextcloud. Il est personnel et valable 3 jours, ne le partage pas.";
      out.hidden=false;out.textContent="";mk("div",{class:"code",text:c},out);mk("div",{class:"note",text:"Affiché une seule fois : envoyez-le maintenant."},out);
      const cp=mk("button",{class:"btn mini primary",type:"button",text:"Copier le message à envoyer"},out);
      cp.onclick=async()=>{try{await navigator.clipboard.writeText(msg);toast("Message copié : collez-le dans un SMS ou WhatsApp")}catch(e){toast("Copie impossible : recopiez le code")}};
      const sms=mk("a",{class:"btn mini",href:"sms:?&body="+encodeURIComponent(msg),text:"Ouvrir un SMS"},out);
    };
    del.onclick=async()=>{if(del.dataset.sure!=="1"){del.dataset.sure="1";del.textContent="Confirmer ?";setTimeout(()=>{del.dataset.sure="";del.textContent="Retirer"},4000);return}
      try{await rpc("portail_membre_retirer",{p_email:m.email})}catch(e){toast("Refusé : "+errTxt(e));return}toast("Accès retiré");loadMembers()};
  });
}
async function upd(m,args){try{await rpc("portail_membre_maj",Object.assign({p_email:m.email},args))}catch(e){toast("Refusé : "+errTxt(e));loadMembers();return}
  if(args.p_fonction!=null)m.fonction=args.p_fonction;if(args.p_admin!=null)m.admin=args.p_admin;toast("Enregistré")}
$("mbQ").oninput=renderMembers;
$("mbAdd").onsubmit=async e=>{e.preventDefault();const email=$("mbMail").value.trim().toLowerCase();
  if(MB.some(m=>m.email.toLowerCase()===email)){toast("Cette adresse est déjà dans la liste");return}
  try{await rpc("portail_membre_maj",{p_email:email,p_nom:$("mbNom").value.trim(),p_fonction:$("mbFct").value.trim(),p_admin:false})}catch(e){toast("Refusé : "+errTxt(e));return}
  $("mbAdd").reset();toast("Ajouté : générez-lui un code");loadMembers()};
$("stReset").onclick=()=>{D=structuredClone(DEFAULTS);save();sigReady=false;setInit();toast("Exemples remis");location.hash="#/adm"};
