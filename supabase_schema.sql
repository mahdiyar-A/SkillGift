-- =====================================================================
-- SkillGift database setup
-- Paste this whole file into Supabase > SQL Editor and click Run.
-- Safe to run more than once, and safe to run on top of the older
-- SkillGift schema: it only adds what's missing and replaces policies.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Profiles: one row per signed-in user
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  age int check (age is null or age >= 13),
  role text not null default 'volunteer' check (role in ('volunteer', 'organization')),
  org_name text,
  is_nonprofit boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 2. Core tables (created fresh, or upgraded in place)
-- ---------------------------------------------------------------------
create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  giver_name text not null,
  age int not null check (age >= 13),
  category text not null,
  description text not null,
  minutes int not null default 30,
  status text not null default 'available',
  created_at timestamptz not null default now()
);

create table if not exists public.requests (
  id uuid primary key default gen_random_uuid(),
  requester_name text not null,
  is_nonprofit boolean not null default true,
  category text not null,
  description text not null,
  minutes int not null default 30,
  status text not null default 'open',
  created_at timestamptz not null default now()
);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  gift_id uuid references public.gifts(id) on delete cascade,
  request_id uuid references public.requests(id) on delete cascade,
  score int not null,
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.thanks (
  id uuid primary key default gen_random_uuid(),
  match_id text,
  giver_name text not null,
  requester_name text not null,
  is_nonprofit boolean not null default true,
  skill text not null,
  note text not null,
  minutes int not null default 30,
  created_at timestamptz not null default now()
);

-- Ownership columns (rows without an owner are shared "community" data)
alter table public.gifts    add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.requests add column if not exists user_id uuid references auth.users(id) on delete set null;
alter table public.matches  add column if not exists giver_id uuid references auth.users(id) on delete set null;
alter table public.matches  add column if not exists requester_id uuid references auth.users(id) on delete set null;
alter table public.matches  add column if not exists status text not null default 'accepted';
alter table public.matches  add column if not exists completed_at timestamptz;
alter table public.thanks   add column if not exists giver_id uuid references auth.users(id) on delete set null;
alter table public.thanks   add column if not exists requester_id uuid references auth.users(id) on delete set null;

create index if not exists gifts_user_idx on public.gifts(user_id);
create index if not exists requests_user_idx on public.requests(user_id);
create index if not exists thanks_giver_idx on public.thanks(giver_id);

-- ---------------------------------------------------------------------
-- 3. New users get a profile automatically (age 13+ enforced here too)
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_age int := case when (meta->>'age') ~ '^\d{1,3}$' then (meta->>'age')::int else null end;
begin
  if v_age is not null and v_age < 13 then
    raise exception 'SkillGift is only for people aged 13 or older';
  end if;
  insert into public.profiles (id, display_name, age, role, org_name, is_nonprofit)
  values (
    new.id,
    coalesce(nullif(trim(meta->>'display_name'), ''), split_part(new.email, '@', 1)),
    v_age,
    case when meta->>'role' = 'organization' then 'organization' else 'volunteer' end,
    nullif(trim(meta->>'org_name'), ''),
    coalesce((meta->>'is_nonprofit')::boolean, false)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill profiles for accounts created before this script
insert into public.profiles (id, display_name)
select u.id, coalesce(nullif(u.raw_user_meta_data->>'display_name', ''), split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------
-- 4. Stamp the owner on new gifts/requests (the client can't fake it)
-- ---------------------------------------------------------------------
create or replace function public.stamp_gift_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare p public.profiles%rowtype;
begin
  if auth.uid() is null then
    return new; -- SQL editor / seed data
  end if;
  select * into p from public.profiles where id = auth.uid();
  if not found or p.age is null or p.age < 13 then
    raise exception 'Complete your profile (age 13+) before offering a gift';
  end if;
  new.user_id := auth.uid();
  new.giver_name := p.display_name;
  new.age := p.age;
  new.status := 'available';
  return new;
end;
$$;

drop trigger if exists gifts_stamp_owner on public.gifts;
create trigger gifts_stamp_owner before insert on public.gifts
  for each row execute function public.stamp_gift_owner();

create or replace function public.stamp_request_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    new.user_id := auth.uid();
    new.status := 'open';
  end if;
  return new;
end;
$$;

drop trigger if exists requests_stamp_owner on public.requests;
create trigger requests_stamp_owner before insert on public.requests
  for each row execute function public.stamp_request_owner();

-- ---------------------------------------------------------------------
-- 5. Row Level Security: everyone can read, only owners can write
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.gifts    enable row level security;
alter table public.requests enable row level security;
alter table public.matches  enable row level security;
alter table public.thanks   enable row level security;

-- Remove the old wide-open demo policies
drop policy if exists "Public read gifts" on public.gifts;
drop policy if exists "Public insert gifts" on public.gifts;
drop policy if exists "Public update gifts" on public.gifts;
drop policy if exists "Public read requests" on public.requests;
drop policy if exists "Public insert requests" on public.requests;
drop policy if exists "Public update requests" on public.requests;
drop policy if exists "Public read matches" on public.matches;
drop policy if exists "Public insert matches" on public.matches;
drop policy if exists "Public read thanks" on public.thanks;
drop policy if exists "Public insert thanks" on public.thanks;

-- (and our own, so the script can be re-run)
drop policy if exists "profiles_read" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "gifts_read" on public.gifts;
drop policy if exists "gifts_insert_own" on public.gifts;
drop policy if exists "gifts_delete_own" on public.gifts;
drop policy if exists "requests_read" on public.requests;
drop policy if exists "requests_insert_own" on public.requests;
drop policy if exists "requests_delete_own" on public.requests;
drop policy if exists "matches_read" on public.matches;
drop policy if exists "thanks_read" on public.thanks;

create policy "profiles_read" on public.profiles for select using (true);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles_update_own" on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

create policy "gifts_read" on public.gifts for select using (true);
create policy "gifts_insert_own" on public.gifts for insert to authenticated with check (user_id = auth.uid());
create policy "gifts_delete_own" on public.gifts for delete to authenticated using (user_id = auth.uid() and status = 'available');

create policy "requests_read" on public.requests for select using (true);
create policy "requests_insert_own" on public.requests for insert to authenticated with check (user_id = auth.uid());
create policy "requests_delete_own" on public.requests for delete to authenticated using (user_id = auth.uid() and status = 'open');

-- Matches and thank-yous are only written through the functions below
create policy "matches_read" on public.matches for select using (true);
create policy "thanks_read" on public.thanks for select using (true);

-- ---------------------------------------------------------------------
-- 6. Match workflow functions (checked server-side)
--    A request can be matched by its owner. Requests with no owner
--    (seed/community data) can be matched by any signed-in user,
--    so judges can try the flow on the starter data.
-- ---------------------------------------------------------------------
create or replace function public.accept_match(p_request uuid, p_gift uuid, p_score int, p_reason text)
returns public.matches
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.requests%rowtype;
  g public.gifts%rowtype;
  m public.matches%rowtype;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select * into r from public.requests where id = p_request for update;
  if not found then raise exception 'Request not found'; end if;
  if r.user_id is not null and r.user_id <> auth.uid() then
    raise exception 'Only the person who posted this request can accept a match';
  end if;
  if r.status <> 'open' then raise exception 'This request is no longer open'; end if;
  select * into g from public.gifts where id = p_gift for update;
  if not found then raise exception 'Gift not found'; end if;
  if g.status <> 'available' then raise exception 'That volunteer was just matched by someone else'; end if;
  if g.user_id is not null and g.user_id = auth.uid() then
    raise exception 'You cannot match your own gift to your own request';
  end if;

  update public.requests set status = 'matched' where id = r.id;
  update public.gifts set status = 'matched' where id = g.id;
  insert into public.matches (gift_id, request_id, score, reason, giver_id, requester_id, status)
  values (g.id, r.id, greatest(0, least(100, coalesce(p_score, 0))), left(coalesce(p_reason, ''), 400), g.user_id, auth.uid(), 'accepted')
  returning * into m;
  return m;
end;
$$;

create or replace function public.undo_match(p_match uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare m public.matches%rowtype;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  select * into m from public.matches where id = p_match for update;
  if not found then raise exception 'Match not found'; end if;
  if m.requester_id is distinct from auth.uid() then raise exception 'Only the requester can undo this match'; end if;
  if m.status <> 'accepted' then raise exception 'This match is already %', m.status; end if;
  update public.matches set status = 'cancelled' where id = m.id;
  update public.gifts set status = 'available' where id = m.gift_id;
  update public.requests set status = 'open' where id = m.request_id;
end;
$$;

create or replace function public.complete_match(p_match uuid, p_note text)
returns public.thanks
language plpgsql
security definer
set search_path = public
as $$
declare
  m public.matches%rowtype;
  g public.gifts%rowtype;
  r public.requests%rowtype;
  t public.thanks%rowtype;
begin
  if auth.uid() is null then raise exception 'Please sign in first'; end if;
  if coalesce(trim(p_note), '') = '' then raise exception 'Please write a short thank-you note'; end if;
  select * into m from public.matches where id = p_match for update;
  if not found then raise exception 'Match not found'; end if;
  if m.requester_id is distinct from auth.uid() then raise exception 'Only the requester can complete this match'; end if;
  if m.status <> 'accepted' then raise exception 'This match is already %', m.status; end if;
  select * into g from public.gifts where id = m.gift_id;
  select * into r from public.requests where id = m.request_id;

  update public.matches set status = 'completed', completed_at = now() where id = m.id;
  update public.gifts set status = 'completed' where id = g.id;
  update public.requests set status = 'completed' where id = r.id;
  insert into public.thanks (match_id, giver_id, requester_id, giver_name, requester_name, is_nonprofit, skill, note, minutes)
  values (m.id::text, g.user_id, auth.uid(), g.giver_name, r.requester_name, r.is_nonprofit, g.category, left(trim(p_note), 400), g.minutes)
  returning * into t;
  return t;
end;
$$;

revoke all on function public.accept_match(uuid, uuid, int, text) from public, anon;
revoke all on function public.undo_match(uuid) from public, anon;
revoke all on function public.complete_match(uuid, text) from public, anon;
grant execute on function public.accept_match(uuid, uuid, int, text) to authenticated;
grant execute on function public.undo_match(uuid) to authenticated;
grant execute on function public.complete_match(uuid, text) to authenticated;

-- ---------------------------------------------------------------------
-- 7. Realtime (adds each table once)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['gifts', 'requests', 'matches', 'thanks'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 8. Starter data (only inserted into empty tables)
-- ---------------------------------------------------------------------
insert into public.gifts (giver_name, age, category, description, minutes, status)
select * from (values
  ('Maya Chen', 17, 'Design', 'Can design clean event flyers, adoption posters, or social cards for nonprofits.', 30, 'available'),
  ('Liam Patel', 16, 'Translation', 'Bilingual English and Spanish translation for community signs, pantry labels, and handouts.', 30, 'available'),
  ('Sofia Rodriguez', 18, 'Tutoring', 'Patient algebra, geometry, and middle-school math homework tutoring.', 60, 'available'),
  ('Noah Kim', 17, 'Tech Help', 'Website fixes, Google Forms setup, and tablet or Wi-Fi troubleshooting guides.', 30, 'available'),
  ('Aisha Mohammed', 16, 'Writing', 'Proofreading nonprofit newsletters, volunteer guides, and short grant blurbs.', 30, 'available'),
  ('Lucas Tremblay', 19, 'Translation', 'English to French translation for community flyers and food bank signs.', 30, 'available')
) as v(giver_name, age, category, description, minutes, status)
where not exists (select 1 from public.gifts);

insert into public.requests (requester_name, is_nonprofit, category, description, minutes, status)
select * from (values
  ('Riverdale Animal Shelter', true, 'Design', 'Need a bright adoption flyer and poster for our weekend cat & dog shelter event.', 30, 'open'),
  ('Harbor Community Food Bank', true, 'Translation', 'Need Spanish and French translation for 3 short food pantry welcome signs.', 30, 'open'),
  ('BrightFuture Youth Literacy', true, 'Writing', 'Need proofreading for our monthly nonprofit volunteer newsletter before Friday.', 30, 'open')
) as v(requester_name, is_nonprofit, category, description, minutes, status)
where not exists (select 1 from public.requests);

insert into public.thanks (giver_name, requester_name, is_nonprofit, skill, note, minutes)
select * from (values
  ('Maya Chen', 'Paws & Care Rescue', true, 'Design', 'Thank you Maya! The adoption flyer you designed helped 6 rescue pups find foster homes this weekend.', 30),
  ('Liam Patel', 'Eastside Food Pantry', true, 'Translation', 'Liam, your Spanish pantry signs made our new families feel immediately welcomed!', 30)
) as v(giver_name, requester_name, is_nonprofit, skill, note, minutes)
where not exists (select 1 from public.thanks);
