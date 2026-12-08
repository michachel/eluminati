// MODÈLE. Sur GitHub, créez UNE FOIS un fichier nommé config.js avec ce contenu rempli (voir LISEZ-MOI.txt).
// config.js n'est pas dans le zip : les mises à jour ne l'écrasent donc jamais. Sert au portail ET à l'appli flyers.
window.FLYERS_CONFIG = {
  // Supabase > Project Settings > API > Project URL
  supabaseUrl: "https://XXXXXXXX.supabase.co",
  // Supabase > Project Settings > API > clé « anon public » (ou « publishable »).
  // Elle peut être publique : la base est protégée par les règles du script SQL.
  // Ne mettez JAMAIS ici la clé « service_role » (ou « secret »).
  supabaseAnonKey: "COLLER-ICI-LA-CLE-ANON"
};
