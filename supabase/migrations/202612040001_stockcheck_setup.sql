-- StockCheck application data and row-level security.
-- Admin status lives in auth.users.raw_app_meta_data (app_metadata), never in
-- user-editable user_metadata.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  barcode text not null,
  name text not null,
  brand text,
  detail text,
  image_url text,
  created_at timestamptz not null default now(),
  unique(owner_id, barcode)
);

create table if not exists public.scan_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  barcode text not null,
  expected_name text,
  matched_name text,
  status text not null check (status in ('valid','invalid','unsupported','match','mismatch')),
  created_at timestamptz not null default now()
);

create index if not exists products_owner_created_idx on public.products(owner_id, created_at desc);
create index if not exists scan_events_owner_created_idx on public.scan_events(owner_id, created_at desc);
create index if not exists scan_events_status_idx on public.scan_events(status);

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.scan_events enable row level security;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, delete on public.scan_events to authenticated;

create policy "profile owner read" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "profile owner insert" on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy "profile owner update" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check (id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin');

create policy "product owner or admin read" on public.products for select to authenticated
  using (owner_id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "product owner or admin insert" on public.products for insert to authenticated
  with check (owner_id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "product owner or admin update" on public.products for update to authenticated
  using (owner_id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin')
  with check (owner_id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "product owner or admin delete" on public.products for delete to authenticated
  using (owner_id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin');

create policy "scan owner or admin read" on public.scan_events for select to authenticated
  using (owner_id = (select auth.uid()) or (select auth.jwt()->'app_metadata'->>'role') = 'admin');
create policy "scan owner insert" on public.scan_events for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "admin delete scan" on public.scan_events for delete to authenticated
  using ((select auth.jwt()->'app_metadata'->>'role') = 'admin');

-- Optional first-admin bootstrap: replace the email and run in Supabase SQL
-- Editor as project owner, then sign out and back in:
-- update auth.users set raw_app_meta_data =
--   coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
-- where email = 'you@example.com';
