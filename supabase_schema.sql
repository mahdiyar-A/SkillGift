-- Run this in your Supabase SQL Editor (https://supabase.com/dashboard)

create extension if not exists pgcrypto;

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

-- Enable Row Level Security (public hackathon demo access)
alter table public.gifts enable row level security;
alter table public.requests enable row level security;
alter table public.matches enable row level security;
alter table public.thanks enable row level security;

create policy "Public read gifts" on public.gifts for select using (true);
create policy "Public insert gifts" on public.gifts for insert with check (true);
create policy "Public update gifts" on public.gifts for update using (true);

create policy "Public read requests" on public.requests for select using (true);
create policy "Public insert requests" on public.requests for insert with check (true);
create policy "Public update requests" on public.requests for update using (true);

create policy "Public read matches" on public.matches for select using (true);
create policy "Public insert matches" on public.matches for insert with check (true);

create policy "Public read thanks" on public.thanks for select using (true);
create policy "Public insert thanks" on public.thanks for insert with check (true);

-- Enable Supabase Realtime
alter publication supabase_realtime add table public.gifts;
alter publication supabase_realtime add table public.requests;
alter publication supabase_realtime add table public.thanks;

-- Optional starter seed data so your live DB opens with real nonprofit requests
insert into public.gifts (giver_name, age, category, description, minutes, status) values
  ('Maya Chen', 17, 'Design', 'Can design clean event flyers, adoption posters, or social cards for nonprofits.', 30, 'available'),
  ('Liam Patel', 16, 'Translation', 'Bilingual English and Spanish translation for community signs, pantry labels, and handouts.', 30, 'available'),
  ('Sofia Rodriguez', 18, 'Tutoring', 'Patient algebra, geometry, and middle-school math homework tutoring.', 60, 'available'),
  ('Noah Kim', 17, 'Tech Help', 'Website fixes, Google Forms setup, and tablet or Wi-Fi troubleshooting guides.', 30, 'available'),
  ('Aisha Mohammed', 16, 'Writing', 'Proofreading nonprofit newsletters, volunteer guides, and short grant blurbs.', 30, 'available'),
  ('Lucas Tremblay', 19, 'Translation', 'English to French translation for community flyers and food bank signs.', 30, 'available');

insert into public.requests (requester_name, is_nonprofit, category, description, minutes, status) values
  ('Riverdale Animal Shelter', true, 'Design', 'Need a bright adoption flyer and poster for our weekend cat & dog shelter event.', 30, 'open'),
  ('Harbor Community Food Bank', true, 'Translation', 'Need Spanish and French translation for 3 short food pantry welcome signs.', 30, 'open'),
  ('BrightFuture Youth Literacy', true, 'Writing', 'Need proofreading for our monthly nonprofit volunteer newsletter before Friday.', 30, 'open');

insert into public.thanks (giver_name, requester_name, is_nonprofit, skill, note, minutes) values
  ('Maya Chen', 'Paws & Care Rescue', true, 'Design', 'Thank you Maya! The adoption flyer you designed helped 6 rescue pups find foster homes this weekend.', 30),
  ('Liam Patel', 'Eastside Food Pantry', true, 'Translation', 'Liam, your Spanish pantry signs made our new families feel immediately welcomed!', 30);
