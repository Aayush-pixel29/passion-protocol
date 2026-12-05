-- 013_security_hardening_and_blocks.sql
-- Isolate sensitive payment/PII fields out of public.profiles and add user blocking for campus safety.

create table if not exists public.profile_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  stripe_account_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists profile_private_set_updated_at on public.profile_private;
create trigger profile_private_set_updated_at
before update on public.profile_private
for each row execute procedure public.set_updated_at();

alter table public.profile_private enable row level security;

drop policy if exists "profile_private select own" on public.profile_private;
create policy "profile_private select own"
  on public.profile_private for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "profile_private select accepted partner" on public.profile_private;
create policy "profile_private select accepted partner"
  on public.profile_private for select
  to authenticated
  using (
    exists (
      select 1
      from public.partnership_contracts pc
      where pc.status = 'accepted'
        and (
          (pc.proposed_by = auth.uid() and pc.proposed_to = profile_private.user_id)
          or (pc.proposed_to = auth.uid() and pc.proposed_by = profile_private.user_id)
        )
    )
  );

drop policy if exists "profile_private insert own" on public.profile_private;
create policy "profile_private insert own"
  on public.profile_private for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "profile_private update own" on public.profile_private;
create policy "profile_private update own"
  on public.profile_private for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "profile_private delete own" on public.profile_private;
create policy "profile_private delete own"
  on public.profile_private for delete
  to authenticated
  using (auth.uid() = user_id);

-- Backfill existing stripe_account_id values from profiles into profile_private
insert into public.profile_private (user_id, stripe_account_id)
select id, stripe_account_id
from public.profiles
where stripe_account_id is not null and btrim(stripe_account_id) <> ''
on conflict (user_id) do nothing;

-- Scrub sensitive PII/payment columns from the publicly-authenticated profiles table
update public.profiles
set phone_number = null,
    stripe_account_id = null;

-- Campus safety: user_blocks table so students can block/report bad actors
create table if not exists public.user_blocks (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  reason text,
  created_at timestamptz not null default now(),
  constraint block_not_self check (blocker_id <> blocked_id),
  constraint user_blocks_unique unique (blocker_id, blocked_id)
);

alter table public.user_blocks enable row level security;

drop policy if exists "user_blocks select own" on public.user_blocks;
create policy "user_blocks select own"
  on public.user_blocks for select
  to authenticated
  using (auth.uid() = blocker_id);

drop policy if exists "user_blocks insert own" on public.user_blocks;
create policy "user_blocks insert own"
  on public.user_blocks for insert
  to authenticated
  with check (auth.uid() = blocker_id);

drop policy if exists "user_blocks delete own" on public.user_blocks;
create policy "user_blocks delete own"
  on public.user_blocks for delete
  to authenticated
  using (auth.uid() = blocker_id);
