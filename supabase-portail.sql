-- Élu'minati (appli des élus de Cépet) : base Supabase, même projet que l'appli flyers
-- À coller dans Supabase > SQL Editor > New query, puis « Run ». On peut le relancer sans risque.
-- Ce fichier ne contient AUCUNE donnée personnelle : la liste des élus est dans donnees-elus-NE-PAS-PUBLIER.sql.
--
-- Principe (choix de Micha, 07/12/2026) : pas de mail, pas de mot de passe.
--   * chaque élu a un CODE PERSONNEL (ex. K7P3-M9QX), donné par l'admin (SMS, WhatsApp, en main propre) ;
--   * l'élu le tape une fois dans l'appli, qui le garde sur le téléphone ;
--   * toutes les lectures/écritures passent par les fonctions portail_* ci-dessous, qui vérifient le code ;
--   * régénérer le code ou retirer l'élu coupe son accès immédiatement ;
--   * seul un HASH du code est stocké : personne ne peut relire un code, il faut en générer un nouveau.

-- 0) Nettoyage d'une ancienne version (connexion par mail, jamais mise en service)
do $$ begin
  if to_regclass('auth.users') is not null then
    execute 'drop trigger if exists portail_filtre_inscription on auth.users';
  end if;
end $$;
drop function if exists public.portail_filtre_inscription() cascade;
drop function if exists public.portail_retrait() cascade;
drop function if exists public.portail_garde_admin() cascade;
drop function if exists public.portail_moi();
drop function if exists public.portail_is_admin();
drop function if exists public.portail_is_membre();

create extension if not exists citext;

-- 1) Tables (aucun accès direct depuis l'appli : tout passe par les fonctions)
create table if not exists public.portail_membres (
  email      citext primary key check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  nom        text not null default '',
  fonction   text not null default '',
  groupe     text not null default '',
  admin      boolean not null default false,
  code_hash  text unique,
  code_le    timestamptz,
  vu_le      timestamptz,
  created_at timestamptz not null default now()
);
alter table public.portail_membres add column if not exists code_hash text unique;
alter table public.portail_membres add column if not exists code_le timestamptz;
alter table public.portail_membres add column if not exists vu_le timestamptz;

-- v3.0 : identité = compte Nextcloud. Le code ne sert qu'à la première liaison (3 jours, une fois).
alter table public.portail_membres add column if not exists nc_uid text unique;   -- compte Nextcloud de l'élu (fixé à la 1re liaison)
-- v3.2 : administrateurs par appli (en plus de l'admin global) : 'flyers', 'affichage', 'salle' (réservations, v3.10)
alter table public.portail_membres add column if not exists roles text[] not null default '{}';

-- Appareils : chaque téléphone a sa clé (privée, non copiable, gardée par le téléphone) ; le serveur n'a que la clé publique.
create table if not exists public.portail_appareils (
  id         uuid primary key default gen_random_uuid(),
  email      citext not null references public.portail_membres(email) on delete cascade,
  nom        text not null default '',
  cle_pub    jsonb not null,
  cree_le    timestamptz not null default now(),
  vu_le      timestamptz,
  nc_ok_le   timestamptz not null default now(),  -- dernière vérification de l'accès Nextcloud
  revoque_le timestamptz
);
-- Sessions : accès de 12 h délivré après signature d'un défi par la clé de l'appareil
create table if not exists public.portail_sessions (
  jeton_hash text primary key,
  appareil   uuid not null references public.portail_appareils(id) on delete cascade,
  email      citext not null references public.portail_membres(email) on delete cascade,
  expire_le  timestamptz not null
);
create index if not exists portail_sessions_exp on public.portail_sessions(expire_le);
-- Connexion d'un nouvel appareil par Nextcloud (sans code) : flux en cours
create table if not exists public.portail_flux (
  id_hash   text primary key,
  token     text not null,
  endpoint  text not null,
  cle_pub   jsonb not null,
  nom       text not null default '',
  le        timestamptz not null default now()
);

create table if not exists public.portail_config (
  id         int primary key default 1 check (id = 1),
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.portail_config(id) values (1) on conflict do nothing;

create table if not exists public.portail_echecs (ip text not null, at timestamptz not null default now());
create index if not exists portail_echecs_ip on public.portail_echecs(ip, at);

do $$ declare t text; begin
  foreach t in array array['portail_membres','portail_config','portail_echecs','portail_appareils','portail_sessions','portail_flux'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists membres_lire on public.%I', t);
    execute format('drop policy if exists membres_admin on public.%I', t);
    execute format('drop policy if exists config_lire on public.%I', t);
    execute format('drop policy if exists config_ecrire on public.%I', t);
  end loop;
end $$;

-- 2) Outils internes
create or replace function public.portail_norm(p text) returns text
language sql immutable as $$ select upper(regexp_replace(coalesce(p,''), '[^A-Za-z0-9]', '', 'g')) $$;

create or replace function public.portail_hash(p text) returns text
language sql immutable as $$ select encode(sha256(convert_to('eluminati:' || public.portail_norm(p), 'UTF8')), 'hex') $$;

create or replace function public.portail_ip() returns text
language sql stable as $$
  select coalesce(
    nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1)), ''),
    current_setting('request.headers', true)::json->>'x-real-ip', 'inconnue') $$;

-- Nouveau code : 8 caractères sans 0/O/1/I, présenté XXXX-XXXX (environ 1 000 milliards de possibilités)
create or replace function public.portail_nouveau_code() returns text
language plpgsql volatile as $$
declare a text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; h text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''); r text := ''; i int;
begin
  for i in 0..7 loop
    r := r || substr(a, (('x' || substr(h, i*2 + 1, 2))::bit(8)::int % 32) + 1, 1);
  end loop;
  return substr(r,1,4) || '-' || substr(r,5,4);
end $$;

create or replace function public.portail_jeton_hash(p text) returns text
language sql immutable as $$ select encode(sha256(convert_to('eluminati-session:' || coalesce(p,''), 'UTF8')), 'hex') $$;

-- Qui appelle ? p_code = jeton de session « S-… » (appareil reconnu) ou code de première connexion « XXXX-XXXX ».
-- p_mode : 'normal' = session obligatoire ; 'etat' et 'nc' = le code (non expiré) est aussi accepté, pour relier Nextcloud.
-- Fiche vide si inconnu ; une adresse IP est bloquée 10 minutes après 20 essais faux en 10 minutes.
drop function if exists public.portail_qui(text);
create or replace function public.portail_qui(p_code text, p_mode text default 'normal') returns public.portail_membres
language plpgsql security definer set search_path = public as $$
declare m public.portail_membres; v_ip text := portail_ip(); s public.portail_sessions;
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
      raise exception 'SESSION_EXPIREE' using errcode = 'P0005';  -- l'appli redemande un accès en signant un défi
    end if;
  else
    select * into m from portail_membres where code_hash is not null and code_hash = portail_hash(p_code);
    if m.email is not null and m.code_le < now() - interval '3 days' then
      raise exception 'CODE_EXPIRE' using errcode = 'P0006';
    end if;
    if m.email is not null and p_mode = 'normal' then
      raise exception 'PREMIERE_CONNEXION' using errcode = 'P0004';  -- reliez d'abord Nextcloud
    end if;
  end if;
  if m.email is null then -- pas d'exception ici, sinon l'essai raté ne serait pas compté
    insert into portail_echecs(ip) values (v_ip);
    delete from portail_echecs where at < now() - interval '1 day';
    return m;
  end if;
  update portail_membres set vu_le = now() where email = m.email and (vu_le is null or vu_le < now() - interval '1 hour');
  return m;
end $$;

create or replace function public.portail_admin(p_code text) returns public.portail_membres
language plpgsql security definer set search_path = public as $$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return m; end if;
  if not m.admin then raise exception 'Réservé aux administrateurs' using errcode = 'P0003'; end if;
  return m;
end $$;

-- Admin global OU admin de cette appli (rôle)
create or replace function public.portail_role(p_code text, p_role text) returns public.portail_membres
language plpgsql security definer set search_path = public as $$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return m; end if;
  if not (m.admin or p_role = any(m.roles)) then raise exception 'Réservé aux administrateurs' using errcode = 'P0003'; end if;
  return m;
end $$;

-- Campagne flyers en cours (la plus récente non archivée), avec son numéro, pour ouvrir l'appli flyers sans lien
create or replace function public.portail_campagne_en_cours() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  select jsonb_build_object('id', split_part(path, '/', 2), 'k', data->>'code', 'name', data->>'name') into r
    from kv where parent = 'campaigns' and not coalesce((data->>'archived')::boolean, false)
    order by data->>'createdAt' desc nulls last limit 1;
  return r;
exception when undefined_table then return null; -- appli flyers pas installée
end $$;

create or replace function public.portail_nb_campagnes() returns int
language plpgsql stable security definer set search_path = public as $$
begin
  return (select count(*) from kv where parent = 'campaigns');
exception when undefined_table then return 0;
end $$;

-- 3) Fonctions appelées par l'appli
-- Connexion / ouverture : ma fiche + les réglages partagés
create or replace function public.portail_etat(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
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
end $$;

-- Admin : enregistrer les réglages partagés (liens, agendas, FAQ, tuiles)
create or replace function public.portail_config_maj(p_code text, p_data jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 200000 then raise exception 'Réglages invalides'; end if;
  update portail_config set data = p_data, updated_at = now() where id = 1;
  return 'ok';
end $$;

-- Admin : liste des élus (sans les codes)
create or replace function public.portail_membres_liste(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('email', email, 'nom', nom, 'fonction', fonction, 'groupe', groupe,
    'admin', admin, 'roles', to_jsonb(roles), 'a_code', code_hash is not null and code_le > now() - interval '3 days', 'code_le', code_le, 'code_expire_le', code_le + interval '3 days', 'vu_le', vu_le,
    'nc_uid', nc_uid, 'nc', exists (select 1 from portail_nc n where n.email = portail_membres.email and n.secret is not null),
    'appareils', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'nom', a.nom, 'cree_le', a.cree_le, 'vu_le', a.vu_le) order by a.cree_le)
       from portail_appareils a where a.email = portail_membres.email and a.revoque_le is null), '[]'::jsonb)) order by nom) from portail_membres), '[]'::jsonb);
end $$;

-- Admin : ajouter ou modifier un élu
create or replace function public.portail_membre_maj(p_code text, p_email text, p_nom text, p_fonction text, p_admin boolean) returns text
language plpgsql security definer set search_path = public as $$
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
end $$;

-- Admin : retirer un élu (accès coupé tout de suite)
create or replace function public.portail_membre_retirer(p_code text, p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if lower(trim(p_email))::citext = me.email then raise exception 'Vous ne pouvez pas supprimer votre propre accès'; end if;
  delete from portail_membres where email = lower(trim(p_email))::citext;
  return 'ok';
end $$;

-- Admin global : rôles d'un élu (admin d'une appli seulement)
create or replace function public.portail_membre_roles(p_code text, p_email text, p_roles text[]) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if exists (select 1 from unnest(coalesce(p_roles, '{}')) r where r not in ('flyers', 'affichage', 'salle', 'permanences')) then raise exception 'Rôle inconnu'; end if;
  update portail_membres set roles = (select coalesce(array_agg(distinct r order by r), '{}') from unnest(coalesce(p_roles, '{}')) r) where email = lower(trim(p_email))::citext;
  if not found then raise exception 'Élu inconnu'; end if;
  return 'ok';
end $$;

-- Admin Affichage : position et sens des panneaux sur la carte (le reste des réglages n'est pas touché)
create or replace function public.portail_affichage_positions(p_code text, p_pos jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_role(p_code, 'affichage');
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if jsonb_typeof(p_pos) <> 'object' or length(p_pos::text) > 50000 then raise exception 'Positions invalides'; end if;
  update portail_config set data = jsonb_set(data, '{affichage}', coalesce(data->'affichage', '{}'::jsonb) || jsonb_build_object('positions', p_pos)), updated_at = now() where id = 1;
  return 'ok';
end $$;

-- Admin : (re)générer le code d'un élu. L'ancien code ne marche plus. Le nouveau n'est affiché qu'une fois.
create or replace function public.portail_code_generer(p_code text, p_email text) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code); c text := portail_nouveau_code();
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  update portail_membres set code_hash = portail_hash(c), code_le = now() where email = lower(trim(p_email))::citext;
  if not found then raise exception 'Élu inconnu'; end if;
  return c;
end $$;

-- Flyers : un admin d'Élu'minati gère les flyers avec son code (sans mot de passe)
create or replace function public.portail_kv_lire(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_role(p_code, 'flyers');
begin
  if me.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('path', path, 'data', data)) from kv), '[]'::jsonb);
end $$;

create or replace function public.portail_kv_ecrire(p_code text, p_path text, p_data jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_role(p_code, 'flyers');
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if p_path !~ '^[A-Za-z0-9_/-]{1,200}$' or p_path like '%//%' or p_path like '/%' or p_path like '%/' then raise exception 'Chemin invalide'; end if;
  insert into kv(path, parent, data) values (p_path, case when position('/' in p_path) = 0 then '' else regexp_replace(p_path, '/[^/]*$', '') end, p_data)
    on conflict (path) do update set data = excluded.data;
  return 'ok';
end $$;

create or replace function public.portail_kv_supprimer(p_code text, p_path text) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_role(p_code, 'flyers');
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  delete from kv where path = p_path;
  return 'ok';
end $$;

-- Flyers pour tous les élus (code personnel) : lire rues, groupes, campagnes (sans numéro) et rues faites
create or replace function public.portail_flyers_lire(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('path', path, 'data', case when parent = 'campaigns' then data - 'code' else data end))
    from kv where parent in ('config', 'campaigns') or parent like 'campaigns/%/done'), '[]'::jsonb);
end $$;

-- Cocher / décocher une rue : seulement sur une campagne en cours (pas archivée)
create or replace function public.portail_flyers_cocher(p_code text, p_camp text, p_street text, p_done boolean, p_group text) returns text
language plpgsql security definer set search_path = public as $$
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
end $$;

-- 3 bis) Annuaire (v1.4.0) : contenu du fichier Word importé par un admin, lisible seulement avec un code d'élu
create table if not exists public.portail_annuaire (
  id         int primary key default 1 check (id = 1),
  data       jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);
alter table public.portail_annuaire enable row level security;
revoke all on public.portail_annuaire from anon, authenticated;

create or replace function public.portail_annuaire_lire(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return (select data from portail_annuaire where id = 1);
end $$;

create or replace function public.portail_annuaire_maj(p_code text, p_data jsonb) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if jsonb_typeof(p_data) <> 'object' or jsonb_typeof(p_data->'sections') <> 'array' or length(p_data::text) > 500000 then
    raise exception 'Annuaire invalide'; end if;
  insert into portail_annuaire(id, data, updated_at, updated_by) values (1, p_data, now(), me.email)
    on conflict (id) do update set data = excluded.data, updated_at = now(), updated_by = excluded.updated_by;
  return 'ok';
end $$;
-- Photos de l'annuaire (v1.5.0) : petites images JPEG (192 px) ajoutées par un admin, clé = nom simplifié
create table if not exists public.portail_photos (
  cle        text primary key,
  img        text not null check (img like 'data:image/jpeg;base64,%' and length(img) < 80000),
  updated_at timestamptz not null default now()
);
alter table public.portail_photos enable row level security;
revoke all on public.portail_photos from anon, authenticated;

create or replace function public.portail_photos_lire(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_object_agg(cle, img) from portail_photos), '{}'::jsonb);
end $$;

create or replace function public.portail_photo_maj(p_code text, p_cle text, p_img text) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if coalesce(trim(p_cle), '') = '' or length(p_cle) > 200 then raise exception 'Nom invalide'; end if;
  if coalesce(p_img, '') = '' then delete from portail_photos where cle = p_cle; return 'ok'; end if;
  if p_img not like 'data:image/jpeg;base64,%' or length(p_img) >= 80000 then raise exception 'Image trop grande ou invalide'; end if;
  insert into portail_photos(cle, img) values (p_cle, p_img)
    on conflict (cle) do update set img = excluded.img, updated_at = now();
  return 'ok';
end $$;
revoke all on function public.portail_photos_lire(text), public.portail_photo_maj(text, text, text) from public;
grant execute on function public.portail_photos_lire(text), public.portail_photo_maj(text, text, text) to anon, authenticated;
revoke all on function public.portail_annuaire_lire(text), public.portail_annuaire_maj(text, jsonb) from public;
grant execute on function public.portail_annuaire_lire(text), public.portail_annuaire_maj(text, jsonb) to anon, authenticated;

-- 3 ter) Liaison Nextcloud (v1.6.0) : utilisée UNIQUEMENT par le relais « nextcloud » (Edge Function, clé service_role)
create table if not exists public.portail_nc (
  email         citext primary key references public.portail_membres(email) on delete cascade,
  login         text,
  secret        text,            -- mot de passe d'application Nextcloud, chiffré par le relais (secret NC_CLE)
  lie_le        timestamptz,
  flux_token    text,            -- connexion en cours (Login Flow v2), effacée une fois reliée
  flux_endpoint text,
  flux_le       timestamptz
);
alter table public.portail_nc enable row level security;
revoke all on public.portail_nc from anon, authenticated;

create or replace function public.portail_nc_qui(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.portail_membres := portail_qui(p_code, 'nc'); n public.portail_nc;
begin
  if m.email is null then return null; end if;
  select * into n from portail_nc where email = m.email;
  return jsonb_build_object('email', m.email, 'nom', m.nom, 'login', n.login, 'secret', n.secret,
    'mode', case when coalesce(p_code,'') like 'S-%' then 'appareil' else 'code' end, 'nc_uid', m.nc_uid,
    'nb_appareils', (select count(*) from portail_appareils a where a.email = m.email),  -- y compris retirés : la reprise discrète ne sert qu'une fois
    'admin', m.admin, 'roles', to_jsonb(m.roles), 'cals', (select data->'cals' from portail_config where id = 1),
    'aides', (select data->'aides'->>'dossier' from portail_config where id = 1),
    'affichage', (select data->'affichage'->>'fichier' from portail_config where id = 1),
    'flux_token', case when n.flux_le > now() - interval '20 minutes' then n.flux_token end, 'flux_endpoint', n.flux_endpoint);
end $$;
create or replace function public.portail_nc_flux(p_email text, p_token text, p_endpoint text) returns text
language sql security definer set search_path = public as $$
  insert into portail_nc(email, flux_token, flux_endpoint, flux_le) values (p_email::citext, p_token, p_endpoint, now())
    on conflict (email) do update set flux_token = excluded.flux_token, flux_endpoint = excluded.flux_endpoint, flux_le = now()
  returning 'ok' $$;
-- Lier : le compte Nextcloud devient l'identité de l'élu (un compte = un élu ; on ne peut pas en changer ensuite)
create or replace function public.portail_nc_lier(p_email text, p_login text, p_secret text) returns text
language plpgsql security definer set search_path = public as $$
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
end $$;
-- Délier (ou accès retiré dans Nextcloud) : tous les appareils de l'élu sont coupés
create or replace function public.portail_nc_delier(p_email text) returns text
language plpgsql security definer set search_path = public as $$
begin
  delete from portail_nc where email = p_email::citext;
  update portail_appareils set revoque_le = now() where email = p_email::citext and revoque_le is null;
  delete from portail_sessions where email = p_email::citext;
  return 'ok';
end $$;
revoke all on function public.portail_nc_qui(text), public.portail_nc_flux(text, text, text), public.portail_nc_lier(text, text, text),
  public.portail_nc_delier(text) from public, anon, authenticated;
grant execute on function public.portail_nc_qui(text), public.portail_nc_flux(text, text, text), public.portail_nc_lier(text, text, text),
  public.portail_nc_delier(text) to service_role;

-- 3 quater) Appareils (v3.0) : utilisés UNIQUEMENT par le relais « nextcloud » (clé service_role)
-- Nouvel appareil : après une liaison Nextcloud réussie. Le code de première connexion est alors consommé.
create or replace function public.portail_appareil_creer(p_email text, p_cle jsonb, p_nom text) returns uuid
language plpgsql security definer set search_path = public as $$
declare i uuid;
begin
  if p_cle->>'kty' <> 'EC' or p_cle->>'crv' <> 'P-256' or p_cle ? 'd' then raise exception 'Clé d''appareil invalide'; end if;
  if (select count(*) from portail_appareils where email = p_email::citext and revoque_le is null) >= 10 then
    raise exception 'Trop d''appareils pour cet élu : demandez à un administrateur d''en retirer'; end if;
  insert into portail_appareils(email, cle_pub, nom) values (p_email::citext, p_cle - 'd', left(coalesce(p_nom,''), 80)) returning id into i;
  update portail_membres set code_hash = null where email = p_email::citext;
  return i;
end $$;
-- Ce que le relais doit savoir d'un appareil pour vérifier sa signature
create or replace function public.portail_appareil_lire(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', a.id, 'email', a.email, 'cle_pub', a.cle_pub, 'nc_ok_le', a.nc_ok_le, 'login', n.login, 'secret', n.secret)
  from portail_appareils a left join portail_nc n on n.email = a.email where a.id = p_id and a.revoque_le is null $$;
-- Accès de 12 h pour un appareil (après signature vérifiée par le relais)
create or replace function public.portail_session_creer(p_appareil uuid, p_jeton text, p_nc_ok boolean) returns text
language plpgsql security definer set search_path = public as $$
declare e citext;
begin
  select email into e from portail_appareils where id = p_appareil and revoque_le is null;
  if e is null then raise exception 'Appareil inconnu ou retiré'; end if;
  delete from portail_sessions where expire_le < now() - interval '1 day';
  insert into portail_sessions(jeton_hash, appareil, email, expire_le) values (portail_jeton_hash(p_jeton), p_appareil, e, now() + interval '12 hours');
  update portail_appareils set vu_le = now(), nc_ok_le = case when p_nc_ok then now() else nc_ok_le end where id = p_appareil;
  return 'ok';
end $$;
-- Connexion d'un nouvel appareil par Nextcloud (sans code)
create or replace function public.portail_flux_creer(p_id text, p_token text, p_endpoint text, p_cle jsonb, p_nom text) returns text
language sql security definer set search_path = public as $$
  delete from portail_flux where le < now() - interval '1 hour';
  insert into portail_flux(id_hash, token, endpoint, cle_pub, nom) values (portail_jeton_hash(p_id), p_token, p_endpoint, p_cle - 'd', left(coalesce(p_nom,''),80));
  select 'ok' $$;
create or replace function public.portail_flux_lire(p_id text) returns jsonb
language sql stable security definer set search_path = public as $$
  select to_jsonb(f) - 'id_hash' from portail_flux f where id_hash = portail_jeton_hash(p_id) and le > now() - interval '20 minutes' $$;
create or replace function public.portail_flux_fin(p_id text) returns text
language sql security definer set search_path = public as $$ delete from portail_flux where id_hash = portail_jeton_hash(p_id); select 'ok' $$;
create or replace function public.portail_membre_par_nc(p_uid text) returns text
language sql stable security definer set search_path = public as $$ select email::text from portail_membres where lower(nc_uid) = lower(p_uid) limit 1 $$;
-- Déconnexion volontaire d'un appareil (« Se déconnecter ») : il est retiré
create or replace function public.portail_session_fin(p_jeton text) returns text
language plpgsql security definer set search_path = public as $$
declare a uuid;
begin
  select appareil into a from portail_sessions where jeton_hash = portail_jeton_hash(p_jeton);
  if a is null then return 'ok'; end if;
  update portail_appareils set revoque_le = now() where id = a and revoque_le is null;
  delete from portail_sessions where appareil = a;
  return 'ok';
end $$;
-- Le secret Nextcloud déjà enregistré pour un élu (pour ne pas multiplier les mots de passe d'application)
create or replace function public.portail_nc_secret(p_email text) returns jsonb
language sql stable security definer set search_path = public as $$ select jsonb_build_object('login', login, 'secret', secret) from portail_nc where email = p_email::citext and secret is not null $$;
revoke all on function public.portail_appareil_creer(text, jsonb, text), public.portail_appareil_lire(uuid), public.portail_session_creer(uuid, text, boolean),
  public.portail_flux_creer(text, text, text, jsonb, text), public.portail_flux_lire(text), public.portail_flux_fin(text), public.portail_membre_par_nc(text), public.portail_nc_secret(text), public.portail_session_fin(text) from public, anon, authenticated;
grant execute on function public.portail_appareil_creer(text, jsonb, text), public.portail_appareil_lire(uuid), public.portail_session_creer(uuid, text, boolean),
  public.portail_flux_creer(text, text, text, jsonb, text), public.portail_flux_lire(text), public.portail_flux_fin(text), public.portail_membre_par_nc(text), public.portail_nc_secret(text), public.portail_session_fin(text) to service_role;

-- Admin : retirer un appareil (téléphone perdu, changé…) : il est coupé tout de suite
create or replace function public.portail_appareil_retirer(p_code text, p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  update portail_appareils set revoque_le = now() where id = p_id and revoque_le is null;
  delete from portail_sessions where appareil = p_id;
  return 'ok';
end $$;
revoke all on function public.portail_appareil_retirer(text, uuid) from public;
grant execute on function public.portail_appareil_retirer(text, uuid) to anon, authenticated;

-- Admin : identifiant Nextcloud d'un élu (ex. DUPONT.J). Seuls les comptes notés ici entrent sans code.
-- Changer l'identifiant d'un élu déjà relié coupe sa liaison et ses appareils.
create or replace function public.portail_membre_nc_maj(p_code text, p_email text, p_uid text) returns text
language plpgsql security definer set search_path = public as $$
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
end $$;
revoke all on function public.portail_membre_nc_maj(text, text, text) from public;
grant execute on function public.portail_membre_nc_maj(text, text, text) to anon, authenticated;

-- Reprise (v3.0) : les élus déjà reliés gardent leur compte Nextcloud comme identité
update public.portail_membres m set nc_uid = n.login from public.portail_nc n
  where n.email = m.email and m.nc_uid is null and n.login is not null
    and not exists (select 1 from public.portail_membres x where lower(x.nc_uid) = lower(n.login));

-- État de la liaison, renvoyé à l'appli (sans le secret)
create or replace function public.portail_nc_etat(p_email citext) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('lie', n.login is not null, 'login', n.login) from (select 1) x left join portail_nc n on n.email = p_email $$;
revoke all on function public.portail_nc_etat(citext) from public, anon, authenticated;

-- 4) Droits : l'appli (clé publique) n'a accès qu'à ces fonctions-là
revoke all on function public.portail_norm(text), public.portail_hash(text), public.portail_ip(), public.portail_nouveau_code(),
  public.portail_jeton_hash(text), public.portail_qui(text, text), public.portail_admin(text), public.portail_role(text, text), public.portail_campagne_en_cours(), public.portail_nb_campagnes() from public, anon, authenticated;
revoke all on function public.portail_flyers_lire(text), public.portail_flyers_cocher(text, text, text, boolean, text) from public;
grant execute on function public.portail_flyers_lire(text), public.portail_flyers_cocher(text, text, text, boolean, text) to anon, authenticated;
revoke all on function public.portail_kv_lire(text), public.portail_kv_ecrire(text, text, jsonb), public.portail_kv_supprimer(text, text) from public;
grant execute on function public.portail_kv_lire(text), public.portail_kv_ecrire(text, text, jsonb), public.portail_kv_supprimer(text, text) to anon, authenticated;
revoke all on function public.portail_membre_roles(text, text, text[]), public.portail_affichage_positions(text, jsonb) from public;
grant execute on function public.portail_membre_roles(text, text, text[]), public.portail_affichage_positions(text, jsonb) to anon, authenticated;
revoke all on function public.portail_etat(text), public.portail_config_maj(text, jsonb), public.portail_membres_liste(text),
  public.portail_membre_maj(text, text, text, text, boolean), public.portail_membre_retirer(text, text), public.portail_code_generer(text, text) from public;
grant execute on function public.portail_etat(text), public.portail_config_maj(text, jsonb), public.portail_membres_liste(text),
  public.portail_membre_maj(text, text, text, text, boolean), public.portail_membre_retirer(text, text), public.portail_code_generer(text, text) to anon, authenticated;

-- 5) Code du PREMIER administrateur, à générer une seule fois depuis le SQL Editor (voir donnees-elus-NE-PAS-PUBLIER.sql) :
-- Variante : portail_code_initial('adresse', 'ABCD-1234') impose un code choisi (8 lettres ou chiffres).
drop function if exists public.portail_code_initial(text);
create or replace function public.portail_code_initial(p_email text, p_choisi text default null) returns text
language plpgsql security definer set search_path = public as $$
declare c text := coalesce(nullif(trim(p_choisi), ''), portail_nouveau_code());
begin
  if length(portail_norm(c)) <> 8 then raise exception 'Le code doit faire 8 lettres ou chiffres'; end if;
  if exists (select 1 from portail_membres where code_hash = portail_hash(c) and email <> lower(trim(p_email))::citext) then
    raise exception 'Ce code est déjà pris'; end if;
  update portail_membres set code_hash = portail_hash(c), code_le = now() where email = lower(trim(p_email))::citext;
  if not found then raise exception 'Adresse absente de la liste des élus'; end if;
  return c;
end $$;
revoke all on function public.portail_code_initial(text, text) from public, anon, authenticated;

-- v3.11 : PERMANENCES D'ÉLUS (demande de Bruno, précisée par Micha, 11/12/2026)
-- Une permanence = un jour, des horaires, un lieu, un ou plusieurs élus de permanence.
-- Dedans, des rendez-vous (ex. 3 dans la matinée) : libres ou réservés (nom de la personne reçue, objet).
-- Droits (DÉCISION Micha 11/12) : tout élu voit tout, en lecture seule ;
--   seuls l'admin global et les « Admin Permanences » (rôle 'permanences', choisis dans la tuile Élus)
--   créent, modifient, suppriment, affectent les élus et gèrent les rendez-vous.
create table if not exists public.portail_permanences (
  id         uuid primary key default gen_random_uuid(),
  debut      timestamptz not null,
  fin        timestamptz not null check (fin > debut),
  lieu       text not null default '' check (length(lieu) <= 120),
  note       text not null default '' check (length(note) <= 300),
  elus       citext[] not null default '{}',
  maj_le     timestamptz not null default now(),
  maj_par    citext
);
create index if not exists portail_permanences_debut on public.portail_permanences(debut);
alter table public.portail_permanences enable row level security;
revoke all on public.portail_permanences from anon, authenticated;

create table if not exists public.portail_perm_rdv (
  id         uuid primary key default gen_random_uuid(),
  perm       uuid not null references public.portail_permanences(id) on delete cascade,
  debut      timestamptz not null,
  fin        timestamptz not null check (fin > debut),
  qui        text check (length(qui) <= 120),          -- null = libre
  objet      text not null default '' check (length(objet) <= 300),
  maj_le     timestamptz not null default now(),
  maj_par    citext
);
create index if not exists portail_perm_rdv_perm on public.portail_perm_rdv(perm);
alter table public.portail_perm_rdv enable row level security;
revoke all on public.portail_perm_rdv from anon, authenticated;

create or replace function public.portail_perm_gere(m public.portail_membres) returns boolean
language sql immutable as $$ select coalesce(m.admin, false) or 'permanences' = any(coalesce(m.roles, '{}')) $$;
revoke all on function public.portail_perm_gere(public.portail_membres) from public, anon, authenticated;

-- Lecture : permanences depuis p_depuis (90 jours en arrière au plus), élus, rendez-vous ; liste des élus pour les gestionnaires
create or replace function public.portail_permanences_lire(p_code text, p_depuis date default null) returns jsonb
language plpgsql security definer set search_path = public as $$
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
end $$;

-- Créer (p_id null) ou modifier une permanence. Création : p_semaines = nombre de semaines (1 = une fois),
-- p_rdv_min = durée d'un rendez-vous en minutes pour découper la permanence en rendez-vous libres (0 = aucun).
drop function if exists public.portail_permanence_maj(text, uuid, timestamptz, timestamptz, text, text, text, int);
create or replace function public.portail_permanence_maj(p_code text, p_id uuid, p_debut timestamptz, p_fin timestamptz,
  p_lieu text, p_note text, p_elus text[], p_semaines int default 1, p_rdv_min int default 0) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_qui(p_code); es citext[]; k int; nid uuid; a timestamptz; b timestamptz; t timestamptz;
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if not portail_perm_gere(me) then raise exception 'Réservé aux administrateurs des permanences' using errcode = 'P0003'; end if;
  if p_debut is null or p_fin is null or p_fin <= p_debut or p_fin - p_debut > interval '1 day' then raise exception 'Horaires invalides'; end if;
  if extract(isodow from p_debut at time zone 'Europe/Paris') <> 6 then raise exception 'Une permanence se tient un samedi'; end if;  -- 3.12.5
  select coalesce(array_agg(distinct lower(trim(x))::citext), '{}') into es from unnest(coalesce(p_elus, '{}')) x where trim(x) <> '';
  if exists (select 1 from unnest(es) e where not exists (select 1 from portail_membres where email = e)) then raise exception 'Élu inconnu'; end if;
  if p_id is not null then
    update portail_permanences set debut = p_debut, fin = p_fin, lieu = left(coalesce(trim(p_lieu), ''), 120), note = left(coalesce(trim(p_note), ''), 300),
      elus = es, maj_le = now(), maj_par = me.email where id = p_id;
    if not found then raise exception 'Permanence introuvable (supprimée entre-temps ?)'; end if;
    return 'ok';
  end if;
  if coalesce(p_semaines, 1) < 1 or p_semaines > 53 then raise exception 'Nombre de semaines invalide (1 à 53)'; end if;
  if coalesce(p_rdv_min, 0) < 0 or p_rdv_min > 480 or (p_rdv_min > 0 and p_rdv_min < 5) then raise exception 'Durée de rendez-vous invalide'; end if;
  for k in 0 .. coalesce(p_semaines, 1) - 1 loop
    -- en heure de Paris : 10 h reste 10 h après le changement d'heure
    a := ((p_debut at time zone 'Europe/Paris') + k * interval '7 days') at time zone 'Europe/Paris';
    b := ((p_fin at time zone 'Europe/Paris') + k * interval '7 days') at time zone 'Europe/Paris';
    insert into portail_permanences(debut, fin, lieu, note, elus, maj_par)
    values (a, b, left(coalesce(trim(p_lieu), ''), 120), left(coalesce(trim(p_note), ''), 300), es, me.email) returning id into nid;
    if coalesce(p_rdv_min, 0) > 0 then
      t := a;
      while t + make_interval(mins => p_rdv_min) <= b loop
        insert into portail_perm_rdv(perm, debut, fin, maj_par) values (nid, t, t + make_interval(mins => p_rdv_min), me.email);
        t := t + make_interval(mins => p_rdv_min);
      end loop;
    end if;
  end loop;
  return 'ok';
end $$;

create or replace function public.portail_permanence_retirer(p_code text, p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_qui(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if not portail_perm_gere(me) then raise exception 'Réservé aux administrateurs des permanences' using errcode = 'P0003'; end if;
  delete from portail_permanences where id = p_id;
  return 'ok';
end $$;

-- Rendez-vous : créer (p_id null), modifier (réserver = p_qui renseigné, libérer = p_qui vide) ou supprimer (p_suppr).
-- Réservé aux gestionnaires.
create or replace function public.portail_rdv_maj(p_code text, p_perm uuid, p_id uuid, p_debut timestamptz, p_fin timestamptz,
  p_qui text, p_objet text, p_suppr boolean default false) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_qui(p_code); p public.portail_permanences;
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if p_id is not null then select perm into p_perm from portail_perm_rdv where id = p_id;
    if not found then raise exception 'Rendez-vous introuvable (supprimé entre-temps ?)'; end if; end if;
  select * into p from portail_permanences where id = p_perm;
  if p.id is null then raise exception 'Permanence introuvable'; end if;
  if not portail_perm_gere(me) then raise exception 'Réservé aux administrateurs des permanences' using errcode = 'P0003'; end if;
  if p_suppr then delete from portail_perm_rdv where id = p_id; return 'ok'; end if;
  if p_debut is null or p_fin is null or p_fin <= p_debut or p_fin - p_debut > interval '1 day' then raise exception 'Horaires invalides'; end if;
  if p_id is null then
    insert into portail_perm_rdv(perm, debut, fin, qui, objet, maj_par)
    values (p.id, p_debut, p_fin, nullif(left(trim(coalesce(p_qui, '')), 120), ''), left(coalesce(trim(p_objet), ''), 300), me.email);
  else
    update portail_perm_rdv set debut = p_debut, fin = p_fin, qui = nullif(left(trim(coalesce(p_qui, '')), 120), ''),
      objet = left(coalesce(trim(p_objet), ''), 300), maj_le = now(), maj_par = me.email where id = p_id;
  end if;
  return 'ok';
end $$;

revoke all on function public.portail_permanences_lire(text, date),
  public.portail_permanence_maj(text, uuid, timestamptz, timestamptz, text, text, text[], int, int),
  public.portail_permanence_retirer(text, uuid),
  public.portail_rdv_maj(text, uuid, uuid, timestamptz, timestamptz, text, text, boolean) from public;
grant execute on function public.portail_permanences_lire(text, date),
  public.portail_permanence_maj(text, uuid, timestamptz, timestamptz, text, text, text[], int, int),
  public.portail_permanence_retirer(text, uuid),
  public.portail_rdv_maj(text, uuid, uuid, timestamptz, timestamptz, text, text, boolean) to anon, authenticated;
-- 3.13 : JOURNAL des permanences (demande Micha 11/12) : qui a fait quoi, lisible par les admins globaux seulement
create table if not exists public.portail_perm_journal (
  id      bigserial primary key,
  le      timestamptz not null default now(),
  par     citext,
  samedi  date,
  action  text not null,
  detail  text not null default ''
);
create index if not exists portail_perm_journal_le on public.portail_perm_journal(le desc);
alter table public.portail_perm_journal enable row level security;
revoke all on public.portail_perm_journal from anon, authenticated;

create or replace function public.portail_perm_noms(p citext[]) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(string_agg(coalesce(nullif(m.nom, ''), e::text), ', ' order by n), ''), 'aucun élu')
  from unnest(coalesce(p, '{}')) with ordinality x(e, n) left join portail_membres m on m.email = x.e $$;
revoke all on function public.portail_perm_noms(citext[]) from public, anon, authenticated;

create or replace function public.portail_perm_log(p_par citext, p_debut timestamptz, p_action text, p_detail text) returns void
language sql security definer set search_path = public as $$
  insert into portail_perm_journal(par, samedi, action, detail) values (p_par, (p_debut at time zone 'Europe/Paris')::date, p_action, coalesce(p_detail, '')) $$;
revoke all on function public.portail_perm_log(citext, timestamptz, text, text) from public, anon, authenticated;

create or replace function public.portail_perm_hm(t timestamptz) returns text
language sql stable as $$ select to_char(t at time zone 'Europe/Paris', 'FMHH24') || ' h' || case when extract(minute from t at time zone 'Europe/Paris') <> 0 then to_char(t at time zone 'Europe/Paris', 'MI') else '' end $$;

create or replace function public.portail_permanence_maj(p_code text, p_id uuid, p_debut timestamptz, p_fin timestamptz,
  p_lieu text, p_note text, p_elus text[], p_semaines int default 1, p_rdv_min int default 0) returns text
language plpgsql security definer set search_path = public as $$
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
end $$;

create or replace function public.portail_permanence_retirer(p_code text, p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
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
end $$;

create or replace function public.portail_rdv_maj(p_code text, p_perm uuid, p_id uuid, p_debut timestamptz, p_fin timestamptz,
  p_qui text, p_objet text, p_suppr boolean default false) returns text
language plpgsql security definer set search_path = public as $$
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
end $$;

create or replace function public.portail_perm_journal_lire(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  perform portail_perm_purger();
  return coalesce((select jsonb_agg(jsonb_build_object('le', j.le, 'par', coalesce(nullif(m.nom, ''), j.par::text), 'samedi', j.samedi, 'action', j.action, 'detail', j.detail) order by j.le desc)
    from (select * from portail_perm_journal order by le desc limit 300) j left join portail_membres m on m.email = j.par), '[]'::jsonb);
end $$;
revoke all on function public.portail_perm_journal_lire(text) from public;
grant execute on function public.portail_perm_journal_lire(text) to anon, authenticated;

-- 3.13 : DÉCISION Micha 11/12 : permanences (et leurs rendez-vous) et journal effacés un mois après.
-- Purge lancée à chaque lecture (portail_permanences_lire, portail_perm_journal_lire). Passées visibles : 31 jours au plus.
create or replace function public.portail_perm_purger() returns void
language sql security definer set search_path = public as $$
  delete from portail_permanences where fin < now() - interval '1 month';
  delete from portail_perm_journal where le < now() - interval '1 month' $$;
revoke all on function public.portail_perm_purger() from public, anon, authenticated;
-- (portail_permanences_lire et portail_perm_journal_lire appellent « perform portail_perm_purger(); » : voir migration eluminati_v313_effacement_1_mois)
-- 3.15 : JOURNAL GLOBAL (demande Micha 11/12) : une tuile « Journal » pour les admins globaux, filtrable par appli.
-- Qui ? portail_qui note l'élu appelant dans la transaction (set_config 'portail.qui'), les déclencheurs le relisent.
-- Conservation : 1 mois pour les permanences (décision Micha), 6 mois pour le reste.
alter table if exists public.portail_perm_journal rename to portail_journal;
alter table public.portail_journal add column if not exists appli text not null default 'permanences';
alter index if exists portail_perm_journal_le rename to portail_journal_le;
drop function if exists public.portail_perm_journal_lire(text);

create or replace function public.portail_qui(p_code text, p_mode text default 'normal') returns public.portail_membres
language plpgsql security definer set search_path = public as $$
declare m public.portail_membres; v_ip text := portail_ip(); s public.portail_sessions;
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
    if m.email is not null and p_mode = 'normal' then
      raise exception 'PREMIERE_CONNEXION' using errcode = 'P0004';
    end if;
  end if;
  if m.email is null then
    insert into portail_echecs(ip) values (v_ip);
    delete from portail_echecs where at < now() - interval '1 day';
    return m;
  end if;
  perform set_config('portail.qui', m.email::text, true);  -- pour le journal (3.15)
  update portail_membres set vu_le = now() where email = m.email and (vu_le is null or vu_le < now() - interval '1 hour');
  return m;
end $$;

create or replace function public.portail_journal_ecrire(p_appli text, p_action text, p_detail text, p_samedi date default null) returns void
language sql security definer set search_path = public as $$
  insert into portail_journal(par, appli, samedi, action, detail)
  values (nullif(current_setting('portail.qui', true), '')::citext, p_appli, p_samedi, p_action, coalesce(p_detail, '')) $$;
revoke all on function public.portail_journal_ecrire(text, text, text, date) from public, anon, authenticated;

create or replace function public.portail_perm_log(p_par citext, p_debut timestamptz, p_action text, p_detail text) returns void
language sql security definer set search_path = public as $$
  insert into portail_journal(par, appli, samedi, action, detail) values (p_par, 'permanences', (p_debut at time zone 'Europe/Paris')::date, p_action, coalesce(p_detail, '')) $$;

create or replace function public.portail_perm_purger() returns void
language sql security definer set search_path = public as $$
  delete from portail_permanences where fin < now() - interval '1 month';
  delete from portail_journal where (appli = 'permanences' and le < now() - interval '1 month') or le < now() - interval '6 months' $$;

-- Élus : fiche, rôles, admin, code, identifiant Nextcloud
create or replace function public.portail_j_membres() returns trigger
language plpgsql security definer set search_path = public as $$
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
end $$;
drop trigger if exists portail_j_membres on public.portail_membres;
create trigger portail_j_membres after insert or update or delete on public.portail_membres for each row execute function public.portail_j_membres();

-- Appareils : nouveau téléphone relié, appareil retiré
create or replace function public.portail_j_appareils() returns trigger
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  select coalesce(nullif(nom, ''), email::text) into n from portail_membres where email = new.email;
  if tg_op = 'INSERT' then
    insert into portail_journal(par, appli, action, detail) values (coalesce(nullif(current_setting('portail.qui', true), '')::citext, new.email), 'elus', 'Nouvel appareil reconnu', concat_ws(' · ', n, nullif(new.nom, '')));
  elsif new.revoque_le is not null and old.revoque_le is null then
    insert into portail_journal(par, appli, action, detail) values (coalesce(nullif(current_setting('portail.qui', true), '')::citext, new.email), 'elus', 'Appareil retiré', concat_ws(' · ', n, nullif(new.nom, '')));
  end if;
  return new;
end $$;
drop trigger if exists portail_j_appareils on public.portail_appareils;
create trigger portail_j_appareils after insert or update of revoque_le on public.portail_appareils for each row execute function public.portail_j_appareils();

-- Réglages (liens, agendas, panneaux d'affichage…) : rubriques changées
create or replace function public.portail_j_config() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  select string_agg(key, ', ' order by key) into k from (
    select key from jsonb_each(coalesce(new.data, '{}')) n where n.value is distinct from (old.data -> n.key)
    union select key from jsonb_each(coalesce(old.data, '{}')) o where not (coalesce(new.data, '{}') ? o.key)) x;
  if k is not null then perform portail_journal_ecrire(case when k = 'affichage' then 'affichage' else 'reglages' end, 'Réglages modifiés', 'rubriques : ' || k); end if;
  return new;
end $$;
drop trigger if exists portail_j_config on public.portail_config;
create trigger portail_j_config after update on public.portail_config for each row execute function public.portail_j_config();

-- Annuaire et photos
create or replace function public.portail_j_annuaire() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform portail_journal_ecrire('annuaire', 'Annuaire importé', coalesce(jsonb_array_length(new.data -> 'sections'), 0) || ' rubriques');
  return new;
end $$;
drop trigger if exists portail_j_annuaire on public.portail_annuaire;
create trigger portail_j_annuaire after insert or update on public.portail_annuaire for each row execute function public.portail_j_annuaire();

create or replace function public.portail_j_photos() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then perform portail_journal_ecrire('annuaire', 'Photo retirée', old.cle); return old; end if;
  perform portail_journal_ecrire('annuaire', case when tg_op = 'INSERT' then 'Photo ajoutée' else 'Photo changée' end, new.cle);
  return new;
end $$;
drop trigger if exists portail_j_photos on public.portail_photos;
create trigger portail_j_photos after insert or update or delete on public.portail_photos for each row execute function public.portail_j_photos();

-- Flyers : campagnes créées, archivées, supprimées (pas chaque rue cochée)
create or replace function public.portail_j_kv() returns trigger
language plpgsql security definer set search_path = public as $$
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
end $$;
do $$ begin
  if to_regclass('public.kv') is not null then
    execute 'drop trigger if exists portail_j_kv on public.kv';
    execute 'create trigger portail_j_kv after insert or update or delete on public.kv for each row execute function public.portail_j_kv()';
  end if;
end $$;

-- Salle des fêtes : la réservation passe par Nextcloud ; l'appli note ensuite l'action (admin ou rôle « salle » seulement)
create or replace function public.portail_journal_noter(p_code text, p_appli text, p_action text, p_detail text) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_qui(p_code);
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if p_appli <> 'salle' then raise exception 'Appli inconnue'; end if;
  if not (me.admin or 'salle' = any(me.roles)) then raise exception 'Réservé aux administrateurs' using errcode = 'P0003'; end if;
  perform portail_journal_ecrire('salle', left(coalesce(p_action, ''), 80), left(coalesce(p_detail, ''), 300));
  return 'ok';
end $$;

-- Lecture : admins globaux, 500 dernières lignes, filtre facultatif par appli
create or replace function public.portail_journal_lire(p_code text, p_appli text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code);
begin
  if me.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  perform portail_perm_purger();
  return coalesce((select jsonb_agg(jsonb_build_object('le', j.le, 'appli', j.appli, 'par', coalesce(nullif(m.nom, ''), j.par::text, 'système'), 'samedi', j.samedi, 'action', j.action, 'detail', j.detail) order by j.le desc, j.id desc)
    from (select * from portail_journal where p_appli is null or appli = p_appli order by le desc, id desc limit 500) j left join portail_membres m on m.email = j.par), '[]'::jsonb);
end $$;
revoke all on function public.portail_journal_lire(text, text), public.portail_journal_noter(text, text, text, text) from public;
grant execute on function public.portail_journal_lire(text, text), public.portail_journal_noter(text, text, text, text) to anon, authenticated;

-- 3.16 (DÉCISION Micha 11/12) : avec le code (3 jours), l'élu utilise déjà l'appli en élu simple ;
-- portail_qui ne lève plus PREMIERE_CONNEXION : il renvoie la fiche avec admin = false et roles = '{}' (accès provisoire),
-- et note set_config('portail.acces', 'code' | 'appareil'). Admin et rôles seulement une fois Nextcloud relié.
-- Migration eluminati_v316_acces_provisoire_code (portail_qui réécrite : voir la base).
-- 3.17 (demandes Micha 13/12) : Journal visible par tous les élus ; listes internes de l'annuaire saisies dans l'appli,
-- cachées aux élus du groupe « Opposition » si l'admin le choisit ; groupe Majorité/Opposition réglable dans la tuile Élus.
create or replace function public.portail_journal_lire(p_code text, p_appli text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_qui(p_code);
begin
  if me.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  perform portail_perm_purger();
  return coalesce((select jsonb_agg(jsonb_build_object('le', j.le, 'appli', j.appli, 'par', coalesce(nullif(m.nom, ''), j.par::text, 'système'), 'samedi', j.samedi, 'action', j.action, 'detail', j.detail) order by j.le desc, j.id desc)
    from (select * from portail_journal where p_appli is null or appli = p_appli order by le desc, id desc limit 500) j left join portail_membres m on m.email = j.par), '[]'::jsonb);
end $$;

create table if not exists public.portail_ann_listes (
  id      uuid primary key default gen_random_uuid(),
  titre   text not null check (length(titre) between 1 and 80),
  prive   boolean not null default true,      -- cachée aux élus du groupe « Opposition »
  lignes  jsonb not null default '[]'::jsonb, -- [{nom, fonction, tel, mail, note}]
  maj_le  timestamptz not null default now(),
  maj_par citext
);
alter table public.portail_ann_listes enable row level security;
revoke all on public.portail_ann_listes from anon, authenticated;

create or replace function public.portail_opposition(m public.portail_membres) returns boolean
language sql stable as $$ select coalesce(m.groupe, '') ~* 'oppos' $$;

create or replace function public.portail_ann_listes_lire(p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m public.portail_membres := portail_qui(p_code);
begin
  if m.email is null then return jsonb_build_object('erreur', 'CODE_INCONNU'); end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'titre', titre, 'prive', prive, 'lignes', lignes, 'maj_le', maj_le) order by titre)
    from portail_ann_listes where not prive or not portail_opposition(m)), '[]'::jsonb);
end $$;

create or replace function public.portail_ann_liste_maj(p_code text, p_id uuid, p_titre text, p_prive boolean, p_lignes jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code); v uuid; t text := left(trim(coalesce(p_titre, '')), 80);
begin
  if me.email is null then raise exception 'CODE_INCONNU'; end if;
  if t = '' then raise exception 'Donnez un nom à la liste'; end if;
  if jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) > 500 or length(p_lignes::text) > 200000 then raise exception 'Liste invalide'; end if;
  if p_id is null then
    insert into portail_ann_listes(titre, prive, lignes, maj_par) values (t, coalesce(p_prive, true), p_lignes, me.email) returning id into v;
    perform portail_journal_ecrire('annuaire', 'Liste créée', t || ' · ' || jsonb_array_length(p_lignes) || ' pers.' || case when coalesce(p_prive, true) then ' · cachée à l''opposition' else '' end);
  else
    update portail_ann_listes set titre = t, prive = coalesce(p_prive, true), lignes = p_lignes, maj_le = now(), maj_par = me.email where id = p_id returning id into v;
    if v is null then raise exception 'Liste introuvable'; end if;
    perform portail_journal_ecrire('annuaire', 'Liste modifiée', t || ' · ' || jsonb_array_length(p_lignes) || ' pers.' || case when coalesce(p_prive, true) then ' · cachée à l''opposition' else '' end);
  end if;
  return v;
end $$;

create or replace function public.portail_ann_liste_retirer(p_code text, p_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code); t text;
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  delete from portail_ann_listes where id = p_id returning titre into t;
  if t is not null then perform portail_journal_ecrire('annuaire', 'Liste supprimée', t); end if;
  return 'ok';
end $$;

create or replace function public.portail_membre_groupe(p_code text, p_email text, p_groupe text) returns text
language plpgsql security definer set search_path = public as $$
declare me public.portail_membres := portail_admin(p_code); n text;
begin
  if me.email is null then return 'CODE_INCONNU'; end if;
  if p_groupe not in ('Majorité', 'Opposition') then raise exception 'Groupe invalide'; end if;
  update portail_membres set groupe = p_groupe where email = lower(trim(p_email))::citext and groupe is distinct from p_groupe
    returning coalesce(nullif(nom, ''), email::text) into n;
  if n is not null then perform portail_journal_ecrire('elus', 'Groupe changé', n || ' → ' || p_groupe); end if;
  return 'ok';
end $$;

revoke all on function public.portail_ann_listes_lire(text), public.portail_ann_liste_maj(text, uuid, text, boolean, jsonb),
  public.portail_ann_liste_retirer(text, uuid), public.portail_membre_groupe(text, text, text), public.portail_opposition(public.portail_membres) from public;
grant execute on function public.portail_ann_listes_lire(text), public.portail_ann_liste_maj(text, uuid, text, boolean, jsonb),
  public.portail_ann_liste_retirer(text, uuid), public.portail_membre_groupe(text, text, text) to anon, authenticated;
