// Élu'minati : relais Nextcloud (Supabase Edge Function « nextcloud »)
// Rôle : relier le compte Nextcloud d'un élu (Login Flow v2), garder son mot de passe d'application CHIFFRÉ,
// puis lire pour lui ses cartes Deck. Nextcloud refuse les appels directs depuis une page web (CORS) : d'où ce relais.
// Secrets à créer dans Supabase > Edge Functions > Secrets :
//   NC_CLE = une longue phrase aléatoire (sert à chiffrer les mots de passe d'application) ;
//   NC_URL = https://espace-frontonnais.atd31.fr (facultatif, c'est la valeur par défaut).
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.

import { unzipSync, zipSync, strFromU8, strToU8 } from "npm:fflate@0.8.2";

const env = (k: string, d = "") => (globalThis as any).Deno?.env.get(k) ?? d;
const NC = () => env("NC_URL", "https://espace-frontonnais.atd31.fr").replace(/\/+$/, "");
const UA = "Eluminati (Cepet)"; // sans accents : Nextcloud renvoie une erreur 500 sinon
// Depuis la mise à jour de décembre 2026 (Nextcloud 35), le serveur de l'ATD n'envoie plus son certificat intermédiaire :
// les navigateurs le retrouvent seuls, pas ce relais (« invalid peer certificate: UnknownIssuer »). On le fournit ici
// (GlobalSign GCC R46 OV TLS CA 2025, signé par GlobalSign Root R46, valable jusqu'au 23/06/2029), EN PLUS des autorités habituelles.
const GS_R46_OV_2025 = "-----BEGIN CERTIFICATE-----\nMIIFfDCCA2SgAwIBAgIRAIRDWJCDb2c5QYLLnJpdyZ8wDQYJKoZIhvcNAQELBQAw\nRjELMAkGA1UEBhMCQkUxGTAXBgNVBAoTEEdsb2JhbFNpZ24gbnYtc2ExHDAaBgNV\nBAMTE0dsb2JhbFNpZ24gUm9vdCBSNDYwHhcNMjUwOTE3MDI1NTU2WhcNMjkwNjIz\nMDAwMDAwWjBUMQswCQYDVQQGEwJCRTEZMBcGA1UEChMQR2xvYmFsU2lnbiBudi1z\nYTEqMCgGA1UEAxMhR2xvYmFsU2lnbiBHQ0MgUjQ2IE9WIFRMUyBDQSAyMDI1MIIB\nIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA1JyrGiv+210Lw4LTp9qxx9WC\no6w8HnxcTKr5XwR6WwtKidGXriLqGXtBINGTi4HUZ1Vl3FUIvscLwNcq2DRLwjWs\ncYFNClVnuSw4CtwAcfa7Iltz+0FmFeh/KOWv5BfgCxAo9FaeXRG725b2eedo/7fb\n0zBc6M/XcfQREVteZ6GovnLE96+T8RzRImvX38Y8vZoulp/XWv3p09C1pgp/53+1\nitDl7xbrM4sglGNkeJ5LBN2dOR1sqWCMZ/V4a4cPQwopBtZis1vVh7/k4S6Ysgk0\nCTi5vei0RSEIhxoFk48BHSXzTA4FJxqjfauYCZ4M5tmZ/R5VgXOZ4Ck/PifnXQID\nAQABo4IBVTCCAVEwDgYDVR0PAQH/BAQDAgGGMBMGA1UdJQQMMAoGCCsGAQUFBwMB\nMBIGA1UdEwEB/wQIMAYBAf8CAQAwHQYDVR0OBBYEFGl0Pq/DWwGVSe4UQVqT+rEw\nmNqiMB8GA1UdIwQYMBaAFANcq3OBh6jMsKbVlOI2lkn/BZksMHsGCCsGAQUFBwEB\nBG8wbTAuBggrBgEFBQcwAYYiaHR0cDovL29jc3AuZ2xvYmFsc2lnbi5jb20vcm9v\ndHI0NjA7BggrBgEFBQcwAoYvaHR0cDovL3NlY3VyZS5nbG9iYWxzaWduLmNvbS9j\nYWNlcnQvcm9vdHI0Ni5jcnQwNgYDVR0fBC8wLTAroCmgJ4YlaHR0cDovL2NybC5n\nbG9iYWxzaWduLmNvbS9yb290cjQ2LmNybDAhBgNVHSAEGjAYMAgGBmeBDAECAjAM\nBgorBgEEAaAyCgECMA0GCSqGSIb3DQEBCwUAA4ICAQBEUTiKxe5jEintARUvLBm9\nqWZtGiOSV9E+3bntbFFBDBAroqwB6Cj53Zp/W08HwgxaPXdkVaRNYHB/eAatEtSm\n1ldtoorfPc+mVlzbwCwfbpIs2uqW5rF78ne37qy2o+iVnJptq9AzPnlC03+zhhB9\nJwmjUXVtPuqQZ96tFl0fAT77xGSLzCO8yfEDrxCqdWz2wneShSbCCsC15JB07OgO\nStE+MsVBkwe5+PNzAlAr8NZ6f8mzeY/FzaBzlhYw5+c1yyzXJqp+gjRXWrLpD3Ho\nhGOvIXIvCBnyVrYI/HPe6DR5w7oteui9Rt0xfUUudaTkt0iz7fc23eGboZ+bpvgT\ngbd/kYK6JOrxawMyfBYxrR5zDHIJX0Mws99DNgACKBUfFadKAfwFw0+0airY5WAI\nXs8yhCb5XGwyzVpcB30BrQbWtqdI0PoE9usNvNbH3YFGfuS8oRmAJEgUUQnwOoGK\njMWtHacw0n8QESdRM274LJvLd9nwawYU4svJpf06FtKPqGH3nXefL741NO9KzDAG\nPM11YScyJVfYdBDXFM86HU1fBGTKlkLcG/qMJxOqppY4wydRI3koSH6A78nO2QaJ\nyqjTOQyCNHaSlmGjdiOvhJ8y1PiazHnuvWBx6z+7JJF2ukqqfjlSARwyfkfnRUIY\nla7ZYEqcc56eoPAiElhvrg==\n-----END CERTIFICATE-----\n";
let CLIENT: any = undefined;
try { CLIENT = (globalThis as any).Deno?.createHttpClient?.({ caCerts: [GS_R46_OV_2025] }); } catch (_) { /* sans client : autorités habituelles seules */ }
const ncFetch = (url: string, init: RequestInit = {}) => fetch(url, CLIENT ? ({ ...init, client: CLIENT } as any) : init);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Expose-Headers": "X-Fichier-Id",
};
const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });

async function rpc(fn: string, args: Record<string, unknown>, ip: string) {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(env("SUPABASE_URL") + "/rest/v1/rpc/" + fn, {
    method: "POST",
    headers: { apikey: key, Authorization: "Bearer " + key, "Content-Type": "application/json", "x-forwarded-for": ip },
    body: JSON.stringify(args),
  });
  const t = await r.text();
  if (!r.ok) throw new Error((JSON.parse(t || "{}").message) || "Base injoignable");
  return t ? JSON.parse(t) : null;
}

// Chiffrement AES-GCM du mot de passe d'application (clé dérivée de NC_CLE)
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function cle() {
  const s = env("NC_CLE");
  if (s.length < 20) throw new Error("Secret NC_CLE absent ou trop court (20 caractères minimum)");
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return crypto.subtle.importKey("raw", h, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function chiffrer(t: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cle(), new TextEncoder().encode(t)));
  return b64(iv) + "." + b64(c);
}
async function dechiffrer(s: string) {
  const [iv, c] = s.split(".");
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, await cle(), unb64(c)));
}

// ---------- Appareils (v3.0) : clé propre à chaque téléphone, défi signé à chaque ouverture ----------
const b64u = (u: Uint8Array) => b64(u).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64u = (s: string) => unb64(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
const hasard = (n: number) => b64u(crypto.getRandomValues(new Uint8Array(n)));
async function hmac(t: string) {
  const k = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode("defi:" + env("NC_CLE"))),
    { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64u(new Uint8Array(await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(t))));
}
const egal = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const cleValide = (c: any) => c && c.kty === "EC" && c.crv === "P-256" && typeof c.x === "string" && typeof c.y === "string"
  && c.x.length < 64 && c.y.length < 64 && !("d" in c) ? { kty: "EC", crv: "P-256", x: c.x, y: c.y } : null;
const nomAppareil = (s: unknown) => String(s || "").replace(/[\u0000-\u001f]/g, "").slice(0, 80);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DEFI_MS = 2 * 60 * 1000, NC_VERIF_MS = 24 * 3600 * 1000;
async function signatureOk(cle: any, texte: string, sig: string) {
  try {
    const k = await crypto.subtle.importKey("jwk", { ...cle, ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, unb64u(sig), new TextEncoder().encode(texte));
  } catch (_) { return false; }
}
// Résultat d'une connexion Nextcloud (Login Flow v2) : on retrouve l'uid, on garde le NOUVEAU mot de passe d'application
// (chiffré) et on retire l'ancien s'il y en avait un, pour ne pas les accumuler dans Nextcloud.
async function uidDe(d: any) {
  const u = await nc("/ocs/v2.php/cloud/user?format=json", d.loginName, d.appPassword);
  if (!u.ok) throw new Error("Nextcloud n'a pas confirmé le compte (" + u.status + ")");
  return String((await u.json())?.ocs?.data?.id || d.loginName);
}
async function enregistrer(email: string, uid: string, d: any, ip: string) {
  const ancien = await rpc("portail_nc_secret", { p_email: email }, ip).catch(() => null);
  await rpc("portail_nc_lier", { p_email: email, p_login: uid, p_secret: await chiffrer(JSON.stringify({ p: d.appPassword, l: d.loginName })) }, ip);
  if (ancien && ancien.secret) try { // l'ancien accès est rendu, pour ne pas les accumuler dans Nextcloud
    await nc("/ocs/v2.php/core/apppassword", ancien.login, await secretDe(ancien), { method: "DELETE" });
  } catch (_) { /* déjà retiré ou illisible */ }
}
async function sonder(endpoint: string, token: string) { // Login Flow v2 : l'élu a-t-il cliqué « Autoriser » ?
  if (!String(endpoint).startsWith(NC() + "/")) throw new Error("Adresse de suivi inattendue");
  const r = await ncFetch(endpoint, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA }, body: "token=" + encodeURIComponent(token) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("Nextcloud : " + r.status);
  return await r.json();
}
async function loginFlow() {
  const r = await ncFetch(NC() + "/index.php/login/v2", { method: "POST", headers: { "User-Agent": UA } });
  if (!r.ok) throw new Error("Nextcloud injoignable (" + r.status + ")");
  return await r.json();
}

// Identifiant de connexion de chaque compte (uid -> loginName). Nextcloud n'accepte un mot de passe d'application
// qu'avec l'identifiant tapé à la connexion (souvent l'adresse mail), pas avec l'identifiant interne (uid).
const LOGINS = new Map<string, string>();
async function secretDe(moi: any): Promise<string> {
  const s = await dechiffrer(moi.secret);
  try { const o = JSON.parse(s); if (o && typeof o.p === "string") { LOGINS.set(moi.login, o.l || moi.login); return o.p; } } catch (_) { /* ancien format : mot de passe seul */ }
  return s;
}
// Un 401 isolé (Nextcloud limite parfois les essais) ne doit pas délier : on revérifie l'accès avant.
async function vraimentRefuse(uid: string, pass: string) {
  const r = await nc("/ocs/v2.php/cloud/user?format=json", uid, pass);
  return r.status === 401;
}

async function nc(path: string, login: string, pass: string, init: RequestInit = {}) {
  const user = LOGINS.get(login) || login;
  return ncFetch(NC() + path, {
    ...init,
    headers: {
      Authorization: "Basic " + btoa(unescape(encodeURIComponent(user + ":" + pass))),
      "OCS-APIRequest": "true", Accept: "application/json", "User-Agent": UA, ...(init.headers || {}),
    },
  });
}

// Cartes Deck attribuées à l'élu, tableaux non archivés, cartes non archivées
async function deck(uid: string, pass: string) {
  const r = await nc("/index.php/apps/deck/api/v1.0/boards", uid, pass);
  if (r.status === 401) return { erreur: "NC_REFUSE" };
  if (!r.ok) return { erreur: "Deck indisponible (" + r.status + ")" };
  const boards = (await r.json()).filter((b: any) => !b.archived && !b.deletedAt);
  const cartes: any[] = [];
  await Promise.all(boards.map(async (b: any) => {
    const s = await nc("/index.php/apps/deck/api/v1.0/boards/" + b.id + "/stacks", uid, pass);
    if (!s.ok) return;
    for (const st of await s.json()) for (const c of st.cards || []) {
      if (c.archived || c.deletedAt) continue;
      if (!(c.assignedUsers || []).some((a: any) => (a.participant?.uid || a.participant) === uid)) continue;
      cartes.push({
        id: c.id, titre: c.title, description: String(c.description || "").slice(0, 8000),
        echeance: c.duedate || null, fait: !!c.done, colonne: st.title, tableau: b.title, tableauId: b.id, couleur: b.color || "",
        etiquettes: (c.labels || []).map((l: any) => l.title),
        labels: (c.labels || []).map((l: any) => ({ t: l.title, c: l.color || "" })),
        personnes: (c.assignedUsers || []).map((a: any) => a.participant?.displayname || a.participant?.uid || "").filter(Boolean),
        modifie: c.lastModified ? new Date(c.lastModified * 1000).toISOString() : null,
        commentaires: c.commentsCount || 0, pieces: c.attachmentCount || 0,
        lien: NC() + "/index.php/apps/deck/#/board/" + b.id + "/card/" + c.id,
      });
    }
  }));
  cartes.sort((a, b) => (a.fait ? 1 : 0) - (b.fait ? 1 : 0) || String(a.echeance || "9").localeCompare(String(b.echeance || "9")));
  return { cartes };
}

// ---------- Aides « Comment fait-on… ? » (FAQ) : dossier Nextcloud, un sous-dossier par thème, une note .md par aide ----------
const davBase = (uid: string) => "/remote.php/dav/files/" + encodeURIComponent(uid);
const encPath = (p: string) => p.split("/").filter(Boolean).map(encodeURIComponent).join("/");
const normDossier = (p: string) => String(p || "").replace(/\\/g, "/").split("/").map((x) => x.trim()).filter((x) => x && x !== "." && x !== "..").join("/");
const PROPS = '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:prop><d:resourcetype/><d:getetag/><oc:fileid/><d:getlastmodified/></d:prop></d:propfind>';
async function lister(uid: string, pass: string, chemin: string) {
  const r = await nc(davBase(uid) + "/" + encPath(chemin) + "/", uid, pass, { method: "PROPFIND", headers: { Depth: "1", "Content-Type": "application/xml" }, body: PROPS });
  if (r.status === 401) throw new Error("NC_REFUSE");
  if (r.status === 404) throw new Error("Dossier introuvable dans votre Nextcloud : " + chemin);
  if (!r.ok) throw new Error("Nextcloud : " + r.status);
  const xml = await r.text(), out: any[] = [];
  for (const m of xml.matchAll(/<([\w-]+:)?response\b[^>]*>([\s\S]*?)<\/\1?response>/g)) {
    const b = m[2];
    const href = decodeURIComponent((b.match(/<([\w-]+:)?href>([^<]*)</) || [])[2] || "");
    const nom = href.replace(/\/+$/, "").split("/").pop() || "";
    out.push({ nom, dossier: /<([\w-]+:)?collection\s*\/>/.test(b), id: (b.match(/<([\w-]+:)?fileid>(\d+)</) || [])[2] || "",
      etag: (b.match(/<([\w-]+:)?getetag>([^<]*)</) || [])[2] || "", modif: (b.match(/<([\w-]+:)?getlastmodified>([^<]*)</) || [])[2] || "" });
  }
  return out.slice(1); // la 1re réponse est le dossier lui-même
}
// Le dossier partagé n'a pas forcément le même chemin chez chaque élu (rangé dans « Partagés », renommé « MAIRIE (2) »…) :
// si le chemin réglé n'existe pas chez lui, on cherche le 1er dossier du chemin (ex. MAIRIE) dans tout son Nextcloud.
const CHEMINS = new Map<string, string>();
async function existe(uid: string, pass: string, p: string) {
  const r = await nc(davBase(uid) + "/" + encPath(p), uid, pass, { method: "PROPFIND", headers: { Depth: "0", "Content-Type": "application/xml" }, body: PROPS });
  if (r.status === 401) throw new Error("NC_REFUSE");
  return r.status === 207 || r.ok;
}
async function fichierId(uid: string, pass: string, p: string) { // n° du fichier, pour le lien « Modifier dans Nextcloud »
  try {
    const r = await nc(davBase(uid) + "/" + encPath(p), uid, pass, { method: "PROPFIND", headers: { Depth: "0", "Content-Type": "application/xml" }, body: PROPS });
    return r.ok || r.status === 207 ? ((await r.text()).match(/<([\w-]+:)?fileid>(\d+)</) || [])[2] || "" : "";
  } catch (_) { return ""; }
}
const xmlEsc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
async function resoudre(uid: string, pass: string, chemin: string) {
  const k = uid + "|" + chemin;
  if (CHEMINS.has(k)) return CHEMINS.get(k)!;
  if (await existe(uid, pass, chemin)) { CHEMINS.set(k, chemin); return chemin; }
  const parts = chemin.split("/"), tete = parts[0], reste = parts.slice(1).join("/");
  const q = '<?xml version="1.0" encoding="UTF-8"?><d:searchrequest xmlns:d="DAV:" xmlns:oc="http://owncloud.org/ns"><d:basicsearch>'
    + '<d:select><d:prop><d:resourcetype/></d:prop></d:select><d:from><d:scope><d:href>/files/' + xmlEsc(uid) + '</d:href><d:depth>infinity</d:depth></d:scope></d:from>'
    + '<d:where><d:eq><d:prop><d:displayname/></d:prop><d:literal>' + xmlEsc(tete) + '</d:literal></d:eq></d:where></d:basicsearch></d:searchrequest>';
  const r = await nc("/remote.php/dav/", uid, pass, { method: "SEARCH", headers: { "Content-Type": "text/xml" }, body: q });
  if (r.status === 401) throw new Error("NC_REFUSE");
  if (!r.ok && r.status !== 207) { console.log("recherche impossible", r.status); return chemin; }
  const prefixe = "/remote.php/dav/files/" + uid + "/";
  const hrefs = [...(await r.text()).matchAll(/<([\w-]+:)?href>([^<]*)</g)].map((m) => { try { return decodeURIComponent(m[2]); } catch (_) { return ""; } });
  for (const h of hrefs.slice(0, 15)) {
    const i = h.indexOf(prefixe);
    if (i < 0) continue;
    const base = h.slice(i + prefixe.length).replace(/\/+$/, "");
    const cand = base + (reste ? "/" + reste : "");
    if (base && cand !== chemin && await existe(uid, pass, cand)) { CHEMINS.set(k, cand); return cand; }
  }
  console.log("chemin introuvable chez", uid, ":", chemin, "(" + hrefs.length + " dossiers " + tete + ")");
  return chemin;
}
const decode = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&");
const mdTexte = (t: string) => t.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^:::.*$/gm, " ")
  .replace(/[#>*_`|~-]+/g, " ").replace(/\s+/g, " ").trim();
async function aides(uid: string, pass: string, dossier: string) {
  const racine = await lister(uid, pass, dossier);
  const lire = async (chemin: string) => { const r = await nc(davBase(uid) + "/" + encPath(chemin), uid, pass); return r.ok ? r : null; };
  const unMd = async (cat: string, sous: string, f: any) => {
    const r = await lire(dossier + "/" + (sous ? sous + "/" : "") + f.nom);
    return { titre: f.nom.replace(/\.md$/i, ""), categorie: cat, texte: r ? mdTexte(await r.text()).slice(0, 6000) : "", modif: f.modif,
      md: (sous ? sous + "/" : "") + f.nom, md_id: f.id || null };
  };
  const out: any[] = [];
  // notes .md posées directement dans le dossier des aides
  for (const f of racine.filter((x) => !x.dossier && /\.md$/i.test(x.nom) && !/^[_.]/.test(x.nom))) out.push(unMd("", "", f));
  await Promise.all(racine.filter((x) => x.dossier && !/^[_.]/.test(x.nom)).slice(0, 80).map(async (d) => {
    const fichiers = await lister(uid, pass, dossier + "/" + d.nom).catch(() => []);
    const mds = fichiers.filter((f) => !f.dossier && /\.md$/i.test(f.nom) && !/^[_.]/.test(f.nom));
    for (const f of mds.slice(0, 80)) out.push(unMd(d.nom, d.nom, f));
  }));
  const liste = await Promise.all(out);
  return liste.sort((a: any, b: any) => (a.categorie || "~").localeCompare(b.categorie || "~", "fr") || a.titre.localeCompare(b.titre, "fr"));
}

// ---------- Battues (v3.22) : classeur Excel des battues (onglet « Battues » : Date, Commune, Statut, Remarque) ----------
// Lecture et modification avec le compte Nextcloud de l'élu. On réécrit SEULEMENT les cellules touchées dans le XML de la feuille :
// mise en forme, listes déroulantes et macro (.xlsm) restent intactes.
const xEsc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const xDec = (t: string) => decode(t.replace(/<[^>]+>/g, ""));
const BAT_COMMUNES = ["Cépet", "Villematier"], BAT_STATUTS = ["Confirmée", "Possible", "Annulée"];
const isoJ = (d: Date) => d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
function batDate(v: string): string | null {
  const n = Number(v);
  if (v !== "" && !isNaN(n) && n > 30000 && n < 80000) return isoJ(new Date(Math.round((n - 25569) * 864e5)));
  let m;
  if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0");
  if ((m = v.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/))) return (+m[3] < 100 ? 2000 + +m[3] : +m[3]) + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  return null;
}
const serieExcel = (iso: string) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / 864e5) + 25569;
const colDe = (ref: string) => (ref.match(/^[A-Z]+/) || [""])[0];
function batOuvrir(buf: Uint8Array) {
  const f = unzipSync(buf);
  const txt = (n: string) => (f[n] ? strFromU8(f[n]) : "");
  const wb = txt("xl/workbook.xml"), rels = txt("xl/_rels/workbook.xml.rels");
  const feuilles = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => ({ nom: decode((m[0].match(/\bname="([^"]*)"/) || [])[1] || ""), rid: (m[0].match(/\br:id="([^"]*)"/) || [])[1] || "" }));
  const fe = feuilles.find((x) => x.nom.trim().toLowerCase() === "battues") || feuilles[0];
  if (!fe) throw new Error("Classeur des battues illisible");
  const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map((m) => m[0]).find((r) => r.includes('Id="' + fe.rid + '"')) || "";
  let cible = (rel.match(/\bTarget="([^"]*)"/) || [])[1] || "worksheets/sheet1.xml";
  cible = cible.startsWith("/") ? cible.slice(1) : "xl/" + cible.replace(/^\.\//, "");
  const ss = [...txt("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => [...m[1].matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((x) => decode(x[1])).join(""));
  return { f, cible, xml: txt(cible), ss };
}
function batCellules(rowXml: string, ss: string[]) {
  const out: Record<string, { v: string; s: string }> = {};
  for (const m of rowXml.matchAll(/<c\b([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g)) {
    const at = m[1], ref = (at.match(/\br="([A-Z]+\d+)"/) || [])[1] || "", s = (at.match(/\bs="(\d+)"/) || [])[1] || "", ty = (at.match(/\bt="(\w+)"/) || [])[1] || "";
    const corps = m[3] || "", v = (corps.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
    let val = "";
    if (ty === "s") val = ss[+(v || 0)] || "";
    else if (ty === "inlineStr") val = xDec((corps.match(/<is>([\s\S]*?)<\/is>/) || [])[1] || "");
    else val = v !== undefined ? decode(v) : "";
    out[colDe(ref)] = { v: val.trim(), s };
  }
  return out;
}
const RE_ROW = /<row\b([^>]*?)(\/>|>([\s\S]*?)<\/row>)/g;
function batLignes(xml: string, ss: string[]) {
  const rows = [...xml.matchAll(RE_ROW)].map((m) => ({ n: +((m[1].match(/\br="(\d+)"/) || [])[1] || 0), c: batCellules(m[3] || "", ss) }));
  const tete = rows.find((r) => Object.values(r.c).some((x) => /^date$/i.test(x.v.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))));
  const col: Record<string, string> = { date: "A", commune: "B", statut: "C", remarque: "D" };
  if (tete) for (const [k, x] of Object.entries(tete.c)) { const nm = x.v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); for (const c of Object.keys(col)) if (nm.startsWith(c)) col[c] = k; }
  const debut = tete ? tete.n : 1;
  const lignes = rows.filter((r) => r.n > debut).map((r) => ({ l: r.n, date: batDate((r.c[col.date] || { v: "" }).v), commune: (r.c[col.commune] || { v: "" }).v, statut: (r.c[col.statut] || { v: "" }).v, remarque: (r.c[col.remarque] || { v: "" }).v }))
    .filter((x) => x.date);
  return { rows, col, debut, lignes };
}
function batCellXml(ref: string, s: string, val: string | number | null) {
  const st = s ? ' s="' + s + '"' : "";
  if (val === null || val === "") return '<c r="' + ref + '"' + st + "/>";
  if (typeof val === "number") return '<c r="' + ref + '"' + st + "><v>" + val + "</v></c>";
  return '<c r="' + ref + '"' + st + ' t="inlineStr"><is><t xml:space="preserve">' + xEsc(val) + "</t></is></c>";
}
const colNum = (c: string) => [...c].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
// Réécrit (ou ajoute) une ligne ; renvoie le nouveau fichier .xlsx/.xlsm
function batEcrire(buf: Uint8Array, op: string, b: any) {
  const o = batOuvrir(buf), L = batLignes(o.xml, o.ss);
  const date = String(b.date || ""), commune = String(b.commune || ""), statut = String(b.statut || "");
  const remarque = String(b.remarque || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 200);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date))) throw new Error("Date invalide");
  if (!BAT_COMMUNES.includes(commune)) throw new Error("Commune inconnue");
  if (!BAT_STATUTS.includes(statut)) throw new Error("Statut inconnu");
  const valeurs: Record<string, string | number> = { [L.col.date]: serieExcel(date), [L.col.commune]: commune, [L.col.statut]: statut, [L.col.remarque]: remarque };
  const modele = op === "modifier" ? L.rows.find((r) => r.n === +b.ligne) : [...L.rows].reverse().find((r) => r.n > L.debut && Object.keys(r.c).length) || L.rows.find((r) => r.n > L.debut);
  if (op === "modifier" && (!modele || !L.lignes.some((x) => x.l === +b.ligne))) throw new Error("Battue introuvable : le fichier a peut-être changé, rechargez");
  const style = (c: string) => (modele && modele.c[c] ? modele.c[c].s : "");
  let xml = o.xml, n: number;
  const cellules = (n: number, garder: string) => { // cellules A-D réécrites, les autres colonnes de la ligne gardées
    const autres = [...garder.matchAll(/<c\b([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g)].filter((m) => !(colDe((m[1].match(/\br="([A-Z]+\d+)"/) || [])[1] || "") in valeurs)).map((m) => m[0]);
    const neuves = Object.keys(valeurs).map((c) => batCellXml(c + n, style(c), valeurs[c]));
    return [...autres, ...neuves].sort((x, y) => colNum(colDe((x.match(/\br="([A-Z]+)/) || [])[1] || "")) - colNum(colDe((y.match(/\br="([A-Z]+)/) || [])[1] || ""))).join("");
  };
  if (op === "modifier") {
    n = +b.ligne;
    xml = xml.replace(RE_ROW, (tout, at, _f, corps) => (+((at.match(/\br="(\d+)"/) || [])[1] || 0) !== n ? tout : "<row" + at.replace(/\s*\/$/, "") + ">" + cellules(n, corps || "") + "</row>"));
  } else {
    n = Math.max(L.debut, ...L.rows.filter((r) => Object.values(r.c).some((x) => x.v !== "")).map((r) => r.n)) + 1;
    const vide = L.rows.find((r) => r.n === n);
    if (vide) xml = xml.replace(RE_ROW, (tout, at, _f, corps) => (+((at.match(/\br="(\d+)"/) || [])[1] || 0) !== n ? tout : "<row" + at.replace(/\s*\/$/, "") + ">" + cellules(n, corps || "") + "</row>"));
    else if (/<sheetData\s*\/>/.test(xml)) xml = xml.replace(/<sheetData\s*\/>/, '<sheetData><row r="' + n + '">' + cellules(n, "") + "</row></sheetData>");
    else xml = xml.replace("</sheetData>", '<row r="' + n + '">' + cellules(n, "") + "</row></sheetData>");
    // zone utilisée, filtre et tableau Excel éventuels : agrandis jusqu'à la nouvelle ligne
    const etendre = (s: string) => s.replace(/(<(?:dimension|autoFilter|table)\b[^>]*?\bref=")([A-Z]+\d+):([A-Z]+)(\d+)"/g, (m, a, d, c, f) => (+f < n && +f >= n - 1 ? a + d + ":" + c + n + '"' : m));
    xml = etendre(xml);
    for (const k of Object.keys(o.f)) if (/^xl\/tables\/table\d+\.xml$/.test(k)) o.f[k] = strToU8(etendre(strFromU8(o.f[k])));
  }
  o.f[o.cible] = strToU8(xml);
  return { fichier: zipSync(o.f), ligne: n };
}
async function batLire(uid: string, pass: string, chemin: string) {
  const r = await nc(davBase(uid) + "/" + encPath(chemin), uid, pass);
  if (r.status === 401) throw new Error("NC_REFUSE");
  if (!r.ok) throw new Error("Classeur des battues introuvable dans votre Nextcloud (" + r.status + ")");
  return { buf: new Uint8Array(await r.arrayBuffer()), etag: r.headers.get("etag") || "" };
}

// ---------- Réservations (v3.10) : l'élu « Admin Salle des fêtes » modifie l'agenda avec SON compte Nextcloud (CalDAV) ----------
const AGENDAS = new Map<string, string>(); // uid|jeton -> adresse CalDAV de l'agenda chez cet élu
const tagTxt = (b: string, tag: string) => (b.match(new RegExp("<([\\w-]+:)?" + tag + "\\b[^>]*>([\\s\\S]*?)</\\1?" + tag + ">")) || [])[2] || "";
async function agendaDe(uid: string, pass: string, jeton: string, nom: string) {
  const k = uid + "|" + jeton;
  if (AGENDAS.has(k)) return AGENDAS.get(k)!;
  const base = "/remote.php/dav/calendars/" + encodeURIComponent(uid) + "/";
  const q = '<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:cs="http://calendarserver.org/ns/" xmlns:c="urn:ietf:params:xml:ns:caldav">'
    + "<d:prop><d:displayname/><d:resourcetype/><cs:publish-url/><d:current-user-privilege-set/></d:prop></d:propfind>";
  const r = await nc(base, uid, pass, { method: "PROPFIND", headers: { Depth: "1", "Content-Type": "application/xml" }, body: q });
  if (r.status === 401) throw new Error("NC_REFUSE");
  if (!r.ok && r.status !== 207) throw new Error("Agendas Nextcloud illisibles (" + r.status + ")");
  const norm = (t: string) => decode(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const cands: any[] = [];
  for (const m of (await r.text()).matchAll(/<([\w-]+:)?response\b[^>]*>([\s\S]*?)<\/\1?response>/g)) {
    const b = m[2];
    if (!/<([\w-]+:)?calendar\s*\/>/.test(b)) continue;
    cands.push({ href: decode(tagTxt(b, "href")) /* gardée encodée, telle que Nextcloud la donne */, nom: norm(tagTxt(b, "displayname")), pub: tagTxt(b, "publish-url"),
      ecrit: /<([\w-]+:)?(write|write-content|all)\s*\/>/.test(tagTxt(b, "current-user-privilege-set")) });
  }
  const c = cands.find((x) => x.pub.includes(jeton)) || cands.find((x) => x.nom === norm(nom)) || cands.find((x) => norm(nom) && x.nom.includes(norm(nom)));
  if (!c) throw new Error("L'agenda « " + nom + " » n'est pas partagé avec votre compte Nextcloud : demandez à son propriétaire de vous le partager avec le droit de modifier.");
  if (!c.ecrit) throw new Error("Votre compte Nextcloud peut voir l'agenda « " + nom + " » mais pas le modifier : demandez à son propriétaire de cocher « peut modifier » dans son partage.");
  const i = c.href.indexOf("/remote.php/");
  const href = (i >= 0 ? c.href.slice(i) : c.href).replace(/\/?$/, "/");
  AGENDAS.set(k, href);
  return href;
}
const icsEsc = (t: string) => String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n").slice(0, 300);
const icsUtc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const icsJour = (s: string) => String(s).slice(0, 10).replace(/-/g, "");
function resaLignes(b: any) {
  const deb = new Date(String(b.debut)), fin = new Date(String(b.fin));
  if (isNaN(+deb) || isNaN(+fin) || +fin <= +deb || +fin - +deb > 62 * 864e5) throw new Error("Dates de réservation invalides");
  const titre = String(b.titre || "").trim();
  if (!titre) throw new Error("Donnez un titre à la réservation");
  const l = ["SUMMARY:" + icsEsc(titre), "DTSTAMP:" + icsUtc(new Date()), "LAST-MODIFIED:" + icsUtc(new Date())];
  if (b.jour) l.push("DTSTART;VALUE=DATE:" + icsJour(b.debut), "DTEND;VALUE=DATE:" + icsJour(b.fin));
  else l.push("DTSTART:" + icsUtc(deb), "DTEND:" + icsUtc(fin));
  return l;
}
async function resaTrouver(uid: string, pass: string, cal: string, evUid: string) {
  const q = '<?xml version="1.0"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><d:getetag/><c:calendar-data/></d:prop>'
    + '<c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"><c:prop-filter name="UID"><c:text-match collation="i;octet">' + xmlEsc(evUid)
    + "</c:text-match></c:prop-filter></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>";
  const r = await nc(cal, uid, pass, { method: "REPORT", headers: { Depth: "1", "Content-Type": "application/xml" }, body: q });
  if (r.status === 401) throw new Error("NC_REFUSE");
  const m = [...(await r.text()).matchAll(/<([\w-]+:)?response\b[^>]*>([\s\S]*?)<\/\1?response>/g)][0];
  if (!m) throw new Error("Réservation introuvable : elle a peut-être déjà été modifiée ou supprimée");
  const href = decode(tagTxt(m[2], "href")), i = href.indexOf("/remote.php/"); // encodée telle quelle
  return { href: i >= 0 ? href.slice(i) : href, etag: decode(tagTxt(m[2], "getetag")), ics: decode(tagTxt(m[2], "calendar-data")) };
}
async function reservation(uid: string, pass: string, cal: string, b: any) {
  const op = String(b.op || "");
  const ifm = (e: string) => (e ? { "If-Match": e } : {});
  if (op === "creer") {
    const evUid = crypto.randomUUID() + "@eluminati";
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Eluminati//Cepet//FR", "BEGIN:VEVENT", "UID:" + evUid, ...resaLignes(b), "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
    const r = await nc(cal + encodeURIComponent(evUid) + ".ics", uid, pass, { method: "PUT", headers: { "Content-Type": "text/calendar; charset=utf-8", "If-None-Match": "*" }, body: ics });
    if (r.status === 401) throw new Error("NC_REFUSE");
    if (!r.ok) throw new Error("Nextcloud a refusé la réservation (" + r.status + ")");
    return { ok: true, uid: evUid };
  }
  const evUid = String(b.uid || "");
  if (!evUid || evUid.length > 300) throw new Error("Réservation inconnue");
  const ev = await resaTrouver(uid, pass, cal, evUid);
  if (op === "supprimer") {
    const r = await nc(ev.href, uid, pass, { method: "DELETE", headers: ifm(ev.etag) });
    if (r.status === 401) throw new Error("NC_REFUSE");
    if (!r.ok && r.status !== 404) throw new Error("Nextcloud a refusé l'annulation (" + r.status + ")");
    return { ok: true };
  }
  if (op === "modifier") {
    const lignes = ev.ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
    const nb = lignes.filter((l) => l === "BEGIN:VEVENT").length;
    if (nb !== 1 || lignes.some((l) => /^(RRULE|RECURRENCE-ID)[;:]/.test(l))) throw new Error("Réservation répétée : modifiez-la dans Nextcloud");
    let dans = false; const out: string[] = [];
    for (const l of lignes) {
      if (l === "BEGIN:VEVENT") dans = true;
      if (l === "END:VEVENT") { out.push(...resaLignes(b)); dans = false; }
      if (dans && /^(DTSTART|DTEND|DURATION|SUMMARY|DTSTAMP|LAST-MODIFIED)[;:]/.test(l)) continue;
      if (l !== "") out.push(l);
    }
    const r = await nc(ev.href, uid, pass, { method: "PUT", headers: { "Content-Type": "text/calendar; charset=utf-8", ...ifm(ev.etag) }, body: out.join("\r\n") + "\r\n" });
    if (r.status === 401) throw new Error("NC_REFUSE");
    if (r.status === 412) throw new Error("Quelqu'un vient de modifier cette réservation : rechargez et recommencez");
    if (!r.ok) throw new Error("Nextcloud a refusé la modification (" + r.status + ")");
    return { ok: true };
  }
  throw new Error("Opération inconnue");
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "POST seulement" }, 405);
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "inconnue";
  let body: any;
  try { body = await req.json(); } catch { return json({ erreur: "Requête invalide" }, 400); }
  try {
    const a = body.action;

    // --- Actions sans identifiant : ouverture d'un appareil connu, connexion d'un nouvel appareil par Nextcloud ---
    if (a === "defi") { // défi à signer par la clé de l'appareil (valable 2 minutes, lié à l'appareil)
      const id = String(body.appareil || "");
      if (!UUID.test(id)) return json({ erreur: "APPAREIL_INCONNU" }, 400);
      const t = id + "." + Date.now() + "." + hasard(16);
      return json({ defi: t + "." + await hmac(t) });
    }
    if (a === "ouvrir") { // défi signé : accès de 12 h
      const id = String(body.appareil || ""), defi = String(body.defi || ""), p = defi.split(".");
      if (!UUID.test(id) || p.length !== 4 || p[0] !== id || !egal(p[3], await hmac(p.slice(0, 3).join("."))) || Math.abs(Date.now() - +p[1]) > DEFI_MS)
        return json({ erreur: "DEFI_INVALIDE" }, 401);
      const ap = await rpc("portail_appareil_lire", { p_id: id }, ip);
      if (!ap || !ap.id) return json({ erreur: "APPAREIL_RETIRE" }, 401);
      if (!await signatureOk(ap.cle_pub, defi, String(body.signature || ""))) return json({ erreur: "SIGNATURE_INVALIDE" }, 401);
      let ok = false;
      if (Date.now() - Date.parse(ap.nc_ok_le) > NC_VERIF_MS) { // une fois par jour : le compte Nextcloud est-il toujours actif ?
        if (!ap.secret) { await rpc("portail_nc_delier", { p_email: ap.email }, ip); return json({ erreur: "APPAREIL_RETIRE" }, 401); }
        const pass = await secretDe(ap);
        const r = await nc("/ocs/v2.php/cloud/user?format=json", ap.login, pass).catch(() => null);
        if (r && r.status === 401 && await vraimentRefuse(ap.login, pass)) {
          await rpc("portail_nc_delier", { p_email: ap.email }, ip);
          return json({ erreur: "APPAREIL_RETIRE" }, 401);
        }
        ok = !!(r && r.ok); // Nextcloud en panne : on laisse entrer, on revérifiera
      }
      const jeton = "S-" + hasard(32);
      await rpc("portail_session_creer", { p_appareil: id, p_jeton: jeton, p_nc_ok: ok }, ip);
      return json({ jeton, expire: new Date(Date.now() + 12 * 3600 * 1000 - 60000).toISOString() });
    }
    if (a === "connexion_debut") { // nouvel appareil, sans code : connexion Nextcloud
      const cle = cleValide(body.cle);
      if (!cle) return json({ erreur: "Clé d'appareil invalide" }, 400);
      const d = await loginFlow(), flux = hasard(24);
      await rpc("portail_flux_creer", { p_id: flux, p_token: d.poll.token, p_endpoint: d.poll.endpoint, p_cle: cle, p_nom: nomAppareil(body.nom) }, ip);
      return json({ url: d.login, flux });
    }
    if (a === "connexion_suivi") {
      const flux = String(body.flux || "");
      const f = flux.length > 20 ? await rpc("portail_flux_lire", { p_id: flux }, ip) : null;
      if (!f) return json({ attente: false });
      const d = await sonder(f.endpoint, f.token);
      if (!d) return json({ attente: true });
      await rpc("portail_flux_fin", { p_id: flux }, ip);
      const uid = await uidDe(d);
      const email = await rpc("portail_membre_par_nc", { p_uid: uid }, ip);
      if (!email) { // compte Nextcloud non noté par un administrateur : on rend l'accès créé
        await nc("/ocs/v2.php/core/apppassword", d.loginName, d.appPassword, { method: "DELETE" }).catch(() => null);
        return json({ erreur: "NC_INCONNU", login: uid }, 403);
      }
      await enregistrer(email, uid, d, ip);
      const appareil = await rpc("portail_appareil_creer", { p_email: email, p_cle: f.cle_pub, p_nom: f.nom }, ip);
      return json({ appareil });
    }

    // --- Actions avec identifiant : accès d'appareil « S-… » ou code de première connexion ---
    const moi = await rpc("portail_nc_qui", { p_code: String(body.code || "") }, ip);
    if (!moi || !moi.email) return json({ erreur: "CODE_INCONNU" }, 401);
    const parCode = moi.mode === "code";

    if (a === "etat") return json({ lie: !!moi.login, login: moi.login || null, mode: moi.mode });

    if (a === "fin") { // « Se déconnecter » : cet appareil est retiré
      if (!parCode) await rpc("portail_session_fin", { p_jeton: String(body.code) }, ip);
      return json({ ok: true });
    }

    if (a === "debut") { // première connexion avec un code : l'élu s'identifie sur la VRAIE page Nextcloud
      if (!parCode) return json({ lie: true, login: moi.login });
      const cle = cleValide(body.cle);
      if (!cle) return json({ erreur: "Clé d'appareil invalide" }, 400);
      const d = await loginFlow();
      await rpc("portail_nc_flux", { p_email: moi.email, p_token: d.poll.token, p_endpoint: d.poll.endpoint }, ip);
      return json({ url: d.login }); // le jeton de suivi reste côté serveur
    }

    if (a === "migrer") { // reprise discrète (v3.0) : élu relié AVANT la 3.0, jamais d'appareil, code encore valable
      if (!parCode) return json({ erreur: "Déjà reconnu" }, 400);
      const cle = cleValide(body.cle);
      if (!cle) return json({ erreur: "Clé d'appareil invalide" }, 400);
      if (!moi.login || !moi.secret || +moi.nb_appareils > 0) return json({ erreur: "PREMIERE_CONNEXION" }, 403);
      const pass = await secretDe(moi);
      const r = await nc("/ocs/v2.php/cloud/user?format=json", moi.login, pass);
      if (r.status === 401 && await vraimentRefuse(moi.login, pass)) { await rpc("portail_nc_delier", { p_email: moi.email }, ip); return json({ erreur: "PREMIERE_CONNEXION" }, 403); }
      if (!r.ok) return json({ erreur: "Nextcloud injoignable (" + r.status + ")" }, 502);
      const appareil = await rpc("portail_appareil_creer", { p_email: moi.email, p_cle: cle, p_nom: nomAppareil(body.nom) }, ip);
      return json({ appareil });
    }

    if (a === "suivi") { // avec un code : liaison terminée -> création de l'appareil (le code est alors consommé)
      if (!parCode) return json({ lie: !!moi.login, login: moi.login });
      const cle = cleValide(body.cle);
      if (!cle) return json({ erreur: "Clé d'appareil invalide" }, 400);
      if (!moi.flux_token) return json({ lie: false, attente: false });
      const d = await sonder(moi.flux_endpoint, moi.flux_token);
      if (!d) return json({ lie: false, attente: true });
      const uid = await uidDe(d);
      try { await enregistrer(moi.email, uid, d, ip); }
      catch (e) { await nc("/ocs/v2.php/core/apppassword", d.loginName, d.appPassword, { method: "DELETE" }).catch(() => null); throw e; }
      const appareil = await rpc("portail_appareil_creer", { p_email: moi.email, p_cle: cle, p_nom: nomAppareil(body.nom) }, ip);
      return json({ lie: true, login: uid, appareil });
    }

    if (parCode) return json({ erreur: "PREMIERE_CONNEXION" }, 403); // les données Nextcloud demandent un appareil reconnu

    if (a === "agenda") { // agenda partagé par lien public (ex. Salle des fêtes) : export ICS, lu pour l'appli (pas de cadre)
      const u = String(body.url || ""), m = u.match(/\/apps\/calendar\/(?:p|embed)\/([A-Za-z0-9]{8,64})/);
      if (!m || !u.startsWith(NC() + "/")) return json({ erreur: "Adresse d'agenda invalide" }, 400);
      const r = await ncFetch(NC() + "/remote.php/dav/public-calendars/" + m[1] + "?export", { headers: { "User-Agent": UA } });
      if (!r.ok) return json({ erreur: "Agenda illisible (" + r.status + ")" }, 502);
      return new Response(r.body, { headers: { ...CORS, "Content-Type": "text/calendar; charset=utf-8", "Cache-Control": "private, max-age=120" } });
    }

    if (a === "resa") { // créer / modifier / annuler une réservation (admin global ou « Admin Salle des fêtes »)
      if (!moi.login) return json({ erreur: "NON_LIE" }, 403);
      if (!(moi.admin || (moi.roles || []).includes("salle"))) return json({ erreur: "Réservé aux administrateurs de la salle des fêtes" }, 403);
      const c = (moi.cals || [])[+body.i], m = String(c?.url || "").match(/\/apps\/calendar\/(?:p|embed)\/([A-Za-z0-9]{8,64})/);
      if (!m) return json({ erreur: "Agenda inconnu" }, 400);
      const pass = await secretDe(moi);
      try {
        const cal = await agendaDe(moi.login, pass, m[1], String(c.name || ""));
        return json(await reservation(moi.login, pass, cal, body));
      } catch (e) {
        if ((e as Error).message === "NC_REFUSE" && await vraimentRefuse(moi.login, pass)) { await rpc("portail_nc_delier", { p_email: moi.email }, ip); return json({ erreur: "NON_LIE" }, 403); }
        if ((e as Error).message === "NC_REFUSE") return json({ erreur: "Nextcloud refuse l'accès pour le moment, réessayez dans une minute" }, 503);
        return json({ erreur: (e as Error).message }, 400);
      }
    }

    if (a === "delier") {
      if (moi.login && moi.secret) {
        try { await nc("/ocs/v2.php/core/apppassword", moi.login, await secretDe(moi), { method: "DELETE" }); } catch (_) { /* déjà révoqué */ }
      }
      await rpc("portail_nc_delier", { p_email: moi.email }, ip);
      return json({ lie: false });
    }

    if (a === "aides" || a === "fiche") {
      if (!moi.login) return json({ erreur: "NON_LIE" }, 403);
      let dossier = normDossier(moi.aides);
      if (!dossier) return json({ erreur: "Le dossier des aides n'est pas encore réglé (Administration › Nextcloud et liens)" }, 400);
      const pass = await secretDe(moi);
      try {
        dossier = await resoudre(moi.login, pass, dossier);
        if (a === "aides") return json({ aides: await aides(moi.login, pass, dossier), lien: NC() + "/index.php/apps/files/?dir=/" + encPath(dossier) });
        // fiche : renvoie un fichier (note .md ou image) SITUÉ DANS le dossier des aides
        const chemin = String(body.chemin || "");
        const parts = chemin.split("/");
        if (!chemin || chemin.length > 400 || parts.some((x) => !x || x === "." || x === ".." || x.includes("\\")) || !/\.(md|png|jpe?g|gif|webp)$/i.test(chemin))
          return json({ erreur: "Fiche invalide" }, 400);
        const r = await nc(davBase(moi.login) + "/" + encPath(dossier + "/" + chemin), moi.login, pass);
        if (r.status === 401) throw new Error("NC_REFUSE");
        if (!r.ok) return json({ erreur: "Fichier introuvable (" + r.status + ")" }, 404);
        const ext = (chemin.match(/\.(\w+)$/) || [])[1].toLowerCase();
        const types: Record<string, string> = { md: "text/markdown; charset=utf-8", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };
        return new Response(r.body, { headers: { ...CORS, "Content-Type": types[ext] || "application/octet-stream", "Cache-Control": "private, max-age=300" } });
      } catch (e) {
        if ((e as Error).message === "NC_REFUSE" && await vraimentRefuse(moi.login, pass)) { await rpc("portail_nc_delier", { p_email: moi.email }, ip); return json({ erreur: "NON_LIE" }, 403); }
        if ((e as Error).message === "NC_REFUSE") return json({ erreur: "Nextcloud refuse l'accès pour le moment, réessayez dans une minute" }, 503);
        throw e;
      }
    }

    if (a === "battues" || a === "battues_maj") { // battues (v3.22) : lecture pour tous les élus reliés, modification pour admin / « Admin Battues »
      if (!moi.login) return json({ erreur: "NON_LIE" }, 403);
      const f = normDossier(moi.battues);
      if (!f || !/\.xls[xm]$/i.test(f)) return json({ erreur: "Le classeur des battues n'est pas encore réglé (Administration › Nextcloud et liens)" }, 400);
      const pass = await secretDe(moi);
      try {
        const chemin = await resoudre(moi.login, pass, f);
        let { buf, etag } = await batLire(moi.login, pass, chemin);
        if (a === "battues_maj") {
          if (!(moi.admin || (moi.roles || []).includes("battues"))) return json({ erreur: "Réservé aux administrateurs des battues" }, 403);
          const op = String(body.op || "");
          if (op !== "ajouter" && op !== "modifier") return json({ erreur: "Opération inconnue" }, 400);
          if (body.etag && etag && body.etag !== etag) return json({ erreur: "Le classeur vient d'être modifié par quelqu'un d'autre : rechargez puis recommencez" }, 409);
          let w;
          try { w = batEcrire(buf, op, body); } catch (e) { return json({ erreur: (e as Error).message }, 400); }
          const p = await nc(davBase(moi.login) + "/" + encPath(chemin), moi.login, pass, { method: "PUT", body: w.fichier,
            headers: { "Content-Type": "application/octet-stream", ...(etag ? { "If-Match": etag } : {}) } });
          if (p.status === 401) throw new Error("NC_REFUSE");
          if (p.status === 412) return json({ erreur: "Le classeur vient d'être modifié par quelqu'un d'autre : rechargez puis recommencez" }, 409);
          if (p.status === 403) return json({ erreur: "Votre compte Nextcloud n'a pas le droit de modifier ce classeur : demandez qu'on vous donne ce droit sur le dossier" }, 403);
          if (p.status === 423) return json({ erreur: "Le classeur est ouvert par quelqu'un en ce moment : réessayez dans quelques minutes" }, 409);
          if (!p.ok) return json({ erreur: "Nextcloud a refusé l'enregistrement (" + p.status + ")" }, 502);
          buf = w.fichier; etag = p.headers.get("etag") || p.headers.get("oc-etag") || "";
        }
        const o = batOuvrir(buf);
        return json({ lignes: batLignes(o.xml, o.ss).lignes, etag, fid: await fichierId(moi.login, pass, chemin) });
      } catch (e) {
        if ((e as Error).message === "NC_REFUSE" && await vraimentRefuse(moi.login, pass)) { await rpc("portail_nc_delier", { p_email: moi.email }, ip); return json({ erreur: "NON_LIE" }, 403); }
        if ((e as Error).message === "NC_REFUSE") return json({ erreur: "Nextcloud refuse l'accès pour le moment, réessayez dans une minute" }, 503);
        throw e;
      }
    }

    if (a === "affichage") { // planning des panneaux (fichier Excel réglé par l'admin)
      if (!moi.login) return json({ erreur: "NON_LIE" }, 403);
      const f = normDossier(moi.affichage);
      if (!f || !/\.xlsx$/i.test(f)) return json({ erreur: "Le fichier du planning d'affichage n'est pas encore réglé (Administration › Nextcloud et liens)" }, 400);
      const pass = await secretDe(moi);
      let chemin = f;
      try { chemin = await resoudre(moi.login, pass, f); } catch (_) { /* 401 : traité juste en dessous */ }
      const r = await nc(davBase(moi.login) + "/" + encPath(chemin), moi.login, pass);
      if (r.status === 401 && await vraimentRefuse(moi.login, pass)) { await rpc("portail_nc_delier", { p_email: moi.email }, ip); return json({ erreur: "NON_LIE" }, 403); }
      if (!r.ok) return json({ erreur: "Planning introuvable dans votre Nextcloud (" + r.status + ")" }, 404);
      const fid = await fichierId(moi.login, pass, chemin);
      return new Response(r.body, { headers: { ...CORS, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "X-Fichier-Id": fid } });
    }

    if (a === "deck") {
      if (!moi.login) return json({ erreur: "NON_LIE" }, 403);
      const pass = await secretDe(moi);
      const r = await deck(moi.login, pass);
      if (r.erreur === "NC_REFUSE" && await vraimentRefuse(moi.login, pass)) { // mot de passe d'application révoqué dans Nextcloud
        await rpc("portail_nc_delier", { p_email: moi.email }, ip);
        return json({ erreur: "NON_LIE" }, 403);
      }
      if (r.erreur === "NC_REFUSE") return json({ erreur: "Nextcloud refuse l'accès pour le moment, réessayez dans une minute" }, 503);
      return json(r);
    }
    return json({ erreur: "Action inconnue" }, 400);
  } catch (e) {
    const m = String((e as Error).message || e);
    if (/^(SESSION_EXPIREE|CODE_EXPIRE|PREMIERE_CONNEXION)$/.test(m)) return json({ erreur: m }, 401);
    return json({ erreur: m }, 500);
  }
}

if ((globalThis as any).Deno?.serve) (globalThis as any).Deno.serve(handle);
