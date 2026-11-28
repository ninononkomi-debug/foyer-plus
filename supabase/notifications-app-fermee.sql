-- Orly : notifications « nouveauté du conjoint » même quand l'application est fermée.
-- À coller une seule fois dans Supabase › SQL Editor › New query, puis « Run ».
-- (Aucune clé secrète à mettre ici.)

create table if not exists public.bg_devices (
  secret text primary key,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.bg_devices enable row level security;
-- aucune règle d'accès : la table n'est lue que par les deux fonctions ci-dessous

-- Le téléphone connecté reçoit un code à lui, pour interroger le serveur en arrière-plan
create or replace function public.bg_register()
returns text language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  s := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.bg_devices (secret, user_id) values (s, auth.uid());
  return s;
end $$;

-- Ce que les AUTRES membres du foyer ont ajouté / modifié depuis p_since
create or replace function public.bg_changes(p_secret text, p_since timestamptz)
returns table (module text, data jsonb, deleted boolean, created_at timestamptz, server_updated_at timestamptz, by_name text)
language sql stable security definer set search_path = public as $$
  with u as (select user_id from public.bg_devices where secret = p_secret limit 1)
  select r.module, r.data, r.deleted, r.created_at, r.server_updated_at,
         coalesce(p.display_name, 'Votre conjoint')
  from public.records r
  join u on true
  left join public.profiles p on p.id::text = r.data->>'_by'
  where r.server_updated_at > p_since
    and r.household_id in (select m.household_id from public.household_members m where m.user_id = u.user_id)
    and coalesce(r.data->>'_by', '') <> ''
    and r.data->>'_by' <> u.user_id::text
  order by r.server_updated_at
  limit 30;
$$;

revoke all on function public.bg_changes(text, timestamptz) from public;
grant execute on function public.bg_changes(text, timestamptz) to anon, authenticated;
revoke all on function public.bg_register() from public;
grant execute on function public.bg_register() to authenticated;
