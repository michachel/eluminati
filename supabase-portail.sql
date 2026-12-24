-- ======================================================================
-- ÉLU'MINATI : schéma complet de la base Supabase (projet « cepet »)
-- ======================================================================
-- Reconstruit le 13/12/2026 (v3.18) à partir de la base en service : c'est la référence.
-- Il remplace l'ancien fichier, qui empilait les versions successives des fonctions,
-- et l'ancien supabase-flyers.sql (les tables de l'appli Flyers sont incluses ici).
--
-- Usage :
--   - Base existante : rien à faire, elle est déjà à jour.
--   - Nouveau projet Supabase : coller tout le fichier dans SQL Editor et exécuter,
--     puis créer le premier code administrateur :
--       select portail_code_initial('prenom.nom@cepet.fr');   -- voir LISEZ-MOI
--   - Une évolution : migration eluminati_vXYZ_… appliquée à la base, puis reportée dans ce fichier.
--
-- Sécurité : RLS activée partout, aucun accès direct aux tables pour anon / authenticated
-- (sauf kv pour l'admin Flyers connecté). Tout passe par les fonctions portail_* en
-- « security definer », qui vérifient le code ou la session de l'appareil.
-- Les fonctions sans « grant » ne sont appelables que par le relais (service_role).

set check_function_bodies = off;

-- Extensions (déjà présentes sur Supabase)
create extension if not exists citext with schema public;
create extension if not exists pgcrypto with schema extensions;

-- ======================================================================
-- 1. TABLES
-- ======================================================================

create sequence if not exists public.portail_perm_journal_id_seq; -- numéros du journal (nom historique)

-- Appli Flyers (connexion admin par Supabase Auth, données en clé/valeur)
create table if not exists public.flyers_admins (
  user_id     uuid not null,
  constraint flyers_admins_pkey PRIMARY KEY (user_id)
);
alter table public.flyers_admins enable row level security;
revoke all on public.flyers_admins from anon, authenticated;

create table if not exists public.flyers_fails (
  ip          text not null default ''::text,
  camp        text not null,
  at          timestamp with time zone not null default now()
);
create index if not exists flyers_fails_ip ON public.flyers_fails USING btree (ip, at);
alter table public.flyers_fails enable row level security;
revoke all on public.flyers_fails from anon, authenticated;

create table if not exists public.kv (
  path        text not null,
  parent      text not null,
  data        jsonb not null,
  updated_at  timestamp with time zone not null default now(),
  constraint kv_pkey PRIMARY KEY (path)
);
create index if not exists kv_parent ON public.kv USING btree (parent);
alter table public.kv enable row level security;
revoke all on public.kv from anon, authenticated;


-- Élus, appareils et sessions (identité = compte Nextcloud, code de 3 jours pour la 1re connexion)
create table if not exists public.portail_membres (
  email       citext not null,
  nom         text not null default ''::text,
  fonction    text not null default ''::text,
  groupe      text not null default ''::text,
  admin       boolean not null default false,
  code_hash   text,
  code_le     timestamp with time zone,
  vu_le       timestamp with time zone,
  created_at  timestamp with time zone not null default now(),
  nc_uid      text,
  roles       text[] not null default '{}'::text[],
  constraint portail_membres_pkey PRIMARY KEY (email),
  constraint portail_membres_code_hash_key UNIQUE (code_hash),
  constraint portail_membres_nc_uid_key UNIQUE (nc_uid),
  constraint portail_membres_email_check CHECK ((email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'::citext))
);
alter table public.portail_membres enable row level security;
revoke all on public.portail_membres from anon, authenticated;

create table if not exists public.portail_appareils (
  id          uuid not null default gen_random_uuid(),
  email       citext not null,
  nom         text not null default ''::text,
  cle_pub     jsonb not null,
  cree_le     timestamp with time zone not null default now(),
  vu_le       timestamp with time zone,
  nc_ok_le    timestamp with time zone not null default now(),
  revoque_le  timestamp with time zone,
  constraint portail_appareils_pkey PRIMARY KEY (id),
  constraint portail_appareils_email_fkey FOREIGN KEY (email) REFERENCES portail_membres(email) ON DELETE CASCADE
);
alter table public.portail_appareils enable row level security;
revoke all on public.portail_appareils from anon, authenticated;

create table if not exists public.portail_sessions (
  jeton_hash  text not null,
  appareil    uuid not null,
  email       citext not null,
  expire_le   timestamp with time zone not null,
  constraint portail_sessions_pkey PRIMARY KEY (jeton_hash),
  constraint portail_sessions_appareil_fkey FOREIGN KEY (appareil) REFERENCES portail_appareils(id) ON DELETE CASCADE,
  constraint portail_sessions_email_fkey FOREIGN KEY (email) REFERENCES portail_membres(email) ON DELETE CASCADE
);
create index if not exists portail_sessions_exp ON public.portail_sessions USING btree (expire_le);
alter table public.portail_sessions enable row level security;
revoke all on public.portail_sessions from anon, authenticated;

create table if not exists public.portail_flux (
  id_hash     text not null,
  token       text not null,
  endpoint    text not null,
  cle_pub     jsonb not null,
  nom         text not null default ''::text,
  le          timestamp with time zone not null default now(),
  constraint portail_flux_pkey PRIMARY KEY (id_hash)
);
alter table public.portail_flux enable row level security;
revoke all on public.portail_flux from anon, authenticated;

create table if not exists public.portail_nc (
  email       citext not null,
  login       text,
  secret      text,
  lie_le      timestamp with time zone,
  flux_token  text,
  flux_endpoint text,
  flux_le     timestamp with time zone,
  constraint portail_nc_pkey PRIMARY KEY (email),
  constraint portail_nc_email_fkey FOREIGN KEY (email) REFERENCES portail_membres(email) ON DELETE CASCADE
);
alter table public.portail_nc enable row level security;
revoke all on public.portail_nc from anon, authenticated;

create table if not exists public.portail_echecs (
  ip          text not null,
  at          timestamp with time zone not null default now()
);
create index if not exists portail_echecs_ip ON public.portail_echecs USING btree (ip, at);
alter table public.portail_echecs enable row level security;
revoke all on public.portail_echecs from anon, authenticated;


-- Réglages partagés, annuaire, photos et listes internes
create table if not exists public.portail_config (
  id          integer not null default 1,
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamp with time zone not null default now(),
  constraint portail_config_pkey PRIMARY KEY (id),
  constraint portail_config_id_check CHECK ((id = 1))
);
alter table public.portail_config enable row level security;
revoke all on public.portail_config from anon, authenticated;

create table if not exists public.portail_annuaire (
  id          integer not null default 1,
  data        jsonb,
  updated_at  timestamp with time zone not null default now(),
  updated_by  text,
  constraint portail_annuaire_pkey PRIMARY KEY (id),
  constraint portail_annuaire_id_check CHECK ((id = 1))
);
alter table public.portail_annuaire enable row level security;
revoke all on public.portail_annuaire from anon, authenticated;

create table if not exists public.portail_photos (
  cle         text not null,
  img         text not null,
  updated_at  timestamp with time zone not null default now(),
  constraint portail_photos_pkey PRIMARY KEY (cle),
  constraint portail_photos_img_check CHECK (((img ~~ 'data:image/jpeg;base64,%'::text) AND (length(img) < 80000)))
);
alter table public.portail_photos enable row level security;
revoke all on public.portail_photos from anon, authenticated;

create table if not exists public.portail_ann_listes (
  id          uuid not null default gen_random_uuid(),
  titre       text not null,
  prive       boolean not null default true,
  lignes      jsonb not null default '[]'::jsonb,
  maj_le      timestamp with time zone not null default now(),
  maj_par     citext,
  constraint portail_ann_listes_pkey PRIMARY KEY (id),
  constraint portail_ann_listes_titre_check CHECK (((length(titre) >= 1) AND (length(titre) <= 80)))
);
alter table public.portail_ann_listes enable row level security;
revoke all on public.portail_ann_listes from anon, authenticated;


-- Permanences d'élus
create table if not exists public.portail_permanences (
  id          uuid not null default gen_random_uuid(),
  debut       timestamp with time zone not null,
  fin         timestamp with time zone not null,
  lieu        text not null default ''::text,
  note        text not null default ''::text,
  elus        citext[] not null default '{}'::citext[],
  maj_le      timestamp with time zone not null default now(),
  maj_par     citext,
  constraint portail_permanences_pkey PRIMARY KEY (id),
  constraint portail_permanences_check CHECK ((fin > debut)),
  constraint portail_permanences_lieu_check CHECK ((length(lieu) <= 120)),
  constraint portail_permanences_note_check CHECK ((length(note) <= 300))
);
create index if not exists portail_permanences_debut ON public.portail_permanences USING btree (debut);
alter table public.portail_permanences enable row level security;
revoke all on public.portail_permanences from anon, authenticated;

create table if not exists public.portail_perm_rdv (
  id          uuid not null default gen_random_uuid(),
  perm        uuid not null,
  debut       timestamp with time zone not null,
  fin         timestamp with time zone not null,
  qui         text,
  objet       text not null default ''::text,
  maj_le      timestamp with time zone not null default now(),
  maj_par     citext,
  constraint portail_perm_rdv_pkey PRIMARY KEY (id),
  constraint portail_perm_rdv_perm_fkey FOREIGN KEY (perm) REFERENCES portail_permanences(id) ON DELETE CASCADE,
  constraint portail_perm_rdv_check CHECK ((fin > debut)),
  constraint portail_perm_rdv_objet_check CHECK ((length(objet) <= 300)),
  constraint portail_perm_rdv_qui_check CHECK ((length(qui) <= 120))
);
create index if not exists portail_perm_rdv_perm ON public.portail_perm_rdv USING btree (perm);
alter table public.portail_perm_rdv enable row level security;
revoke all on public.portail_perm_rdv from anon, authenticated;


-- Journal (qui a fait quoi : permanences 1 mois, le reste 6 mois)
create table if not exists public.portail_journal (
  id          bigint not null default nextval('portail_perm_journal_id_seq'::regclass),
  le          timestamp with time zone not null default now(),
  par         citext,
  samedi      date,
  action      text not null,
  detail      text not null default ''::text,
  appli       text not null default 'permanences'::text,
  constraint portail_perm_journal_pkey PRIMARY KEY (id)
);
create index if not exists portail_journal_le ON public.portail_journal USING btree (le DESC);
alter table public.portail_journal enable row level security;
revoke all on public.portail_journal from anon, authenticated;

alter sequence public.portail_perm_journal_id_seq owned by public.portail_journal.id;
-- ======================================================================
-- 2. FONCTIONS (on n'accède aux tables que par elles)
-- ======================================================================

-- ----------------------------------------------------------------------
-- Outils communs (code, empreintes, adresse IP)
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portail_hash(p text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$ select encode(sha256(convert_to('eluminati:' || public.portail_norm(p), 'UTF8')), 'hex') $function$;
revoke all on function public.portail_hash(p text) from public;

CREATE OR REPLACE FUNCTION public.portail_ip()
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(
    nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1)), ''),
    current_setting('request.headers', true)::json->>'x-real-ip', 'inconnue') $function$;
revoke all on function public.portail_ip() from public;

CREATE OR REPLACE FUNCTION public.portail_jeton_hash(p text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$ select encode(sha256(convert_to('eluminati-session:' || coalesce(p,''), 'UTF8')), 'hex') $function$;
revoke all on function public.portail_jeton_hash(p text) from public;

CREATE OR REPLACE FUNCTION public.portail_norm(p text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$ select upper(regexp_replace(coalesce(p,''), '[^A-Za-z0-9]', '', 'g')) $function$;
revoke all on function public.portail_norm(p text) from public;

CREATE OR REPLACE FUNCTION public.portail_nouveau_code()
 RETURNS text
 LANGUAGE plpgsql
AS $function$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; h text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''); r text := ''; i int;
begin
  for i in 0..7 loop
    r := r || substr(a, (('x' || substr(h, i*2 + 1, 2))::bit(8)::int % 32) + 1, 1);
  end loop;
  return substr(r,1,4) || '-' || substr(r,5,4);
end $function$;
revoke all on function public.portail_nouveau_code() from public;


-- ----------------------------------------------------------------------
-- Qui appelle ? (code ou session d'appareil → fiche de l'élu, admin, rôle)
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portail_admin(p_code text)
 RETURNS portail_membres
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return m; end if;
  if not m.admin then raise exception 'Réservé aux administrateurs' using errcode = 'P0003'; end if;
  return m;
end $function$;
revoke all on function public.portail_admin(p_code text) from public;

CREATE OR REPLACE FUNCTION public.portail_opposition(m portail_membres)
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$ select coalesce(m.groupe, '') ~* 'oppos' $function$;
revoke all on function public.portail_opposition(m portail_membres) from public;

CREATE OR REPLACE FUNCTION public.portail_qui(p_code text, p_mode text DEFAULT 'normal'::text)
 RETURNS portail_membres
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres; v_ip text := portail_ip(); s public.portail_sessions; par_code boolean := false;
begin
  if (select count(*) from portail_echecs where ip = v_ip and at > now() - interval '10 minutes') >= 20 then
    raise exception 'Trop d''essais : réessayez dans 10 minutes' using errcode = 'P0001';
  end if;
  if coalesce(p_code, '') like 'S-%' then
    select * into s from portail_sessions where jeton_hash = portail_jeton_hash(p_code);
    if s.jeton_hash is not null and s.expire_le > now()
       and exists (select 1 from portail_appareils a where a.id = s.appareil and a.revoque_le is null) then
      select * into m from portail_membres where email = s.email;
    elsif s.jeton_hash is not null then
      raise exception 'SESSION_EXPIREE' using errcode = 'P0005';
    end if;
  else
    select * into m from portail_membres where code_hash is not null and code_hash = portail_hash(p_code);
    if m.email is not null and m.code_le < now() - interval '3 days' then
      raise exception 'CODE_EXPIRE' using errcode = 'P0006';
    end if;
    par_code := m.email is not null;
  end if;
  if m.email is null then
    insert into portail_echecs(ip) values (v_ip);
    delete from portail_echecs where at < now() - interval '1 day';
    return m;
  end if;
  perform set_config('portail.qui', m.email::text, true);
  perform set_config('portail.acces', case when par_code then 'code' else 'appareil' end, true);
  update portail_membres set vu_le = now() where email = m.email and (vu_le is null or vu_le < now() - interval '1 hour');
  if par_code then m.admin := false; m.roles := '{}'; end if;  -- accès provisoire : élu simple
  return m;
end $function$;
revoke all on function public.portail_qui(p_code text, p_mode text) from public;

CREATE OR REPLACE FUNCTION public.portail_role(p_code text, p_role text)
 RETURNS portail_membres
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return m; end if;
  if not (m.admin or p_role = any(m.roles)) then raise exception 'Réservé aux administrateurs' using errcode = 'P0003'; end if;
  return m;
end $function$;
revoke all on function public.portail_role(p_code text, p_role text) from public;


-- ----------------------------------------------------------------------
-- Appli Flyers d'origine
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.flyers_check(p_camp text, p_code text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c jsonb; v_ip text := flyers_ip();
begin
  if (select count(*) from flyers_fails where ip = v_ip and at > now() - interval '10 minutes') >= 20 then
    raise exception 'trop_d_essais';
  end if;
  select data into c from kv where path = 'campaigns/' || p_camp;
  if c is null or coalesce((c->>'archived')::boolean, false) or c->>'code' is null or c->>'code' <> p_code then
    insert into flyers_fails(ip, camp) values (v_ip, left(coalesce(p_camp, ''), 80));
    delete from flyers_fails where at < now() - interval '1 day';
    return false;
  end if;
  return true;
end $function$;
revoke all on function public.flyers_check(p_camp text, p_code text) from public;

CREATE OR REPLACE FUNCTION public.flyers_ip()
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce(
    nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1)), ''),
    current_setting('request.headers', true)::json->>'x-real-ip',
    'inconnue') $function$;
revoke all on function public.flyers_ip() from public;

CREATE OR REPLACE FUNCTION public.flyers_is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.flyers_admins where user_id = auth.uid()) $function$;

CREATE OR REPLACE FUNCTION public.flyers_ping()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select 'ok ' || (select count(*) from kv)::text $function$;
grant execute on function public.flyers_ping() to anon, authenticated;

CREATE OR REPLACE FUNCTION public.flyers_set_done(p_camp text, p_code text, p_street text, p_done boolean, p_group text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not flyers_check(p_camp, p_code) then return 'numero_incorrect'; end if;
  if p_street !~ '^[A-Za-z0-9_-]{1,80}$' then return 'rue_invalide'; end if;
  if p_done then
    insert into kv(path, parent, data) values (
      'campaigns/' || p_camp || '/done/' || p_street, 'campaigns/' || p_camp || '/done',
      jsonb_build_object('by', '', 'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'zone', coalesce((select data->'assign'->>p_street from kv where path = 'config/zones'), ''),
        'byGroup', left(coalesce(p_group, ''), 40)))
    on conflict (path) do nothing;
  else
    delete from kv where path = 'campaigns/' || p_camp || '/done/' || p_street;
  end if;
  return 'ok';
end $function$;
grant execute on function public.flyers_set_done(p_camp text, p_code text, p_street text, p_done boolean, p_group text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.flyers_state(p_camp text, p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d jsonb;
begin
  if not flyers_check(p_camp, p_code) then return jsonb_build_object('error', 'numero_incorrect'); end if;
  select coalesce(jsonb_object_agg(split_part(path,'/',4), data), '{}'::jsonb) into d
    from kv where parent = 'campaigns/' || p_camp || '/done';
  return jsonb_build_object(
    'campaign', (select data - 'code' from kv where path = 'campaigns/' || p_camp),
    'streets',  (select data from kv where path = 'config/streets'),
    'zones',    (select data from kv where path = 'config/zones'),
    'done',     d);
end $function$;
grant execute on function public.flyers_state(p_camp text, p_code text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.flyers_touch()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$ begin new.updated_at := now(); return new; end $function$;


-- ----------------------------------------------------------------------
-- Accueil : état, réglages, campagne de flyers en cours
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portail_campagne_en_cours()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare r jsonb;
begin
  select jsonb_build_object('id', split_part(path, '/', 2), 'k', data->>'code', 'name', data->>'name') into r
    from kv where parent = 'campaigns' and not coalesce((data->>'archived')::boolean, false)
    order by data->>'createdAt' desc nulls last limit 1;
  return r;
exception when undefined_table then return null; -- appli flyers pas installée
end $function$;
revoke all on function public.portail_campagne_en_cours() from public;

CREATE OR REPLACE FUNCTION public.portail_config_maj(p_code text, p_data jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 200000 then raise exception 'Réglages invalides'; end if;
  update portail_config set data = p_data, updated_at = now() where id = 1;
  return 'ok';
end $function$;
revoke all on function public.portail_config_maj(p_code text, p_data jsonb) from public;
grant execute on function public.portail_config_maj(p_code text, p_data jsonb) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_etat(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code, 'etat');
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return jsonb_build_object(
    'acces', case when coalesce(p_code,'') like 'S-%' then 'appareil' else 'code' end,
    'code_expire_le', case when coalesce(p_code,'') not like 'S-%' then m.code_le + interval '3 days' end,
    'moi', jsonb_build_object('email', m.email, 'nom', m.nom, 'fonction', m.fonction, 'admin', m.admin, 'roles', to_jsonb(m.roles)),
    'config', (select data from portail_config where id = 1),
    'flyers', portail_campagne_en_cours(),
    'flyers_nb', portail_nb_campagnes(),
    'nc', case when to_regclass('public.portail_nc') is not null then portail_nc_etat(m.email) end);
end $function$;
revoke all on function public.portail_etat(p_code text) from public;
grant execute on function public.portail_etat(p_code text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_nb_campagnes()
 RETURNS integer
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  return (select count(*) from kv where parent = 'campaigns');
exception when undefined_table then return 0;
end $function$;
revoke all on function public.portail_nb_campagnes() from public;


-- ----------------------------------------------------------------------
-- Élus (tuile Administration › Élus)
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portail_appareil_retirer(p_code text, p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  update portail_appareils set revoque_le = now() where id = p_id and revoque_le is null;
  delete from portail_sessions where appareil = p_id;
  return 'ok';
end $function$;
revoke all on function public.portail_appareil_retirer(p_code text, p_id uuid) from public;
grant execute on function public.portail_appareil_retirer(p_code text, p_id uuid) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_code_generer(p_code text, p_email text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code); c text := portail_nouveau_code();
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  update portail_membres set code_hash = portail_hash(c), code_le = now() where email = lower(trim(p_email))::citext;
  if not found then raise exception 'Élu inconnu'; end if;
  return c;
end $function$;
revoke all on function public.portail_code_generer(p_code text, p_email text) from public;
grant execute on function public.portail_code_generer(p_code text, p_email text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_code_initial(p_email text, p_choisi text DEFAULT NULL::text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare c text := coalesce(nullif(trim(p_choisi), ''), portail_nouveau_code());
begin
  if length(portail_norm(c)) <> 8 then raise exception 'Le code doit faire 8 lettres ou chiffres'; end if;
  if exists (select 1 from portail_membres where code_hash = portail_hash(c) and email <> lower(trim(p_email))::citext) then
    raise exception 'Ce code est déjà pris'; end if;
  update portail_membres set code_hash = portail_hash(c), code_le = now() where email = lower(trim(p_email))::citext;
  if not found then raise exception 'Adresse absente de la liste des élus'; end if;
  return c;
end $function$;
revoke all on function public.portail_code_initial(p_email text, p_choisi text) from public;

CREATE OR REPLACE FUNCTION public.portail_membre_groupe(p_code text, p_email text, p_groupe text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code); n text;
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if p_groupe not in ('Majorité', 'Opposition') then raise exception 'Groupe invalide'; end if;
  update portail_membres set groupe = p_groupe where email = lower(trim(p_email))::citext and groupe is distinct from p_groupe
    returning coalesce(nullif(nom, ''), email::text) into n;
  if n is not null then perform portail_journal_ecrire('elus', 'Groupe changé', n || ' → ' || p_groupe); end if;
  return 'ok';
end $function$;
revoke all on function public.portail_membre_groupe(p_code text, p_email text, p_groupe text) from public;
grant execute on function public.portail_membre_groupe(p_code text, p_email text, p_groupe text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_membre_maj(p_code text, p_email text, p_nom text, p_fonction text, p_admin boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code); e citext := lower(trim(p_email));
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Adresse mail invalide'; end if;
  if e = me.email and not coalesce(p_admin, true) then raise exception 'Vous ne pouvez pas retirer vos propres droits d''administrateur'; end if;
  insert into portail_membres(email, nom, fonction, groupe, admin)
    values (e, left(coalesce(p_nom,''),100), left(coalesce(p_fonction,''),150), 'Majorité', coalesce(p_admin,false))
  on conflict (email) do update set
    nom = coalesce(left(p_nom,100), portail_membres.nom),
    fonction = coalesce(left(p_fonction,150), portail_membres.fonction),
    admin = coalesce(p_admin, portail_membres.admin);
  return 'ok';
end $function$;
revoke all on function public.portail_membre_maj(p_code text, p_email text, p_nom text, p_fonction text, p_admin boolean) from public;
grant execute on function public.portail_membre_maj(p_code text, p_email text, p_nom text, p_fonction text, p_admin boolean) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_membre_nc_maj(p_code text, p_email text, p_uid text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code); e citext := lower(trim(p_email)); u text := nullif(trim(coalesce(p_uid,'')), ''); ancien text;
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if u is not null and (length(u) > 100 or u ~ '[/\\\s]') then raise exception 'Identifiant Nextcloud invalide'; end if;
  select nc_uid into ancien from portail_membres where email = e;
  if not found then raise exception 'Élu inconnu'; end if;
  if u is not null and exists (select 1 from portail_membres where lower(nc_uid) = lower(u) and email <> e) then
    raise exception 'Cet identifiant Nextcloud est déjà noté pour un autre élu'; end if;
  if ancien is not null and (u is null or lower(u) <> lower(ancien)) then perform portail_nc_delier(e); end if;
  update portail_membres set nc_uid = u where email = e;
  return 'ok';
end $function$;
revoke all on function public.portail_membre_nc_maj(p_code text, p_email text, p_uid text) from public;
grant execute on function public.portail_membre_nc_maj(p_code text, p_email text, p_uid text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_membre_retirer(p_code text, p_email text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if lower(trim(p_email))::citext = me.email then raise exception 'Vous ne pouvez pas supprimer votre propre accès'; end if;
  delete from portail_membres where email = lower(trim(p_email))::citext;
  return 'ok';
end $function$;
revoke all on function public.portail_membre_retirer(p_code text, p_email text) from public;
grant execute on function public.portail_membre_retirer(p_code text, p_email text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_membre_roles(p_code text, p_email text, p_roles text[])
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if exists (select 1 from unnest(coalesce(p_roles, '{}')) r where r not in ('flyers', 'affichage', 'salle', 'permanences', 'annuaire', 'battues')) then raise exception 'Rôle inconnu'; end if;
  update portail_membres set roles = (select coalesce(array_agg(distinct r order by r), '{}') from unnest(coalesce(p_roles, '{}')) r) where email = lower(trim(p_email))::citext;
  if not found then raise exception 'Élu inconnu'; end if;
  return 'ok';
end $function$;
revoke all on function public.portail_membre_roles(p_code text, p_email text, p_roles text[]) from public;
grant execute on function public.portail_membre_roles(p_code text, p_email text, p_roles text[]) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_membres_liste(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email', email, 'nom', nom, 'fonction', fonction, 'groupe', groupe,
    'admin', admin, 'roles', to_jsonb(roles), 'a_code', code_hash is not null and code_le > now() - interval '3 days', 'code_le', code_le, 'code_expire_le', code_le + interval '3 days', 'vu_le', vu_le,
    'nc_uid', nc_uid, 'nc', exists (select 1 from portail_nc n where n.email = portail_membres.email and n.secret is not null),
    'appareils', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'nom', a.nom, 'cree_le', a.cree_le, 'vu_le', a.vu_le) order by a.cree_le)
       from portail_appareils a where a.email = portail_membres.email and a.revoque_le is null), '[]'::jsonb)) order by nom) from portail_membres), '[]'::jsonb);
end $function$;
revoke all on function public.portail_membres_liste(p_code text) from public;
grant execute on function public.portail_membres_liste(p_code text) to anon, authenticated;


-- ----------------------------------------------------------------------
-- Flyers vus depuis Élu'minati
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portail_flyers_cocher(p_code text, p_camp text, p_street text, p_done boolean, p_group text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code); c jsonb;
begin
  if m.email is null then return 'CODE_INCONNU'; end if;
  if p_street !~ '^[A-Za-z0-9_-]{1,80}$' or p_camp !~ '^[A-Za-z0-9_-]{1,80}$' then raise exception 'Rue ou campagne invalide'; end if;
  select data into c from kv where path = 'campaigns/' || p_camp;
  if c is null then raise exception 'Campagne inconnue'; end if;
  if coalesce((c->>'archived')::boolean, false) then raise exception 'Campagne terminée : consultation seulement'; end if;
  if p_done then
    insert into kv(path, parent, data) values (
      'campaigns/' || p_camp || '/done/' || p_street, 'campaigns/' || p_camp || '/done',
      jsonb_build_object('by', '', 'at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'zone', coalesce((select data->'assign'->>p_street from kv where path = 'config/zones'), ''),
        'byGroup', left(coalesce(p_group, ''), 40)))
    on conflict (path) do nothing;
  else
    delete from kv where path = 'campaigns/' || p_camp || '/done/' || p_street;
  end if;
  return 'ok';
end $function$;
revoke all on function public.portail_flyers_cocher(p_code text, p_camp text, p_street text, p_done boolean, p_group text) from public;
grant execute on function public.portail_flyers_cocher(p_code text, p_camp text, p_street text, p_done boolean, p_group text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_flyers_lire(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('path', path, 'data', case when parent = 'campaigns' then data - 'code' else data end))
    from kv where parent in ('config', 'campaigns') or parent like 'campaigns/%/done'), '[]'::jsonb);
end $function$;
revoke all on function public.portail_flyers_lire(p_code text) from public;
grant execute on function public.portail_flyers_lire(p_code text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_kv_ecrire(p_code text, p_path text, p_data jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_role(p_code, 'flyers');
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if p_path !~ '^[A-Za-z0-9_/-]{1,200}$' or p_path like '%//%' or p_path like '/%' or p_path like '%/' then raise exception 'Chemin invalide'; end if;
  insert into kv(path, parent, data) values (p_path, case when position('/' in p_path) = 0 then '' else regexp_replace(p_path, '/[^/]*$', '') end, p_data)
    on conflict (path) do update set data = excluded.data;
  return 'ok';
end $function$;
revoke all on function public.portail_kv_ecrire(p_code text, p_path text, p_data jsonb) from public;
grant execute on function public.portail_kv_ecrire(p_code text, p_path text, p_data jsonb) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_kv_lire(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_role(p_code, 'flyers');
begin
  if me.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('path', path, 'data', data)) from kv), '[]'::jsonb);
end $function$;
revoke all on function public.portail_kv_lire(p_code text) from public;
grant execute on function public.portail_kv_lire(p_code text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_kv_supprimer(p_code text, p_path text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_role(p_code, 'flyers');
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  delete from kv where path = p_path;
  return 'ok';
end $function$;
revoke all on function public.portail_kv_supprimer(p_code text, p_path text) from public;
grant execute on function public.portail_kv_supprimer(p_code text, p_path text) to anon, authenticated;


-- ----------------------------------------------------------------------
-- Affichage, annuaire, photos, listes internes
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portail_affichage_positions(p_code text, p_pos jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_role(p_code, 'affichage');
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if jsonb_typeof(p_pos) <> 'object' or length(p_pos::text) > 50000 then raise exception 'Positions invalides'; end if;
  update portail_config set data = jsonb_set(data, '{affichage}', coalesce(data->'affichage', '{}'::jsonb) || jsonb_build_object('positions', p_pos)), updated_at = now() where id = 1;
  return 'ok';
end $function$;
revoke all on function public.portail_affichage_positions(p_code text, p_pos jsonb) from public;
grant execute on function public.portail_affichage_positions(p_code text, p_pos jsonb) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_ann_liste_maj(p_code text, p_id uuid, p_titre text, p_prive boolean, p_lignes jsonb)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_role(p_code, 'annuaire'); v uuid; t text := left(trim(coalesce(p_titre, '')), 80);
begin
  if me.email is null then raise exception 'CODE_INCONNU'; end if;
  if t = '' then raise exception 'Donnez un nom à la liste'; end if;
  if jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) > 500 or length(p_lignes::text) > 200000 then raise exception 'Liste invalide'; end if;
  if p_id is null then
    insert into portail_ann_listes(titre, prive, lignes, maj_par) values (t, coalesce(p_prive, true), p_lignes, me.email) returning id into v;
    perform portail_journal_ecrire('annuaire', 'Liste créée', t || ' · ' || coalesce(p_lignes->0->>'mail', '') || case when coalesce(p_prive, true) then ' · cachée à l''opposition' else '' end);
  else
    update portail_ann_listes set titre = t, prive = coalesce(p_prive, true), lignes = p_lignes, maj_le = now(), maj_par = me.email where id = p_id returning id into v;
    if v is null then raise exception 'Liste introuvable'; end if;
    perform portail_journal_ecrire('annuaire', 'Liste modifiée', t || ' · ' || coalesce(p_lignes->0->>'mail', '') || case when coalesce(p_prive, true) then ' · cachée à l''opposition' else '' end);
  end if;
  return v;
end $function$;
revoke all on function public.portail_ann_liste_maj(p_code text, p_id uuid, p_titre text, p_prive boolean, p_lignes jsonb) from public;
grant execute on function public.portail_ann_liste_maj(p_code text, p_id uuid, p_titre text, p_prive boolean, p_lignes jsonb) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_ann_liste_retirer(p_code text, p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_role(p_code, 'annuaire'); t text;
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  delete from portail_ann_listes where id = p_id returning titre into t;
  if t is not null then perform portail_journal_ecrire('annuaire', 'Liste supprimée', t); end if;
  return 'ok';
end $function$;
revoke all on function public.portail_ann_liste_retirer(p_code text, p_id uuid) from public;
grant execute on function public.portail_ann_liste_retirer(p_code text, p_id uuid) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_ann_listes_lire(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titre', titre, 'prive', prive, 'lignes', lignes, 'maj_le', maj_le) order by titre)
    from portail_ann_listes where not prive or not portail_opposition(m)), '[]'::jsonb);
end $function$;
revoke all on function public.portail_ann_listes_lire(p_code text) from public;
grant execute on function public.portail_ann_listes_lire(p_code text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_annuaire_lire(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return (select data from portail_annuaire where id = 1);
end $function$;
revoke all on function public.portail_annuaire_lire(p_code text) from public;
grant execute on function public.portail_annuaire_lire(p_code text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_annuaire_maj(p_code text, p_data jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if jsonb_typeof(p_data) <> 'object' or jsonb_typeof(p_data->'sections') <> 'array' or length(p_data::text) > 500000 then
    raise exception 'Annuaire invalide'; end if;
  insert into portail_annuaire(id, data, updated_at, updated_by) values (1, p_data, now(), me.email)
    on conflict (id) do update set data = excluded.data, updated_at = now(), updated_by = excluded.updated_by;
  return 'ok';
end $function$;
revoke all on function public.portail_annuaire_maj(p_code text, p_data jsonb) from public;
grant execute on function public.portail_annuaire_maj(p_code text, p_data jsonb) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_photo_maj(p_code text, p_cle text, p_img text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if coalesce(trim(p_cle), '') = '' or length(p_cle) > 200 then raise exception 'Nom invalide'; end if;
  if coalesce(p_img, '') = '' then delete from portail_photos where cle = p_cle; return 'ok'; end if;
  if p_img not like 'data:image/jpeg;base64,%' or length(p_img) >= 80000 then raise exception 'Image trop grande ou invalide'; end if;
  insert into portail_photos(cle, img) values (p_cle, p_img)
    on conflict (cle) do update set img = excluded.img, updated_at = now();
  return 'ok';
end $function$;
revoke all on function public.portail_photo_maj(p_code text, p_cle text, p_img text) from public;
grant execute on function public.portail_photo_maj(p_code text, p_cle text, p_img text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_photos_lire(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_object_agg(cle, img) from portail_photos), '{}'::jsonb);
end $function$;
revoke all on function public.portail_photos_lire(p_code text) from public;
grant execute on function public.portail_photos_lire(p_code text) to anon, authenticated;


-- ----------------------------------------------------------------------
-- Liaison Nextcloud, appareils, sessions (réservé au relais « nextcloud », service_role)
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portail_appareil_creer(p_email text, p_cle jsonb, p_nom text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare i uuid;
begin
  if p_cle->>'kty' <> 'EC' or p_cle->>'crv' <> 'P-256' or p_cle ? 'd' then raise exception 'Clé d''appareil invalide'; end if;
  if (select count(*) from portail_appareils where email = p_email::citext and revoque_le is null) >= 10 then
    raise exception 'Trop d''appareils pour cet élu : demandez à un administrateur d''en retirer'; end if;
  insert into portail_appareils(email, cle_pub, nom) values (p_email::citext, p_cle - 'd', left(coalesce(p_nom,''), 80)) returning id into i;
  update portail_membres set code_hash = null where email = p_email::citext;
  return i;
end $function$;
revoke all on function public.portail_appareil_creer(p_email text, p_cle jsonb, p_nom text) from public;
grant execute on function public.portail_appareil_creer(p_email text, p_cle jsonb, p_nom text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_appareil_lire(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('id', a.id, 'email', a.email, 'cle_pub', a.cle_pub, 'nc_ok_le', a.nc_ok_le, 'login', n.login, 'secret', n.secret)
  from portail_appareils a left join portail_nc n on n.email = a.email where a.id = p_id and a.revoque_le is null $function$;
revoke all on function public.portail_appareil_lire(p_id uuid) from public;
grant execute on function public.portail_appareil_lire(p_id uuid) to service_role;

CREATE OR REPLACE FUNCTION public.portail_flux_creer(p_id text, p_token text, p_endpoint text, p_cle jsonb, p_nom text)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  delete from portail_flux where le < now() - interval '1 hour';
  insert into portail_flux(id_hash, token, endpoint, cle_pub, nom) values (portail_jeton_hash(p_id), p_token, p_endpoint, p_cle - 'd', left(coalesce(p_nom,''),80));
  select 'ok' $function$;
revoke all on function public.portail_flux_creer(p_id text, p_token text, p_endpoint text, p_cle jsonb, p_nom text) from public;
grant execute on function public.portail_flux_creer(p_id text, p_token text, p_endpoint text, p_cle jsonb, p_nom text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_flux_fin(p_id text)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ delete from portail_flux where id_hash = portail_jeton_hash(p_id); select 'ok' $function$;
revoke all on function public.portail_flux_fin(p_id text) from public;
grant execute on function public.portail_flux_fin(p_id text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_flux_lire(p_id text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select to_jsonb(f) - 'id_hash' from portail_flux f where id_hash = portail_jeton_hash(p_id) and le > now() - interval '20 minutes' $function$;
revoke all on function public.portail_flux_lire(p_id text) from public;
grant execute on function public.portail_flux_lire(p_id text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_membre_par_nc(p_uid text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select email::text from portail_membres where lower(nc_uid) = lower(p_uid) limit 1 $function$;
revoke all on function public.portail_membre_par_nc(p_uid text) from public;
grant execute on function public.portail_membre_par_nc(p_uid text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_nc_delier(p_email text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  delete from portail_nc where email = p_email::citext;
  update portail_appareils set revoque_le = now() where email = p_email::citext and revoque_le is null;
  delete from portail_sessions where email = p_email::citext;
  return 'ok';
end $function$;
revoke all on function public.portail_nc_delier(p_email text) from public;
grant execute on function public.portail_nc_delier(p_email text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_nc_etat(p_email citext)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object('lie', n.login is not null, 'login', n.login) from (select 1) x left join portail_nc n on n.email = p_email $function$;
revoke all on function public.portail_nc_etat(p_email citext) from public;

CREATE OR REPLACE FUNCTION public.portail_nc_flux(p_email text, p_token text, p_endpoint text)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into portail_nc(email, flux_token, flux_endpoint, flux_le) values (p_email::citext, p_token, p_endpoint, now())
    on conflict (email) do update set flux_token = excluded.flux_token, flux_endpoint = excluded.flux_endpoint, flux_le = now()
  returning 'ok' $function$;
revoke all on function public.portail_nc_flux(p_email text, p_token text, p_endpoint text) from public;
grant execute on function public.portail_nc_flux(p_email text, p_token text, p_endpoint text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_nc_lier(p_email text, p_login text, p_secret text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare u text;
begin
  select nc_uid into u from portail_membres where email = p_email::citext;
  if u is not null and lower(u) <> lower(p_login) then raise exception 'Ce n''est pas le compte Nextcloud relié à cet élu'; end if;
  if exists (select 1 from portail_membres where lower(nc_uid) = lower(p_login) and email <> p_email::citext) then
    raise exception 'Ce compte Nextcloud est déjà relié à un autre élu'; end if;
  update portail_membres set nc_uid = p_login where email = p_email::citext;
  insert into portail_nc(email, login, secret, lie_le) values (p_email::citext, p_login, p_secret, now())
    on conflict (email) do update set login = excluded.login, secret = excluded.secret, lie_le = now(), flux_token = null, flux_endpoint = null;
  return 'ok';
end $function$;
revoke all on function public.portail_nc_lier(p_email text, p_login text, p_secret text) from public;
grant execute on function public.portail_nc_lier(p_email text, p_login text, p_secret text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_nc_qui(p_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code, 'nc'); n public.portail_nc;
begin
  if m.email is null then return null; end if;
  select * into n from portail_nc where email = m.email;
  return jsonb_build_object('email', m.email, 'nom', m.nom, 'login', n.login, 'secret', n.secret,
    'mode', case when coalesce(p_code,'') like 'S-%' then 'appareil' else 'code' end, 'nc_uid', m.nc_uid,
    'nb_appareils', (select count(*) from portail_appareils a where a.email = m.email),
    'admin', m.admin, 'roles', to_jsonb(m.roles), 'cals', (select data->'cals' from portail_config where id = 1),
    'aides', (select data->'aides'->>'dossier' from portail_config where id = 1),
    'affichage', (select data->'affichage'->>'fichier' from portail_config where id = 1),
    'battues', (select data->'battues'->>'fichier' from portail_config where id = 1),
    'flux_token', case when n.flux_le > now() - interval '20 minutes' then n.flux_token end, 'flux_endpoint', n.flux_endpoint);
end $function$;
revoke all on function public.portail_nc_qui(p_code text) from public;
grant execute on function public.portail_nc_qui(p_code text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_nc_secret(p_email text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select jsonb_build_object('login', login, 'secret', secret) from portail_nc where email = p_email::citext and secret is not null $function$;
revoke all on function public.portail_nc_secret(p_email text) from public;
grant execute on function public.portail_nc_secret(p_email text) to service_role;

CREATE OR REPLACE FUNCTION public.portail_session_creer(p_appareil uuid, p_jeton text, p_nc_ok boolean)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare e citext;
begin
  select email into e from portail_appareils where id = p_appareil and revoque_le is null;
  if e is null then raise exception 'Appareil inconnu ou retiré'; end if;
  delete from portail_sessions where expire_le < now() - interval '1 day';
  insert into portail_sessions(jeton_hash, appareil, email, expire_le) values (portail_jeton_hash(p_jeton), p_appareil, e, now() + interval '12 hours');
  update portail_appareils set vu_le = now(), nc_ok_le = case when p_nc_ok then now() else nc_ok_le end where id = p_appareil;
  return 'ok';
end $function$;
revoke all on function public.portail_session_creer(p_appareil uuid, p_jeton text, p_nc_ok boolean) from public;
grant execute on function public.portail_session_creer(p_appareil uuid, p_jeton text, p_nc_ok boolean) to service_role;

CREATE OR REPLACE FUNCTION public.portail_session_fin(p_jeton text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare a uuid;
begin
  select appareil into a from portail_sessions where jeton_hash = portail_jeton_hash(p_jeton);
  if a is null then return 'ok'; end if;
  update portail_appareils set revoque_le = now() where id = a and revoque_le is null;
  delete from portail_sessions where appareil = a;
  return 'ok';
end $function$;
revoke all on function public.portail_session_fin(p_jeton text) from public;
grant execute on function public.portail_session_fin(p_jeton text) to service_role;


-- ----------------------------------------------------------------------
-- Permanences d'élus
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portail_perm_gere(m portail_membres)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$ select coalesce(m.admin, false) or 'permanences' = any(coalesce(m.roles, '{}')) $function$;
revoke all on function public.portail_perm_gere(m portail_membres) from public;

CREATE OR REPLACE FUNCTION public.portail_perm_hm(t timestamp with time zone)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$ select to_char(t at time zone 'Europe/Paris', 'FMHH24') || ' h' || case when extract(minute from t at time zone 'Europe/Paris') <> 0 then to_char(t at time zone 'Europe/Paris', 'MI') else '' end $function$;

CREATE OR REPLACE FUNCTION public.portail_perm_log(p_par citext, p_debut timestamp with time zone, p_action text, p_detail text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into portail_journal(par, appli, samedi, action, detail) values (p_par, 'permanences', (p_debut at time zone 'Europe/Paris')::date, p_action, coalesce(p_detail, '')) $function$;
revoke all on function public.portail_perm_log(p_par citext, p_debut timestamp with time zone, p_action text, p_detail text) from public;

CREATE OR REPLACE FUNCTION public.portail_perm_noms(p citext[])
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(nullif(string_agg(coalesce(nullif(m.nom, ''), e::text), ', ' order by n), ''), 'aucun élu')
  from unnest(coalesce(p, '{}')) with ordinality x(e, n) left join portail_membres m on m.email = x.e $function$;
revoke all on function public.portail_perm_noms(p citext[]) from public;

CREATE OR REPLACE FUNCTION public.portail_perm_purger()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  delete from portail_permanences where fin < now() - interval '1 month';
  delete from portail_journal where (appli = 'permanences' and le < now() - interval '1 month') or le < now() - interval '6 months' $function$;
revoke all on function public.portail_perm_purger() from public;

CREATE OR REPLACE FUNCTION public.portail_permanence_maj(p_code text, p_id uuid, p_debut timestamp with time zone, p_fin timestamp with time zone, p_lieu text, p_note text, p_elus text[], p_semaines integer DEFAULT 1, p_rdv_min integer DEFAULT 0)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_qui(p_code); es citext[]; k int; nid uuid; a timestamptz; b timestamptz; t timestamptz; av public.portail_permanences;
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if not portail_perm_gere(me) then raise exception 'Réservé aux administrateurs des permanences' using errcode = 'P0003'; end if;
  if p_debut is null or p_fin is null or p_fin <= p_debut or p_fin - p_debut > interval '1 day' then raise exception 'Horaires invalides'; end if;
  if extract(isodow from p_debut at time zone 'Europe/Paris') <> 6 then raise exception 'Une permanence se tient un samedi'; end if;
  select coalesce(array_agg(distinct lower(trim(x))::citext), '{}') into es from unnest(coalesce(p_elus, '{}')) x where trim(x) <> '';
  if exists (select 1 from unnest(es) e where not exists (select 1 from portail_membres where email = e)) then raise exception 'Élu inconnu'; end if;
  if p_id is not null then
    select * into av from portail_permanences where id = p_id;
    if av.id is null then raise exception 'Permanence introuvable (supprimée entre-temps ?)'; end if;
    update portail_permanences set debut = p_debut, fin = p_fin, lieu = left(coalesce(trim(p_lieu), ''), 120), note = left(coalesce(trim(p_note), ''), 300),
      elus = es, maj_le = now(), maj_par = me.email where id = p_id;
    perform portail_perm_log(me.email, p_debut, 'Permanence modifiée', concat_ws(' · ',
      case when (av.debut at time zone 'Europe/Paris')::date <> (p_debut at time zone 'Europe/Paris')::date then 'déplacée du ' || to_char(av.debut at time zone 'Europe/Paris', 'DD/MM/YYYY') end,
      case when (select array_agg(x order by x) from unnest(av.elus) x) is distinct from (select array_agg(x order by x) from unnest(es) x)
        then 'élus : ' || portail_perm_noms(av.elus) || ' → ' || portail_perm_noms(es) end,
      case when av.note is distinct from left(coalesce(trim(p_note), ''), 300) then 'note : « ' || left(coalesce(trim(p_note), ''), 300) || ' »' end));
    return 'ok';
  end if;
  if coalesce(p_semaines, 1) < 1 or p_semaines > 53 then raise exception 'Nombre de semaines invalide (1 à 53)'; end if;
  if coalesce(p_rdv_min, 0) < 0 or p_rdv_min > 480 or (p_rdv_min > 0 and p_rdv_min < 5) then raise exception 'Durée de rendez-vous invalide'; end if;
  for k in 0 .. coalesce(p_semaines, 1) - 1 loop
    a := ((p_debut at time zone 'Europe/Paris') + k * interval '7 days') at time zone 'Europe/Paris';
    b := ((p_fin at time zone 'Europe/Paris') + k * interval '7 days') at time zone 'Europe/Paris';
    insert into portail_permanences(debut, fin, lieu, note, elus, maj_par)
    values (a, b, left(coalesce(trim(p_lieu), ''), 120), left(coalesce(trim(p_note), ''), 300), es, me.email) returning id into nid;
    perform portail_perm_log(me.email, a, 'Permanence créée', 'élus : ' || portail_perm_noms(es));
    if coalesce(p_rdv_min, 0) > 0 then
      t := a;
      while t + make_interval(mins => p_rdv_min) <= b loop
        insert into portail_perm_rdv(perm, debut, fin, maj_par) values (nid, t, t + make_interval(mins => p_rdv_min), me.email);
        t := t + make_interval(mins => p_rdv_min);
      end loop;
    end if;
  end loop;
  return 'ok';
end $function$;
revoke all on function public.portail_permanence_maj(p_code text, p_id uuid, p_debut timestamp with time zone, p_fin timestamp with time zone, p_lieu text, p_note text, p_elus text[], p_semaines integer, p_rdv_min integer) from public;
grant execute on function public.portail_permanence_maj(p_code text, p_id uuid, p_debut timestamp with time zone, p_fin timestamp with time zone, p_lieu text, p_note text, p_elus text[], p_semaines integer, p_rdv_min integer) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_permanence_retirer(p_code text, p_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_qui(p_code); av public.portail_permanences; n int;
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if not portail_perm_gere(me) then raise exception 'Réservé aux administrateurs des permanences' using errcode = 'P0003'; end if;
  select * into av from portail_permanences where id = p_id;
  if av.id is null then return 'ok'; end if;
  select count(*) into n from portail_perm_rdv where perm = p_id;
  delete from portail_permanences where id = p_id;
  perform portail_perm_log(me.email, av.debut, 'Permanence supprimée', 'élus : ' || portail_perm_noms(av.elus) || case when n > 0 then ' · ' || n || ' rendez-vous supprimé' || case when n > 1 then 's' else '' end else '' end);
  return 'ok';
end $function$;
revoke all on function public.portail_permanence_retirer(p_code text, p_id uuid) from public;
grant execute on function public.portail_permanence_retirer(p_code text, p_id uuid) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_permanences_lire(p_code text, p_depuis date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code); g boolean; d date := greatest(coalesce(p_depuis, current_date), current_date - 31);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  perform portail_perm_purger();
  g := portail_perm_gere(m);
  return jsonb_build_object(
    'gerer', g,
    'creneaux', coalesce((select jsonb_agg(x order by x->>'debut') from (
      select jsonb_build_object('id', p.id, 'debut', p.debut, 'fin', p.fin, 'lieu', p.lieu, 'note', p.note,
        'moi', m.email = any(p.elus),
        'elus', coalesce((select jsonb_agg(jsonb_build_object('email', e.email, 'nom', coalesce(nullif(mb.nom, ''), e.email::text)) order by e.n)
                  from unnest(p.elus) with ordinality e(email, n) left join portail_membres mb on mb.email = e.email), '[]'::jsonb),
        'rdv', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'debut', r.debut, 'fin', r.fin, 'pris', r.qui is not null,
                  'qui', r.qui, 'objet', r.objet) order by r.debut)
                  from portail_perm_rdv r where r.perm = p.id), '[]'::jsonb)) x
      from portail_permanences p where p.fin >= d and p.debut < now() + interval '400 days') t), '[]'::jsonb),
    'elus', case when g then coalesce((select jsonb_agg(jsonb_build_object('email', email, 'nom', nom, 'fonction', fonction) order by nom) from portail_membres), '[]'::jsonb) end);
end $function$;
revoke all on function public.portail_permanences_lire(p_code text, p_depuis date) from public;
grant execute on function public.portail_permanences_lire(p_code text, p_depuis date) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_rdv_maj(p_code text, p_perm uuid, p_id uuid, p_debut timestamp with time zone, p_fin timestamp with time zone, p_qui text, p_objet text, p_suppr boolean DEFAULT false)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_qui(p_code); p public.portail_permanences; r public.portail_perm_rdv; q text := nullif(left(trim(coalesce(p_qui, '')), 120), ''); o text := left(coalesce(trim(p_objet), ''), 300);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if p_id is not null then select * into r from portail_perm_rdv where id = p_id;
    if r.id is null then raise exception 'Rendez-vous introuvable (supprimé entre-temps ?)'; end if; p_perm := r.perm; end if;
  select * into p from portail_permanences where id = p_perm;
  if p.id is null then raise exception 'Permanence introuvable'; end if;
  if not portail_perm_gere(me) then raise exception 'Réservé aux administrateurs des permanences' using errcode = 'P0003'; end if;
  if p_suppr then
    delete from portail_perm_rdv where id = p_id;
    perform portail_perm_log(me.email, p.debut, 'Rendez-vous supprimé', portail_perm_hm(r.debut) || ' · ' || coalesce(r.qui, 'libre'));
    return 'ok';
  end if;
  if p_debut is null or p_fin is null or p_fin <= p_debut or p_fin - p_debut > interval '1 day' then raise exception 'Horaires invalides'; end if;
  if p_id is null then
    insert into portail_perm_rdv(perm, debut, fin, qui, objet, maj_par) values (p.id, p_debut, p_fin, q, o, me.email);
    perform portail_perm_log(me.email, p.debut, 'Rendez-vous ajouté', portail_perm_hm(p_debut) || ' (' || extract(epoch from p_fin - p_debut)::int / 60 || ' min) · ' || coalesce(q || case when o <> '' then ' (' || o || ')' else '' end, 'libre'));
  else
    update portail_perm_rdv set debut = p_debut, fin = p_fin, qui = q, objet = o, maj_le = now(), maj_par = me.email where id = p_id;
    perform portail_perm_log(me.email, p.debut,
      case when r.qui is null and q is not null then 'Rendez-vous réservé' when r.qui is not null and q is null then 'Rendez-vous libéré' else 'Rendez-vous modifié' end,
      concat_ws(' · ', portail_perm_hm(p_debut) || case when r.debut <> p_debut or r.fin <> p_fin then ' (avant : ' || portail_perm_hm(r.debut) || ', ' || extract(epoch from r.fin - r.debut)::int / 60 || ' min)' else '' end,
        case when r.qui is distinct from q then coalesce(r.qui, 'libre') || ' → ' || coalesce(q, 'libre') else q end,
        case when r.objet is distinct from o and o <> '' then 'objet : ' || o end));
  end if;
  return 'ok';
end $function$;
revoke all on function public.portail_rdv_maj(p_code text, p_perm uuid, p_id uuid, p_debut timestamp with time zone, p_fin timestamp with time zone, p_qui text, p_objet text, p_suppr boolean) from public;
grant execute on function public.portail_rdv_maj(p_code text, p_perm uuid, p_id uuid, p_debut timestamp with time zone, p_fin timestamp with time zone, p_qui text, p_objet text, p_suppr boolean) to anon, authenticated;


-- ----------------------------------------------------------------------
-- Journal et ses déclencheurs
-- ----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.portail_j_annuaire()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform portail_journal_ecrire('annuaire', 'Annuaire importé', coalesce(jsonb_array_length(new.data -> 'sections'), 0) || ' rubriques');
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.portail_j_appareils()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare n text;
begin
  select coalesce(nullif(nom, ''), email::text) into n from portail_membres where email = new.email;
  if tg_op = 'INSERT' then
    insert into portail_journal(par, appli, action, detail) values (coalesce(nullif(current_setting('portail.qui', true), '')::citext, new.email), 'elus', 'Nouvel appareil reconnu', concat_ws(' · ', n, nullif(new.nom, '')));
  elsif new.revoque_le is not null and old.revoque_le is null then
    insert into portail_journal(par, appli, action, detail) values (coalesce(nullif(current_setting('portail.qui', true), '')::citext, new.email), 'elus', 'Appareil retiré', concat_ws(' · ', n, nullif(new.nom, '')));
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.portail_j_config()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k text;
begin
  select string_agg(key, ', ' order by key) into k from (
    select key from jsonb_each(coalesce(new.data, '{}')) n where n.value is distinct from (old.data -> n.key)
    union select key from jsonb_each(coalesce(old.data, '{}')) o where not (coalesce(new.data, '{}') ? o.key)) x;
  if k is not null then perform portail_journal_ecrire(case when k = 'affichage' then 'affichage' else 'reglages' end, 'Réglages modifiés', 'rubriques : ' || k); end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.portail_j_kv()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'DELETE' then
    if old.parent = 'campaigns' then perform portail_journal_ecrire('flyers', 'Campagne supprimée', coalesce(old.data ->> 'name', old.path)); end if;
    return old;
  end if;
  if new.parent <> 'campaigns' then return new; end if;
  if tg_op = 'INSERT' then perform portail_journal_ecrire('flyers', 'Campagne créée', coalesce(new.data ->> 'name', new.path));
  elsif coalesce((new.data ->> 'archived')::boolean, false) <> coalesce((old.data ->> 'archived')::boolean, false) then
    perform portail_journal_ecrire('flyers', case when coalesce((new.data ->> 'archived')::boolean, false) then 'Campagne archivée' else 'Campagne réactivée' end, coalesce(new.data ->> 'name', new.path));
  elsif (new.data ->> 'name') is distinct from (old.data ->> 'name') then
    perform portail_journal_ecrire('flyers', 'Campagne renommée', coalesce(old.data ->> 'name', '') || ' → ' || coalesce(new.data ->> 'name', ''));
  end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.portail_j_membres()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare d text[] := '{}'; n text;
begin
  if tg_op = 'INSERT' then perform portail_journal_ecrire('elus', 'Élu ajouté', concat_ws(' · ', nullif(new.nom, ''), new.email::text, nullif(new.fonction, ''))); return new; end if;
  if tg_op = 'DELETE' then perform portail_journal_ecrire('elus', 'Élu retiré', concat_ws(' · ', nullif(old.nom, ''), old.email::text)); return old; end if;
  n := coalesce(nullif(new.nom, ''), new.email::text);
  if new.nom is distinct from old.nom then d := d || ('nom : ' || coalesce(old.nom, '') || ' → ' || coalesce(new.nom, '')); end if;
  if new.fonction is distinct from old.fonction then d := d || ('fonction : ' || coalesce(nullif(old.fonction, ''), '—') || ' → ' || coalesce(nullif(new.fonction, ''), '—')); end if;
  if new.admin is distinct from old.admin then d := d || case when new.admin then 'devient administrateur' else 'n''est plus administrateur' end; end if;
  if new.roles is distinct from old.roles then d := d || ('rôles : ' || coalesce(nullif(array_to_string(old.roles, ', '), ''), 'aucun') || ' → ' || coalesce(nullif(array_to_string(new.roles, ', '), ''), 'aucun')); end if;
  if new.nc_uid is distinct from old.nc_uid then d := d || ('identifiant Nextcloud : ' || coalesce(old.nc_uid, '—') || ' → ' || coalesce(new.nc_uid, '—')); end if;
  if array_length(d, 1) > 0 then perform portail_journal_ecrire('elus', 'Fiche modifiée', n || ' · ' || array_to_string(d, ' · ')); end if;
  if new.code_hash is distinct from old.code_hash and new.code_hash is not null then perform portail_journal_ecrire('elus', 'Code de première connexion généré', n); end if;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.portail_j_photos()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if tg_op = 'DELETE' then perform portail_journal_ecrire('annuaire', 'Photo retirée', old.cle); return old; end if;
  perform portail_journal_ecrire('annuaire', case when tg_op = 'INSERT' then 'Photo ajoutée' else 'Photo changée' end, new.cle);
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.portail_journal_ecrire(p_appli text, p_action text, p_detail text, p_samedi date DEFAULT NULL::date)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  insert into portail_journal(par, appli, samedi, action, detail)
  values (nullif(current_setting('portail.qui', true), '')::citext, p_appli, p_samedi, p_action, coalesce(p_detail, '')) $function$;
revoke all on function public.portail_journal_ecrire(p_appli text, p_action text, p_detail text, p_samedi date) from public;

CREATE OR REPLACE FUNCTION public.portail_journal_lire(p_code text, p_appli text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_qui(p_code);
begin
  if me.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  perform portail_perm_purger();
  return coalesce((select jsonb_agg(jsonb_build_object('le', j.le, 'appli', j.appli, 'par', coalesce(nullif(m.nom, ''), j.par::text, 'système'), 'samedi', j.samedi, 'action', j.action, 'detail', j.detail) order by j.le desc, j.id desc)
    from (select * from portail_journal where p_appli is null or appli = p_appli order by le desc, id desc limit 500) j left join portail_membres m on m.email = j.par), '[]'::jsonb);
end $function$;
revoke all on function public.portail_journal_lire(p_code text, p_appli text) from public;
grant execute on function public.portail_journal_lire(p_code text, p_appli text) to anon, authenticated;

CREATE OR REPLACE FUNCTION public.portail_journal_noter(p_code text, p_appli text, p_action text, p_detail text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare me public.portail_membres := portail_qui(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if p_appli not in ('salle', 'battues') then raise exception 'Appli inconnue'; end if;
  if not (me.admin or p_appli = any(me.roles)) then raise exception 'Réservé aux administrateurs' using errcode = 'P0003'; end if;
  perform portail_journal_ecrire(p_appli, left(coalesce(p_action, ''), 80), left(coalesce(p_detail, ''), 300));
  return 'ok';
end $function$;
revoke all on function public.portail_journal_noter(p_code text, p_appli text, p_action text, p_detail text) from public;
grant execute on function public.portail_journal_noter(p_code text, p_appli text, p_action text, p_detail text) to anon, authenticated;

-- ======================================================================
-- 3. DÉCLENCHEURS ET TEMPS RÉEL
-- ======================================================================

drop trigger if exists kv_touch on public.kv;
create trigger kv_touch BEFORE INSERT OR UPDATE ON public.kv FOR EACH ROW EXECUTE FUNCTION flyers_touch();
drop trigger if exists portail_j_kv on public.kv;
create trigger portail_j_kv AFTER INSERT OR DELETE OR UPDATE ON public.kv FOR EACH ROW EXECUTE FUNCTION portail_j_kv();
drop trigger if exists portail_j_annuaire on public.portail_annuaire;
create trigger portail_j_annuaire AFTER INSERT OR UPDATE ON public.portail_annuaire FOR EACH ROW EXECUTE FUNCTION portail_j_annuaire();
drop trigger if exists portail_j_appareils on public.portail_appareils;
create trigger portail_j_appareils AFTER INSERT OR UPDATE OF revoque_le ON public.portail_appareils FOR EACH ROW EXECUTE FUNCTION portail_j_appareils();
drop trigger if exists portail_j_config on public.portail_config;
create trigger portail_j_config AFTER UPDATE ON public.portail_config FOR EACH ROW EXECUTE FUNCTION portail_j_config();
drop trigger if exists portail_j_membres on public.portail_membres;
create trigger portail_j_membres AFTER INSERT OR DELETE OR UPDATE ON public.portail_membres FOR EACH ROW EXECUTE FUNCTION portail_j_membres();
drop trigger if exists portail_j_photos on public.portail_photos;
create trigger portail_j_photos AFTER INSERT OR DELETE OR UPDATE ON public.portail_photos FOR EACH ROW EXECUTE FUNCTION portail_j_photos();

-- Appli Flyers : seul un admin Flyers connecté (Supabase Auth) lit et écrit kv directement
drop policy if exists kv_admin on public.kv;
create policy kv_admin on public.kv to authenticated using (flyers_is_admin()) with check (flyers_is_admin());

-- Flyers : les cases cochées arrivent en direct chez les autres élus
alter table public.kv replica identity full;
do $$ begin alter publication supabase_realtime add table public.kv; exception when duplicate_object or undefined_object then null; end $$;

-- ----------------------------------------------------------------------
-- Flyers : positions partagées pendant les tournées (v3.23, migration eluminati_v3230_positions_tournee)
-- ----------------------------------------------------------------------
create table if not exists public.portail_positions (
  email   citext not null primary key,
  camp    text not null,
  lat     double precision not null,
  lon     double precision not null,
  prec    real,
  groupe  text not null default '',
  maj_le  timestamptz not null default now()
);
alter table public.portail_positions enable row level security;
revoke all on public.portail_positions from anon, authenticated;

-- Liste des autres élus qui partagent leur position sur la campagne (vue depuis la page Flyers)
CREATE OR REPLACE FUNCTION public.portail__positions(p_moi citext, p_camp text)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
      'nom', split_part(trim(m.nom), ' ', 1) || case when position(' ' in trim(m.nom)) > 0 then ' ' || left(trim(substr(trim(m.nom), position(' ' in trim(m.nom)) + 1)), 1) || '.' else '' end,
      'groupe', p.groupe, 'lat', p.lat, 'lon', p.lon, 'prec', p.prec,
      'age', extract(epoch from now() - p.maj_le)::int) order by m.nom), '[]'::jsonb)
  from portail_positions p join portail_membres m on m.email = p.email
  where p.camp = p_camp and p.email <> p_moi and p.maj_le > now() - interval '3 minutes';
$function$;
revoke all on function public.portail__positions(citext, text) from public, anon, authenticated;

-- Envoie (ou retire, si p_lat est nul) ma position, et renvoie celles des autres
CREATE OR REPLACE FUNCTION public.portail_flyers_position(p_code text, p_camp text, p_lat double precision, p_lon double precision, p_prec real, p_group text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code); c jsonb;
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  if p_camp !~ '^[A-Za-z0-9_-]{1,80}$' then raise exception 'Campagne invalide'; end if;
  delete from portail_positions where maj_le < now() - interval '1 hour';  -- rien n'est gardé après la tournée
  if p_lat is null then
    delete from portail_positions where email = m.email;
  else
    select data into c from kv where path = 'campaigns/' || p_camp;
    if c is null then raise exception 'Campagne inconnue'; end if;
    if coalesce((c->>'archived')::boolean, false) then
      delete from portail_positions where email = m.email;
      raise exception 'Campagne terminée : partage arrêté';
    end if;
    -- uniquement autour de Cépet (évite de diffuser une position prise ailleurs)
    if p_lat not between 43.60 and 43.90 or p_lon not between 1.25 and 1.60 then
      delete from portail_positions where email = m.email;
      return jsonb_build_object('hors_zone', true, 'autres', portail__positions(m.email, p_camp));
    end if;
    insert into portail_positions(email, camp, lat, lon, prec, groupe, maj_le)
    values (m.email, p_camp, round(p_lat::numeric, 5), round(p_lon::numeric, 5), least(coalesce(p_prec, 0), 5000), left(coalesce(p_group, ''), 40), now())
    on conflict (email) do update set camp = excluded.camp, lat = excluded.lat, lon = excluded.lon, prec = excluded.prec, groupe = excluded.groupe, maj_le = now();
  end if;
  return jsonb_build_object('autres', portail__positions(m.email, p_camp));
end $function$;
revoke all on function public.portail_flyers_position(text, text, double precision, double precision, real, text) from public;
grant execute on function public.portail_flyers_position(text, text, double precision, double precision, real, text) to anon, authenticated;

-- Lecture seule (élu qui ne partage pas)
CREATE OR REPLACE FUNCTION public.portail_flyers_positions(p_code text, p_camp text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return jsonb_build_object('autres', portail__positions(m.email, coalesce(p_camp, '')));
end $function$;
revoke all on function public.portail_flyers_positions(text, text) from public;
grant execute on function public.portail_flyers_positions(text, text) to anon, authenticated;

-- Fin. Toute évolution : une migration nommée eluminati_vXYZ_… appliquée à la base, puis reportée ici.
