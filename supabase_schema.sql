-- =====================================================================
-- SkillGift database setup (v4: one sign-in can hold a volunteer AND an
-- organization profile; Canadian province on profiles and jobs)
-- Paste this whole file into Supabase > SQL Editor and click Run.
-- Safe to run more than once, and safe on top of the older SkillGift
-- schema (old tables are left alone and simply no longer used).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- 1. Profiles. One sign-in (auth user) can own up to two profiles:
--    one volunteer and one organization.
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null default 'volunteer' check (role in ('volunteer', 'organization')),
  created_at timestamptz not null default now()
);
alter table public.profiles add column if not exists location text not null default '';
alter table public.profiles add column if not exists about text not null default '';
alter table public.profiles add column if not exists skills text[] not null default '{}';
alter table public.profiles add column if not exists avatar_url text not null default '';
-- Upgrade from v2, where profiles.id was the auth user id.
alter table public.profiles add column if not exists user_id uuid;
update public.profiles set user_id = id where user_id is null;
alter table public.profiles alter column user_id set not null;
alter table public.profiles alter column id set default gen_random_uuid();
do $$
declare c text;
begin
  -- the profile id no longer has to be an auth user id
  for c in select con.conname from pg_constraint con
           join pg_attribute a on a.attrelid = con.conrelid and a.attnum = any(con.conkey)
           where con.conrelid = 'public.profiles'::regclass and con.contype = 'f' and a.attname = 'id' loop
    execute format('alter table public.profiles drop constraint %I', c);
  end loop;
  if not exists (select 1 from pg_constraint where conrelid = 'public.profiles'::regclass and conname = 'profiles_user_id_fkey') then
    alter table public.profiles add constraint profiles_user_id_fkey foreign key (user_id) references auth.users(id) on delete cascade;
  end if;
end $$;
create unique index if not exists profiles_user_role_key on public.profiles(user_id, role);
create index if not exists profiles_user_idx on public.profiles(user_id);
-- Older versions required an age; it is optional now.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'profiles' and column_name = 'age') then
    alter table public.profiles alter column age drop not null;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Opportunities posted by organizations
-- ---------------------------------------------------------------------
create table if not exists public.opportunities (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 3 and 80),
  description text not null default '' check (char_length(description) <= 600),
  skills text[] not null default '{}',
  location text not null default '',
  starts_at timestamptz not null,
  hours numeric(4,1) not null default 2 check (hours > 0 and hours <= 24),
  spots int not null default 1 check (spots between 1 and 50),
  status text not null default 'open' check (status in ('open', 'done')),
  created_at timestamptz not null default now()
);
create index if not exists opportunities_org_idx on public.opportunities(org_id);

-- Canada only: province or territory code ('' = not set yet)
alter table public.profiles add column if not exists province text not null default '';
alter table public.opportunities add column if not exists province text not null default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_province_check') then
    alter table public.profiles add constraint profiles_province_check
      check (province in ('', 'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'opportunities_province_check') then
    alter table public.opportunities add constraint opportunities_province_check
      check (province in ('', 'AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT'));
  end if;
end $$;
create index if not exists profiles_province_idx on public.profiles(province);
create index if not exists opportunities_province_idx on public.opportunities(province);

-- ---------------------------------------------------------------------
-- 3. Applications: a volunteer applies, or an organization invites
-- ---------------------------------------------------------------------
create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  volunteer_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('applied', 'invited')),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'completed')),
  created_at timestamptz not null default now(),
  unique (opportunity_id, volunteer_id)
);
create index if not exists applications_vol_idx on public.applications(volunteer_id);

-- ---------------------------------------------------------------------
-- 4. Reviews: after a job is done, both sides rate each other (1-5)
-- ---------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  from_id uuid not null references public.profiles(id) on delete cascade,
  to_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text not null default '' check (char_length(comment) <= 400),
  created_at timestamptz not null default now(),
  unique (opportunity_id, from_id, to_id)
);
-- How tough the job was and how well the skills matched (1-5, optional)
alter table public.reviews add column if not exists difficulty int check (difficulty between 1 and 5);
alter table public.reviews add column if not exists skill_match int check (skill_match between 1 and 5);

-- ---------------------------------------------------------------------
-- 4b. Comments on an opportunity (questions, updates)
-- ---------------------------------------------------------------------
create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 400),
  created_at timestamptz not null default now()
);
create index if not exists comments_opp_idx on public.comments(opportunity_id);

-- ---------------------------------------------------------------------
-- 5. New sign-ups get their first profile automatically
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, user_id, display_name, role, location, province)
  values (
    new.id,
    new.id,
    coalesce(nullif(trim(meta->>'display_name'), ''), split_part(new.email, '@', 1)),
    case when meta->>'role' = 'organization' then 'organization' else 'volunteer' end,
    coalesce(trim(meta->>'location'), ''),
    case when meta->>'province' in ('AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'NT', 'NU', 'ON', 'PE', 'QC', 'SK', 'YT') then meta->>'province' else '' end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, user_id, display_name)
select u.id, u.id, coalesce(nullif(u.raw_user_meta_data->>'display_name', ''), split_part(u.email, '@', 1))
from auth.users u
where not exists (select 1 from public.profiles p where p.user_id = u.id)
on conflict do nothing;

-- ---------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.opportunities enable row level security;
alter table public.applications enable row level security;
alter table public.reviews enable row level security;
alter table public.comments enable row level security;

do $$
declare r record;
begin
  for r in select policyname, tablename from pg_policies
           where schemaname = 'public' and tablename in ('profiles', 'opportunities', 'applications', 'reviews', 'comments') loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

-- Is this profile one of mine? / What role does a profile have?
create or replace function public.owns(pid uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = pid and user_id = auth.uid()) $$;
create or replace function public.role_of(pid uuid)
returns text language sql stable security definer set search_path = public
as $$ select role from public.profiles where id = pid $$;
drop function if exists public.my_role();

-- Profiles: everyone can read; you can add (max one per role) and edit only your own
create policy profiles_read on public.profiles for select using (true);
create policy profiles_insert_own on public.profiles for insert to authenticated with check (user_id = auth.uid());
create policy profiles_update_own on public.profiles for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Opportunities: everyone can read; organizations manage their own
create policy opp_read on public.opportunities for select using (true);
create policy opp_insert on public.opportunities for insert to authenticated
  with check (public.owns(org_id) and public.role_of(org_id) = 'organization' and status = 'open');
create policy opp_update on public.opportunities for update to authenticated
  using (public.owns(org_id)) with check (public.owns(org_id));
create policy opp_delete on public.opportunities for delete to authenticated using (public.owns(org_id));

-- Applications: everyone can read (needed for spots, points and the leaderboard)
create policy app_read on public.applications for select using (true);
create policy app_apply on public.applications for insert to authenticated with check (
  status = 'pending' and public.role_of(volunteer_id) = 'volunteer' and (
    (kind = 'applied' and public.owns(volunteer_id)
      and exists (select 1 from public.opportunities o where o.id = opportunity_id and o.status = 'open' and not public.owns(o.org_id)))
    or
    (kind = 'invited' and not public.owns(volunteer_id)
      and exists (select 1 from public.opportunities o where o.id = opportunity_id and o.status = 'open' and public.owns(o.org_id)))
  ));
create policy app_withdraw on public.applications for delete to authenticated using (
  status = 'pending' and (
    public.owns(volunteer_id)
    or exists (select 1 from public.opportunities o where o.id = opportunity_id and public.owns(o.org_id))
  ));
-- Status changes only go through the functions below.

-- Reviews: everyone can read; you can only review someone you finished a job with
create policy rev_read on public.reviews for select using (true);
create policy rev_insert on public.reviews for insert to authenticated with check (
  public.owns(from_id) and from_id <> to_id and exists (
    select 1 from public.applications a join public.opportunities o on o.id = a.opportunity_id
    where a.opportunity_id = reviews.opportunity_id and a.status = 'completed'
      and ((o.org_id = reviews.from_id and a.volunteer_id = reviews.to_id)
        or (a.volunteer_id = reviews.from_id and o.org_id = reviews.to_id))
  ));

-- Comments: everyone can read; signed-in users post and delete their own
create policy com_read on public.comments for select using (true);
create policy com_insert on public.comments for insert to authenticated with check (public.owns(author_id));
create policy com_delete on public.comments for delete to authenticated using (public.owns(author_id));

-- ---------------------------------------------------------------------
-- 7. Workflow functions (checked on the server)
-- ---------------------------------------------------------------------
-- Accept or decline. The organization answers applications; the volunteer answers invites.
create or replace function public.respond_application(p_app uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public
as $$
declare a public.applications; o public.opportunities; taken int; opp_id uuid;
begin
  -- Lock the opportunity first, so two accepts for the last spot can't both win.
  select opportunity_id into opp_id from public.applications where id = p_app;
  if not found then raise exception 'Application not found'; end if;
  select * into o from public.opportunities where id = opp_id for update;
  select * into a from public.applications where id = p_app for update;
  if not found then raise exception 'Application not found'; end if;
  if a.status <> 'pending' then raise exception 'This was already answered'; end if;
  if a.kind = 'applied' and not public.owns(o.org_id) then raise exception 'Only the organization can answer this application'; end if;
  if a.kind = 'invited' and not public.owns(a.volunteer_id) then raise exception 'Only the invited volunteer can answer this invite'; end if;
  if p_accept then
    if o.status <> 'open' then raise exception 'This opportunity is closed'; end if;
    select count(*) into taken from public.applications where opportunity_id = o.id and status in ('accepted', 'completed');
    if taken >= o.spots then raise exception 'All spots are already filled'; end if;
  end if;
  update public.applications set status = case when p_accept then 'accepted' else 'declined' end where id = p_app;
end;
$$;

-- The organization marks the job done: every accepted volunteer gets credit.
-- The row lock means two clicks at the same time (or an accept racing a
-- "mark done") run one after the other, never both at once. Points are not
-- stored anywhere: they are counted from completed applications, so nothing
-- can be added twice.
create or replace function public.complete_opportunity(p_opp uuid)
returns void language plpgsql security definer set search_path = public
as $$
declare o public.opportunities;
begin
  select * into o from public.opportunities where id = p_opp for update;
  if not found or not public.owns(o.org_id) then
    raise exception 'Only the organization that posted this can mark it done';
  end if;
  if o.status = 'done' then
    raise exception 'This job is already marked done';
  end if;
  if not exists (select 1 from public.applications where opportunity_id = p_opp and status = 'accepted') then
    raise exception 'Accept at least one volunteer first';
  end if;
  update public.applications set status = 'completed' where opportunity_id = p_opp and status = 'accepted';
  update public.applications set status = 'declined' where opportunity_id = p_opp and status = 'pending';
  update public.opportunities set status = 'done' where id = p_opp;
end;
$$;

revoke all on function public.respond_application(uuid, boolean) from public, anon;
revoke all on function public.complete_opportunity(uuid) from public, anon;
grant execute on function public.respond_application(uuid, boolean) to authenticated;
grant execute on function public.complete_opportunity(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 8. Realtime (adds each table once)
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array['profiles', 'opportunities', 'applications', 'reviews', 'comments'] loop
      if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 9. Profile photos (Supabase Storage bucket "avatars", public read,
--    each user can only write inside their own folder)
-- ---------------------------------------------------------------------
do $$
begin
  if exists (select 1 from information_schema.schemata where schema_name = 'storage') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
    on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
    execute 'drop policy if exists sg_avatar_read on storage.objects';
    execute 'drop policy if exists sg_avatar_insert on storage.objects';
    execute 'drop policy if exists sg_avatar_update on storage.objects';
    execute 'drop policy if exists sg_avatar_delete on storage.objects';
    execute $p$create policy sg_avatar_read on storage.objects for select using (bucket_id = 'avatars')$p$;
    execute $p$create policy sg_avatar_insert on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy sg_avatar_update on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
    execute $p$create policy sg_avatar_delete on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)$p$;
  end if;
end $$;
