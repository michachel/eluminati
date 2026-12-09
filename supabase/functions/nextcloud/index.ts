// Élu'minati : relais Nextcloud (Supabase Edge Function « nextcloud »)
// Rôle : relier le compte Nextcloud d'un élu (Login Flow v2), garder son mot de passe d'application CHIFFRÉ,
// puis lire pour lui ses cartes Deck. Nextcloud refuse les appels directs depuis une page web (CORS) : d'où ce relais.
// Secrets à créer dans Supabase > Edge Functions > Secrets :
//   NC_CLE = une longue phrase aléatoire (sert à chiffrer les mots de passe d'application) ;
//   NC_URL = https://espace-frontonnais.atd31.fr (facultatif, c'est la valeur par défaut).
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.

const env = (k: string, d = "") => (globalThis as any).Deno?.env.get(k) ?? d;
const NC = () => env("NC_URL", "https://espace-frontonnais.atd31.fr").replace(/\/+$/, "");
const UA = "Eluminati (Cepet)"; // sans accents : Nextcloud renvoie une erreur 500 sinon
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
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
  return fetch(NC() + path, {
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

// ---------- Aides « Comment fait-on… ? » : un dossier Nextcloud, un sous-dossier par aide (.docx + .pdf) ----------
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
async function unzip(buf: ArrayBuffer, name: string): Promise<string | null> {
  const v = new DataView(buf), u8 = new Uint8Array(buf); let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) return null;
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true);
  for (let k = 0; k < n; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const meth = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), lo = v.getUint32(p + 42, true);
    if (new TextDecoder().decode(u8.subarray(p + 46, p + 46 + nl)) === name) {
      const st = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), data = u8.subarray(st, st + cs);
      if (meth === 0) return new TextDecoder().decode(data);
      return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    }
    p += 46 + nl + xl + cl;
  }
  return null;
}
const decode = (t: string) => t.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&amp;/g, "&");
function paragraphes(xml: string, odt: boolean) {
  xml = odt ? xml.replace(/<text:(s|tab|line-break)\/>/g, " ") : xml.replace(/<w:(tab|br)\/>/g, " ");
  return xml.split(odt ? /<\/text:p>|<\/text:h>/ : /<\/w:p>/).map((m) => decode(m.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim()).filter(Boolean);
}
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
    if (mds.length) { for (const f of mds.slice(0, 80)) out.push(unMd(d.nom, d.nom, f)); return; }
    // ancien format : un dossier par aide avec .docx et .pdf
    const pdf = fichiers.find((f) => !f.dossier && /\.pdf$/i.test(f.nom));
    const doc = fichiers.find((f) => !f.dossier && /\.(docx|odt)$/i.test(f.nom) && !/^(~\$|\.~lock)/.test(f.nom));
    if (!pdf && !doc) return;
    let categorie = "", texte = "";
    if (doc) try {
      const r = await lire(dossier + "/" + d.nom + "/" + doc.nom);
      if (r) {
        const odt = /\.odt$/i.test(doc.nom), x = await unzip(await r.arrayBuffer(), odt ? "content.xml" : "word/document.xml");
        if (x) {
          const p = paragraphes(x, odt);
          categorie = p.slice(0, 6).find((l) => l.length > 2 && l.length < 50 && l === l.toUpperCase() && /[A-ZÀ-Ý]/.test(l) && !/^MAIRIE DE C/.test(l)) || "";
          texte = p.join(" ").slice(0, 6000);
        }
      }
    } catch (_) { /* document illisible : on garde le titre */ }
    out.push(Promise.resolve({ titre: d.nom, categorie, texte, modif: d.modif, pdf: pdf ? d.nom + "/" + pdf.nom : null, doc: doc ? d.nom + "/" + doc.nom : null, doc_id: doc?.id || null }));
  }));
  const liste = await Promise.all(out);
  return liste.sort((a: any, b: any) => (a.categorie || "~").localeCompare(b.categorie || "~", "fr") || a.titre.localeCompare(b.titre, "fr"));
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ erreur: "POST seulement" }, 405);
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "inconnue";
  let body: any;
  try { body = await req.json(); } catch { return json({ erreur: "Requête invalide" }, 400); }
  try {
    const moi = await rpc("portail_nc_qui", { p_code: String(body.code || "") }, ip);
    if (!moi || !moi.email) return json({ erreur: "CODE_INCONNU" }, 401);
    const a = body.action;

    if (a === "etat") return json({ lie: !!moi.login, login: moi.login || null });

    if (a === "debut") { // ouvre une connexion Nextcloud : l'élu s'identifie sur la VRAIE page Nextcloud
      const r = await fetch(NC() + "/index.php/login/v2", { method: "POST", headers: { "User-Agent": UA } });
      if (!r.ok) return json({ erreur: "Nextcloud injoignable (" + r.status + ")" }, 502);
      const d = await r.json();
      await rpc("portail_nc_flux", { p_email: moi.email, p_token: d.poll.token, p_endpoint: d.poll.endpoint }, ip);
      return json({ url: d.login }); // le jeton de suivi reste côté serveur
    }

    if (a === "suivi") { // l'élu a-t-il cliqué « Autoriser » ?
      if (moi.login) return json({ lie: true, login: moi.login });
      if (!moi.flux_token) return json({ lie: false, attente: false });
      if (!String(moi.flux_endpoint).startsWith(NC() + "/")) return json({ erreur: "Adresse de suivi inattendue" }, 400);
      const r = await fetch(moi.flux_endpoint, {
        method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": UA },
        body: "token=" + encodeURIComponent(moi.flux_token),
      });
      if (r.status === 404) return json({ lie: false, attente: true });
      if (!r.ok) return json({ erreur: "Nextcloud : " + r.status }, 502);
      const d = await r.json();
      // identifiant interne (uid), utile pour retrouver les cartes Deck attribuées
      let uid = d.loginName;
      const u = await nc("/ocs/v2.php/cloud/user?format=json", d.loginName, d.appPassword);
      if (u.ok) uid = (await u.json())?.ocs?.data?.id || uid;
      await rpc("portail_nc_lier", { p_email: moi.email, p_login: uid, p_secret: await chiffrer(JSON.stringify({ p: d.appPassword, l: d.loginName })) }, ip);
      return json({ lie: true, login: uid });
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
      const dossier = normDossier(moi.aides);
      if (!dossier) return json({ erreur: "Le dossier des aides n'est pas encore réglé (Réglages > Liaison Nextcloud)" }, 400);
      const pass = await secretDe(moi);
      try {
        if (a === "aides") return json({ aides: await aides(moi.login, pass, dossier), lien: NC() + "/index.php/apps/files/?dir=/" + encPath(dossier) });
        // fiche : renvoie un fichier (note .md, image, PDF, Word) SITUÉ DANS le dossier des aides
        const chemin = String(body.chemin || (body.titre && body.pdf ? body.titre + "/" + body.pdf : ""));
        const parts = chemin.split("/");
        if (!chemin || chemin.length > 400 || parts.some((x) => !x || x === "." || x === ".." || x.includes("\\")) || !/\.(md|pdf|docx|png|jpe?g|gif|webp)$/i.test(chemin))
          return json({ erreur: "Fiche invalide" }, 400);
        const r = await nc(davBase(moi.login) + "/" + encPath(dossier + "/" + chemin), moi.login, pass);
        if (r.status === 401) throw new Error("NC_REFUSE");
        if (!r.ok) return json({ erreur: "Fichier introuvable (" + r.status + ")" }, 404);
        const ext = (chemin.match(/\.(\w+)$/) || [])[1].toLowerCase();
        const types: Record<string, string> = { md: "text/markdown; charset=utf-8", pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
          docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" };
        return new Response(r.body, { headers: { ...CORS, "Content-Type": types[ext] || "application/octet-stream", "Cache-Control": "private, max-age=300" } });
      } catch (e) {
        if ((e as Error).message === "NC_REFUSE" && await vraimentRefuse(moi.login, pass)) { await rpc("portail_nc_delier", { p_email: moi.email }, ip); return json({ erreur: "NON_LIE" }, 403); }
        if ((e as Error).message === "NC_REFUSE") return json({ erreur: "Nextcloud refuse l'accès pour le moment, réessayez dans une minute" }, 503);
        throw e;
      }
    }

    if (a === "affichage") { // planning des panneaux (fichier Excel réglé par l'admin)
      if (!moi.login) return json({ erreur: "NON_LIE" }, 403);
      const f = normDossier(moi.affichage);
      if (!f || !/\.xlsx$/i.test(f)) return json({ erreur: "Le fichier du planning d'affichage n'est pas encore réglé (Réglages > Liaison Nextcloud)" }, 400);
      const pass = await secretDe(moi);
      const r = await nc(davBase(moi.login) + "/" + encPath(f), moi.login, pass);
      if (r.status === 401 && await vraimentRefuse(moi.login, pass)) { await rpc("portail_nc_delier", { p_email: moi.email }, ip); return json({ erreur: "NON_LIE" }, 403); }
      if (!r.ok) return json({ erreur: "Planning introuvable dans votre Nextcloud (" + r.status + ")" }, 404);
      return new Response(r.body, { headers: { ...CORS, "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" } });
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
    return json({ erreur: String((e as Error).message || e) }, 500);
  }
}

if ((globalThis as any).Deno?.serve) (globalThis as any).Deno.serve(handle);
