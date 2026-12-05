-- 014_college_city_events_squads.sql
-- College & City Hackathon Squad Finder tables and profile fields

alter table public.profiles
  add column if not exists college_name text,
  add column if not exists city text,
  add column if not exists graduation_year text,
  add column if not exists college_verified boolean not null default false;

create table if not exists public.hackathon_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 3 and 120),
  city text not null,
  college_name text,
  mode text not null default 'in_person' check (mode in ('in_person', 'online', 'hybrid')),
  event_date date,
  max_team_size integer not null default 4 check (max_team_size between 2 and 10),
  registration_url text,
  description text,
  created_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists hackathon_events_city_idx
  on public.hackathon_events (city, event_date);

alter table public.hackathon_events enable row level security;

drop policy if exists "hackathon_events readable by authenticated" on public.hackathon_events;
create policy "hackathon_events readable by authenticated"
  on public.hackathon_events for select
  to authenticated
  using (true);

drop policy if exists "hackathon_events insert own" on public.hackathon_events;
create policy "hackathon_events insert own"
  on public.hackathon_events for insert
  to authenticated
  with check (auth.uid() = created_by);

drop policy if exists "hackathon_events update own" on public.hackathon_events;
create policy "hackathon_events update own"
  on public.hackathon_events for update
  to authenticated
  using (auth.uid() = created_by)
  with check (auth.uid() = created_by);

drop policy if exists "hackathon_events delete own" on public.hackathon_events;
create policy "hackathon_events delete own"
  on public.hackathon_events for delete
  to authenticated
  using (auth.uid() = created_by);

create table if not exists public.squad_posts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.hackathon_events (id) on delete cascade,
  leader_id uuid not null references public.profiles (id) on delete cascade,
  team_name text not null check (char_length(team_name) between 2 and 80),
  roles_needed text[] not null default '{}',
  slots_open integer not null default 1 check (slots_open between 1 and 8),
  pitch text not null check (char_length(pitch) between 10 and 400),
  status text not null default 'open' check (status in ('open', 'filled')),
  created_at timestamptz not null default now()
);

create index if not exists squad_posts_event_idx
  on public.squad_posts (event_id, created_at desc);

alter table public.squad_posts enable row level security;

drop policy if exists "squad_posts readable by authenticated" on public.squad_posts;
create policy "squad_posts readable by authenticated"
  on public.squad_posts for select
  to authenticated
  using (true);

drop policy if exists "squad_posts insert own" on public.squad_posts;
create policy "squad_posts insert own"
  on public.squad_posts for insert
  to authenticated
  with check (auth.uid() = leader_id);

drop policy if exists "squad_posts update own" on public.squad_posts;
create policy "squad_posts update own"
  on public.squad_posts for update
  to authenticated
  using (auth.uid() = leader_id)
  with check (auth.uid() = leader_id);

drop policy if exists "squad_posts delete own" on public.squad_posts;
create policy "squad_posts delete own"
  on public.squad_posts for delete
  to authenticated
  using (auth.uid() = leader_id);
