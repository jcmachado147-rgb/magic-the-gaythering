-- MAGIC: THE GAYTHERING
-- Execute este arquivo no SQL Editor do seu projeto Supabase.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.players (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.team_players (
  team_id uuid not null references public.teams(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  primary key (team_id, player_id),
  unique (player_id)
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  round_number integer not null check (round_number > 0),
  team_a_id uuid not null references public.teams(id) on delete cascade,
  team_b_id uuid not null references public.teams(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (team_a_id <> team_b_id),
  unique (round_number, team_a_id, team_b_id)
);

create table if not exists public.match_results (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  format text not null check (format in ('Pauper','Commander Duel','Legacy 150')),
  winner_team_id uuid references public.teams(id) on delete set null,
  player_a_id uuid references public.players(id) on delete set null,
  player_b_id uuid references public.players(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (match_id, format)
);

create or replace function public.is_tournament_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

grant execute on function public.is_tournament_admin() to authenticated, anon;

alter table public.admin_users enable row level security;
alter table public.players enable row level security;
alter table public.teams enable row level security;
alter table public.team_players enable row level security;
alter table public.matches enable row level security;
alter table public.match_results enable row level security;

-- Dados do campeonato podem ser consultados publicamente.
drop policy if exists "Public can read players" on public.players;
create policy "Public can read players" on public.players for select using (true);
drop policy if exists "Public can read teams" on public.teams;
create policy "Public can read teams" on public.teams for select using (true);
drop policy if exists "Public can read team members" on public.team_players;
create policy "Public can read team members" on public.team_players for select using (true);
drop policy if exists "Public can read matches" on public.matches;
create policy "Public can read matches" on public.matches for select using (true);
drop policy if exists "Public can read results" on public.match_results;
create policy "Public can read results" on public.match_results for select using (true);

-- Somente usuários incluídos em admin_users podem alterar dados.
drop policy if exists "Admins manage admins" on public.admin_users;
create policy "Admins manage admins" on public.admin_users for all to authenticated
using (public.is_tournament_admin()) with check (public.is_tournament_admin());

drop policy if exists "Admins manage players" on public.players;
create policy "Admins manage players" on public.players for all to authenticated
using (public.is_tournament_admin()) with check (public.is_tournament_admin());

drop policy if exists "Admins manage teams" on public.teams;
create policy "Admins manage teams" on public.teams for all to authenticated
using (public.is_tournament_admin()) with check (public.is_tournament_admin());

drop policy if exists "Admins manage team members" on public.team_players;
create policy "Admins manage team members" on public.team_players for all to authenticated
using (public.is_tournament_admin()) with check (public.is_tournament_admin());

drop policy if exists "Admins manage matches" on public.matches;
create policy "Admins manage matches" on public.matches for all to authenticated
using (public.is_tournament_admin()) with check (public.is_tournament_admin());

drop policy if exists "Admins manage results" on public.match_results;
create policy "Admins manage results" on public.match_results for all to authenticated
using (public.is_tournament_admin()) with check (public.is_tournament_admin());

-- View pública de classificação: vitórias em MD3 equivalem a pontos.
create or replace view public.public_standings as
select
  t.id as team_id,
  t.name as team_name,
  count(r.id) filter (where r.winner_team_id = t.id)::integer as points
from public.teams t
left join public.matches m on m.team_a_id = t.id or m.team_b_id = t.id
left join public.match_results r on r.match_id = m.id
group by t.id, t.name;

grant select on public.public_standings to anon, authenticated;
grant select on public.players, public.teams, public.team_players, public.matches, public.match_results to anon, authenticated;
grant insert, update, delete on public.players, public.teams, public.team_players, public.matches, public.match_results to authenticated;
