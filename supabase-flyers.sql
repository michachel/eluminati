-- Appli « Tournées flyers Cépet » : base Supabase
-- À coller dans Supabase > SQL Editor > New query, puis « Run ». On peut le relancer sans risque.
--
-- Principe :
--   * les administrateurs (compte(s) Supabase créés à la main, par ex. un compte partagé avec les adjoints) lisent et modifient tout ;
--   * les élus n'ont pas de compte : ils ouvrent le lien de campagne envoyé par l'admin (il contient un numéro à 6 chiffres) ;
--     ils passent uniquement par les fonctions flyers_* ci-dessous, qui vérifient le numéro
--     et ne permettent que de lire la tournée et de cocher / décocher des rues.

-- 1) Les données : une table de « documents » (chemin -> contenu JSON)
create table if not exists public.kv (
  path       text primary key,
  parent     text not null,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists kv_parent on public.kv(parent);

create or replace function public.flyers_touch() returns trigger
language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists kv_touch on public.kv;
create trigger kv_touch before insert or update on public.kv for each row execute function public.flyers_touch();

-- 2) Administrateur(s) : la liste des comptes autorisés à tout gérer
create table if not exists public.flyers_admins (user_id uuid primary key);
alter table public.flyers_admins enable row level security;
revoke all on public.flyers_admins from anon, authenticated;

create or replace function public.flyers_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.flyers_admins where user_id = auth.uid()) $$;

-- 3) Droits sur la table : admin seulement. Personne d'autre n'y touche directement.
alter table public.kv enable row level security;
drop policy if exists kv_admin on public.kv;
create policy kv_admin on public.kv for all to authenticated
  using (public.flyers_is_admin()) with check (public.flyers_is_admin());
revoke all on public.kv from anon;

-- 4) Anti-essais : un appareil (adresse IP) qui envoie plus de 20 numéros faux en 10 minutes
--    est bloqué 10 minutes. Les autres élus ne sont pas gênés.
create table if not exists public.flyers_fails (ip text not null default '', camp text not null, at timestamptz not null default now());
alter table public.flyers_fails add column if not exists ip text not null default '';
drop index if exists flyers_fails_camp;
create index if not exists flyers_fails_ip on public.flyers_fails(ip, at);
alter table public.flyers_fails enable row level security;
revoke all on public.flyers_fails from anon, authenticated;

-- Adresse IP de l'appareil qui appelle (transmise par Supabase dans les en-têtes de la requête)
create or replace function public.flyers_ip() returns text
language sql stable as $$
  select coalesce(
    nullif(trim(split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1)), ''),
    current_setting('request.headers', true)::json->>'x-real-ip',
    'inconnue') $$;

create or replace function public.flyers_check(p_camp text, p_code text) returns boolean
language plpgsql security definer set search_path = public as $$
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
end $$;

-- 5) Fonctions ouvertes aux élus
-- État complet d'une campagne : rues, groupes, rues faites
create or replace function public.flyers_state(p_camp text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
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
end $$;

-- Cocher (p_done = true) ou décocher une rue
drop function if exists public.flyers_set_done(text, text, text, boolean, text);
create or replace function public.flyers_set_done(p_camp text, p_code text, p_street text, p_done boolean, p_group text)
returns text language plpgsql security definer set search_path = public as $$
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
end $$;

revoke all on function public.flyers_check(text, text) from public, anon, authenticated;
drop function if exists public.flyers_campaigns();
grant execute on function public.flyers_state(text, text) to anon, authenticated;
grant execute on function public.flyers_set_done(text, text, text, boolean, text) to anon, authenticated;

-- Réveil quotidien (appelé chaque nuit par GitHub, voir le mode d'emploi) : empêche la mise en veille du projet gratuit
create or replace function public.flyers_ping() returns text
language sql stable security definer set search_path = public as $$ select 'ok ' || (select count(*) from kv)::text $$;
grant execute on function public.flyers_ping() to anon, authenticated;
revoke all on function public.flyers_ip() from public, anon, authenticated;

-- 6) Temps réel pour l'administrateur
alter table public.kv replica identity full;
do $$ begin
  alter publication supabase_realtime add table public.kv;
exception when duplicate_object then null; end $$;

-- 7) DERNIÈRE ÉTAPE, à faire APRÈS avoir créé le compte admin (voir le mode d'emploi) :
--    remplacez l'adresse ci-dessous, sélectionnez ces deux lignes et cliquez sur « Run ».
--    Pour plusieurs comptes admin, relancez avec chaque adresse.
-- insert into public.flyers_admins(user_id)
--   select id from auth.users where email = 'votre.adresse@exemple.fr' on conflict do nothing;
