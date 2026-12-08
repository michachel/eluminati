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

async function nc(path: string, login: string, pass: string, init: RequestInit = {}) {
  return fetch(NC() + path, {
    ...init,
    headers: {
      Authorization: "Basic " + btoa(unescape(encodeURIComponent(login + ":" + pass))),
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
        id: c.id, titre: c.title, description: String(c.description || "").slice(0, 400),
        echeance: c.duedate || null, fait: !!c.done, colonne: st.title, tableau: b.title, couleur: b.color || "",
        etiquettes: (c.labels || []).map((l: any) => l.title), lien: NC() + "/index.php/apps/deck/#/board/" + b.id + "/card/" + c.id,
      });
    }
  }));
  cartes.sort((a, b) => (a.fait ? 1 : 0) - (b.fait ? 1 : 0) || String(a.echeance || "9").localeCompare(String(b.echeance || "9")));
  return { cartes };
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
      await rpc("portail_nc_lier", { p_email: moi.email, p_login: uid, p_secret: await chiffrer(d.appPassword) }, ip);
      return json({ lie: true, login: uid });
    }

    if (a === "delier") {
      if (moi.login && moi.secret) {
        try { await nc("/ocs/v2.php/core/apppassword", moi.login, await dechiffrer(moi.secret), { method: "DELETE" }); } catch (_) { /* déjà révoqué */ }
      }
      await rpc("portail_nc_delier", { p_email: moi.email }, ip);
      return json({ lie: false });
    }

    if (a === "deck") {
      if (!moi.login) return json({ erreur: "NON_LIE" }, 403);
      const r = await deck(moi.login, await dechiffrer(moi.secret));
      if (r.erreur === "NC_REFUSE") { // mot de passe d'application révoqué dans Nextcloud
        await rpc("portail_nc_delier", { p_email: moi.email }, ip);
        return json({ erreur: "NON_LIE" }, 403);
      }
      return json(r);
    }
    return json({ erreur: "Action inconnue" }, 400);
  } catch (e) {
    return json({ erreur: String((e as Error).message || e) }, 500);
  }
}

if ((globalThis as any).Deno?.serve) (globalThis as any).Deno.serve(handle);
