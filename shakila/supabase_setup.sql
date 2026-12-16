-- Makeup by Shakila: run once in Supabase > SQL Editor
create table if not exists public.bookings (
  id text primary key,
  created text, updated text,
  status text default 'new',
  cat text, service text, items text,
  date text, time text,
  name text, phone text, notes text,
  "adminNote" text default '',
  source text default 'website'
);
create table if not exists public.site_content (
  id text primary key,
  data jsonb not null,
  updated text
);
alter table public.bookings enable row level security;
alter table public.site_content enable row level security;
-- no public policies: only the website server (secret key) can read or write
insert into storage.buckets (id, name, public) values ('photos','photos',true) on conflict (id) do nothing;
