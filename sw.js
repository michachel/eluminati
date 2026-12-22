/* Portail des élus : garde l'appli en cache pour qu'elle s'ouvre même sans réseau.
   Réseau d'abord, cache en secours. La version vient de version.js : rien à changer ici. */
const VERSION="eluminati-"+(new URL(location.href).searchParams.get("v")||"0"); // vient de version.js (sw.js?v=X.Y.Z)
const FILES=["./","index.html","css/app.css","js/accueil.js","js/affichage.js","js/battues.js","js/agendas.js","js/aides.js","js/annuaire.js","js/base.js","js/demarrage.js","js/evenements.js","js/journal-faq.js","js/nextcloud.js","js/objectifs.js","js/permanences.js","js/reglages.js","js/saison.js","js/signature.js","config.js","version.js","nouveautes.js","supabase.js","manifest.webmanifest","logo.png","icon-192.png","icon-512.png"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==location.origin)return; // Supabase, Nextcloud, OVH : jamais en cache
  // cache:"no-cache" : on redemande toujours au serveur s'il y a du neuf (sinon le cache du navigateur garde l'ancienne version ~10 min)
  e.respondWith(fetch(e.request.mode==="navigate"?e.request.url:e.request,{cache:"no-cache"}).then(r=>{const c=r.clone();caches.open(VERSION).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match("index.html"))));
});
