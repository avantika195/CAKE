-- Run once: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again. It keeps any menu you have already saved.

create table if not exists public.homebaker_menu (
  id         integer primary key,
  items      jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.homebaker_menu enable row level security;

-- Remove any older, more open rules on this table
do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'homebaker_menu'
  loop
    execute format('drop policy %I on public.homebaker_menu', p.policyname);
  end loop;
end $$;

revoke all on public.homebaker_menu from anon, authenticated;
grant select on public.homebaker_menu to anon, authenticated;
grant insert, update on public.homebaker_menu to authenticated;

-- Everyone can read the menu
create policy "Anyone can read the menu"
  on public.homebaker_menu for select
  to anon, authenticated
  using (true);

-- Only the admin can change it
create policy "Admin can add the menu"
  on public.homebaker_menu for insert
  to authenticated
  with check ((auth.jwt() ->> 'email') = 'admin@mrshomebaker.local');

create policy "Admin can update the menu"
  on public.homebaker_menu for update
  to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@mrshomebaker.local')
  with check ((auth.jwt() ->> 'email') = 'admin@mrshomebaker.local');

-- Public site content: gallery, reviews, and all Contact section fields
create table if not exists public.homebaker_content (
  id         integer primary key,
  content    jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.homebaker_content enable row level security;

-- Keep this setup safe to rerun if policies already exist.
do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'homebaker_content'
  loop
    execute format('drop policy %I on public.homebaker_content', p.policyname);
  end loop;
end $$;

revoke all on public.homebaker_content from anon, authenticated;
grant select on public.homebaker_content to anon, authenticated;
grant insert, update on public.homebaker_content to authenticated;

create policy "Anyone can read site content"
  on public.homebaker_content for select
  to anon, authenticated
  using (true);

create policy "Admin can add site content"
  on public.homebaker_content for insert
  to authenticated
  with check ((auth.jwt() ->> 'email') = 'admin@mrshomebaker.local');

create policy "Admin can update site content"
  on public.homebaker_content for update
  to authenticated
  using ((auth.jwt() ->> 'email') = 'admin@mrshomebaker.local')
  with check ((auth.jwt() ->> 'email') = 'admin@mrshomebaker.local');

-- Live updates for open pages
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = 'homebaker_menu') then
    alter publication supabase_realtime add table public.homebaker_menu;
  end if;
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime'
                   and schemaname = 'public' and tablename = 'homebaker_content') then
    alter publication supabase_realtime add table public.homebaker_content;
  end if;
end $$;
