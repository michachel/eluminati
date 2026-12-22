// Élu'minati : relais public « battues » (Supabase Edge Function, sans identifiant)
// Lit le classeur des battues (battues.xlsm, onglet « Battues ») par son LIEN DE PARTAGE PUBLIC Nextcloud (lecture seule)
// et le renvoie en JSON pour le bloc « Battues gros gibier » du site (Ametys) :
//   { maj: "AAAA-MM-JJ", battues: [{ date: "AAAA-MM-JJ", commune, statut, remarque }] }
// Adresse à mettre dans le bloc : https://<projet>.supabase.co/functions/v1/battues/battues.json
// Le lien de partage est réglé dans portail_config (data.battues.partage), pas dans ce code.
import * as XLSX from "npm:xlsx@0.18.5";

const env = (k: string, d = "") => (globalThis as any).Deno?.env.get(k) ?? d;
const NC = () => env("NC_URL", "https://espace-frontonnais.atd31.fr").replace(/\/+$/, "");
const UA = "Eluminati (Cepet)";
// Même certificat intermédiaire que le relais « nextcloud » (le serveur de l'ATD ne l'envoie plus depuis déc. 2026)
const GS_R46_OV_2025 = "-----BEGIN CERTIFICATE-----\nMIIFfDCCA2SgAwIBAgIRAIRDWJCDb2c5QYLLnJpdyZ8wDQYJKoZIhvcNAQELBQAw\nRjELMAkGA1UEBhMCQkUxGTAXBgNVBAoTEEdsb2JhbFNpZ24gbnYtc2ExHDAaBgNV\nBAMTE0dsb2JhbFNpZ24gUm9vdCBSNDYwHhcNMjUwOTE3MDI1NTU2WhcNMjkwNjIz\nMDAwMDAwWjBUMQswCQYDVQQGEwJCRTEZMBcGA1UEChMQR2xvYmFsU2lnbiBudi1z\nYTEqMCgGA1UEAxMhR2xvYmFsU2lnbiBHQ0MgUjQ2IE9WIFRMUyBDQSAyMDI1MIIB\nIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEA1JyrGiv+210Lw4LTp9qxx9WC\no6w8HnxcTKr5XwR6WwtKidGXriLqGXtBINGTi4HUZ1Vl3FUIvscLwNcq2DRLwjWs\ncYFNClVnuSw4CtwAcfa7Iltz+0FmFeh/KOWv5BfgCxAo9FaeXRG725b2eedo/7fb\n0zBc6M/XcfQREVteZ6GovnLE96+T8RzRImvX38Y8vZoulp/XWv3p09C1pgp/53+1\nitDl7xbrM4sglGNkeJ5LBN2dOR1sqWCMZ/V4a4cPQwopBtZis1vVh7/k4S6Ysgk0\nCTi5vei0RSEIhxoFk48BHSXzTA4FJxqjfauYCZ4M5tmZ/R5VgXOZ4Ck/PifnXQID\nAQABo4IBVTCCAVEwDgYDVR0PAQH/BAQDAgGGMBMGA1UdJQQMMAoGCCsGAQUFBwMB\nMBIGA1UdEwEB/wQIMAYBAf8CAQAwHQYDVR0OBBYEFGl0Pq/DWwGVSe4UQVqT+rEw\nmNqiMB8GA1UdIwQYMBaAFANcq3OBh6jMsKbVlOI2lkn/BZksMHsGCCsGAQUFBwEB\nBG8wbTAuBggrBgEFBQcwAYYiaHR0cDovL29jc3AuZ2xvYmFsc2lnbi5jb20vcm9v\ndHI0NjA7BggrBgEFBQcwAoYvaHR0cDovL3NlY3VyZS5nbG9iYWxzaWduLmNvbS9j\nYWNlcnQvcm9vdHI0Ni5jcnQwNgYDVR0fBC8wLTAroCmgJ4YlaHR0cDovL2NybC5n\nbG9iYWxzaWduLmNvbS9yb290cjQ2LmNybDAhBgNVHSAEGjAYMAgGBmeBDAECAjAM\nBgorBgEEAaAyCgECMA0GCSqGSIb3DQEBCwUAA4ICAQBEUTiKxe5jEintARUvLBm9\nqWZtGiOSV9E+3bntbFFBDBAroqwB6Cj53Zp/W08HwgxaPXdkVaRNYHB/eAatEtSm\n1ldtoorfPc+mVlzbwCwfbpIs2uqW5rF78ne37qy2o+iVnJptq9AzPnlC03+zhhB9\nJwmjUXVtPuqQZ96tFl0fAT77xGSLzCO8yfEDrxCqdWz2wneShSbCCsC15JB07OgO\nStE+MsVBkwe5+PNzAlAr8NZ6f8mzeY/FzaBzlhYw5+c1yyzXJqp+gjRXWrLpD3Ho\nhGOvIXIvCBnyVrYI/HPe6DR5w7oteui9Rt0xfUUudaTkt0iz7fc23eGboZ+bpvgT\ngbd/kYK6JOrxawMyfBYxrR5zDHIJX0Mws99DNgACKBUfFadKAfwFw0+0airY5WAI\nXs8yhCb5XGwyzVpcB30BrQbWtqdI0PoE9usNvNbH3YFGfuS8oRmAJEgUUQnwOoGK\njMWtHacw0n8QESdRM274LJvLd9nwawYU4svJpf06FtKPqGH3nXefL741NO9KzDAG\nPM11YScyJVfYdBDXFM86HU1fBGTKlkLcG/qMJxOqppY4wydRI3koSH6A78nO2QaJ\nyqjTOQyCNHaSlmGjdiOvhJ8y1PiazHnuvWBx6z+7JJF2ukqqfjlSARwyfkfnRUIY\nla7ZYEqcc56eoPAiElhvrg==\n-----END CERTIFICATE-----\n";
let CLIENT: any = undefined;
try { CLIENT = (globalThis as any).Deno?.createHttpClient?.({ caCerts: [GS_R46_OV_2025] }); } catch (_) { /* autorités habituelles seules */ }
const ncFetch = (url: string, init: RequestInit = {}) => fetch(url, CLIENT ? ({ ...init, client: CLIENT } as any) : init);

const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" };
const json = (d: unknown, status = 200, cache = "public, max-age=300") =>
  new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": cache } });

async function lienPartage(): Promise<string> {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(env("SUPABASE_URL") + "/rest/v1/portail_config?id=eq.1&select=data", { headers: { apikey: key, Authorization: "Bearer " + key } });
  if (!r.ok) throw new Error("Réglages illisibles");
  return String((await r.json())?.[0]?.data?.battues?.partage || "").trim();
}
const iso = (d: Date) => d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0");
function date(v: unknown): string | null {
  if (typeof v === "number" && v > 30000 && v < 80000) return iso(new Date(Math.round((v - 25569) * 864e5)));
  const s = String(v ?? "").trim(); let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return m[1] + "-" + m[2].padStart(2, "0") + "-" + m[3].padStart(2, "0");
  if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})/))) return (+m[3] < 100 ? 2000 + +m[3] : +m[3]) + "-" + m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
  return null;
}
const norm = (s: unknown) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

let CACHE: { t: number; d: any } | null = null;
const CACHE_MS = 5 * 60 * 1000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "GET") return json({ erreur: "GET seulement" }, 405);
  if (CACHE && Date.now() - CACHE.t < CACHE_MS) return json(CACHE.d);
  try {
    const lien = await lienPartage();
    const m = lien.match(/\/s\/([A-Za-z0-9]{8,64})/);
    if (!m || !lien.startsWith(NC() + "/")) return json({ erreur: "Lien de partage du classeur des battues non réglé" }, 503, "no-store");
    const r = await ncFetch(NC() + "/s/" + m[1] + "/download", { headers: { "User-Agent": UA } });
    if (!r.ok) return json({ erreur: "Classeur illisible (" + r.status + ")" }, 502, "no-store");
    const modif = r.headers.get("last-modified");
    const wb = XLSX.read(new Uint8Array(await r.arrayBuffer()), { type: "array" });
    const ws = wb.Sheets["Battues"] || wb.Sheets[wb.SheetNames[0]];
    const rows: any[][] = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: "" });
    const tete = (rows[0] || []).map(norm);
    const col = (nom: string, def: number) => { const i = tete.findIndex((t) => t.startsWith(nom)); return i >= 0 ? i : def; };
    const cD = col("date", 0), cC = col("commune", 1), cS = col("statut", 2), cR = col("remarque", 3);
    const battues = rows.slice(1).map((l) => ({ date: date(l[cD]), commune: String(l[cC] ?? "").trim(), statut: String(l[cS] ?? "").trim(), remarque: String(l[cR] ?? "").trim() }))
      .filter((b) => b.date).sort((a, b) => a.date!.localeCompare(b.date!)).slice(0, 500);
    const d = { maj: modif && !isNaN(Date.parse(modif)) ? iso(new Date(modif)) : null, battues };
    CACHE = { t: Date.now(), d };
    return json(d);
  } catch (e) {
    if (CACHE) return json(CACHE.d); // Nextcloud indisponible : dernière version lue
    return json({ erreur: String((e as Error).message || e) }, 502, "no-store");
  }
});
