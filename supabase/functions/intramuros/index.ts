// Élu'minati : événements IntraMuros de Cépet (Supabase Edge Function « intramuros », verify JWT OFF)
// IntraMuros n'a pas d'API documentée : on lit les adresses publiques, sans clé, qu'utilise son widget officiel
// pour les sites des communes. Données publiques (ce que voient les habitants). Non officiel : tout est lu prudemment.
// Identifiants de Cépet : ceux du widget officiel (city 5448, agglo 614). Résultat gardé 15 minutes en mémoire.

const API = "https://api.appli-intramuros.com/_public";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};
const json = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "public, max-age=600" } });

async function get(path: string, q: Record<string, string | number | null> = {}) {
  const u = new URL(API + path);
  for (const [k, v] of Object.entries(q)) if (v !== null && v !== "") u.searchParams.set(k, String(v));
  u.searchParams.set("source", "widget");
  const r = await fetch(u, { headers: { Accept: "application/json, text/plain, */*", "User-Agent": "Mozilla/5.0 (Eluminati Cepet)",
    Origin: "https://widget.intramuros.org", Referer: "https://widget.intramuros.org/" }, signal: AbortSignal.timeout(15000) });
  const t = await r.text();
  if (!r.ok) { console.error("intramuros: HTTP", r.status, u.toString(), t.slice(0, 300)); throw new Error("IntraMuros : " + r.status); }
  try { return JSON.parse(t); } catch { console.error("intramuros: pas du JSON", t.slice(0, 300)); throw new Error("IntraMuros : réponse illisible"); }
}
const texte = (h: unknown) => String(h || "").replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/(p|div|li|h\d)>/gi, "\n").replace(/<[^>]*>/g, "")
  .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&#39;|&apos;|&rsquo;/g, "’").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">")
  .replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const https = (v: unknown) => { try { const u = new URL(String(v)); return u.protocol === "https:" ? u.toString() : null; } catch { return null; } };
// l'affiche : le nom du champ n'est pas documenté, on essaie les plus courants
function affiche(e: any): string | null {
  for (const k of ["image", "image_url", "picture", "photo", "cover", "thumbnail", "illustration", "poster", "media", "visual"]) {
    const v = e?.[k]; const u = https(typeof v === "object" && v ? (v.url || v.src || v.large || v.medium || v.original) : v); if (u) return u;
  }
  for (const k of ["images", "pictures", "photos", "medias", "attachments"]) {
    const a = e?.[k]; if (Array.isArray(a) && a.length) { const v = a[0]; const u = https(typeof v === "object" ? (v.url || v.src || v.image || v.file) : v); if (u) return u; }
  }
  return null;
}

let CACHE: { t: number; d: unknown } | null = null;
const LIEU = { city: 5448, agglo: 614, nom: "Cépet" };

async function evenements() {
  const rep = await get("/events/", { "city-id": LIEU.city, "agglo-id": LIEU.agglo }) as any;
  const brut: any[] = Array.isArray(rep) ? rep : (rep?.results || rep?.data || rep?.events || []);
  if (!Array.isArray(rep)) console.log("intramuros: réponse objet, clés =", Object.keys(rep || {}).join(","));
  if (brut?.length) console.log("intramuros: champs =", Object.keys(brut[0]).join(","), "| affiche =", affiche(brut[0]), "| exemple =", JSON.stringify(brut[0]).slice(0, 1500));
  const maintenant = Date.now() - 12 * 3600e3;
  const ev = (Array.isArray(brut) ? brut : []).map((e) => {
    const debut = e.start_date || e.date || null, fin = e.end_date || debut;
    return { id: String(e.id), titre: texte(e.title).slice(0, 160) || "Événement", texte: texte(e.description).slice(0, 1500),
      debut, fin, lieu: texte(e.address_label || e.place || "").slice(0, 160), image: affiche(e), lien: https(e.url) || https(e.link) };
  }).filter((e) => e.id && (!e.fin || Date.parse(e.fin) >= maintenant))
    .sort((a, b) => String(a.debut || "9").localeCompare(String(b.debut || "9"))).slice(0, 15);
  return { commune: LIEU.nom, evenements: ev };
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    if (!CACHE || Date.now() - CACHE.t > 15 * 60e3) CACHE = { t: Date.now(), d: await evenements() };
    return json(CACHE.d);
  } catch (e) {
    console.error("intramuros: erreur", String((e as Error).message || e));
    if (CACHE) return json(CACHE.d); // IntraMuros en panne : dernière version connue
    return json({ erreur: String((e as Error).message || e) }, 502);
  }
}
if ((globalThis as any).Deno?.serve) (globalThis as any).Deno.serve(handle);
