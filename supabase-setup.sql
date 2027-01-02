-- Run once: Supabase Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Safe to run again. It refreshes the public menu snapshot to match the site.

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

-- Public menu snapshot. This is an upsert so rerunning the setup replaces
-- the live menu with the same cards shown in index.html.
insert into public.homebaker_menu (id, items, updated_at)
values (
  1,
  '[
    {"category":"cakes","title":"Chocolate Cake","description":"Moist chocolate sponge layered with smooth chocolate cream for true cocoa lovers.","price":"₹450 / ½ kg"},
    {"category":"cakes","title":"Strawberry Cake","description":"Delicate vanilla sponge with strawberry filling and a light, creamy finish.","price":"₹400 / ½ kg"},
    {"category":"cakes","title":"Vanilla Cake","description":"Fluffy vanilla sponge paired with silky vanilla cream and a timeless flavour.","price":"₹350 / ½ kg"},
    {"category":"cakes","title":"Black Forest","description":"Chocolate sponge, cherry filling and whipped cream in a classic celebration cake.","price":"₹550 / ½ kg"},
    {"category":"cakes","title":"Butterscotch","description":"Light sponge, caramel cream and crunchy butterscotch pieces in every bite.","price":"₹700 / ½ kg"},
    {"category":"cakes","title":"Gulab Jamun Cake","description":"A fusion of soft cake, fragrant cardamom, creamy layers and gulab jamun pieces.","price":"₹750 / ½ kg"},
    {"category":"bento-cakes","title":"Vanilla Bento Cake","description":"Vanilla bento cake with custom decoration.","price":"₹400"},
    {"category":"bento-cakes","title":"Chocolate Bento Cake","description":"Chocolate bento cake with custom decoration.","price":"₹400"},
    {"category":"bento-cakes","title":"Black Forest Bento Cake","description":"Black Forest bento cake with custom decoration.","price":"₹450"},
    {"category":"brownies","title":"Fudgy Brownies","description":"Rich, fudgy chocolate brownies.","price":"₹50 / piece"},
    {"category":"brownies","title":"Brookies","description":"A delicious brownie-cookie blend.","price":"₹600 / ½ kg"},
    {"category":"brownies","title":"Fudgy Brownie","description":"Rich, fudgy chocolate brownie.","price":"₹550"},
    {"category":"brownies","title":"Double Chocolate Brownie","description":"Chocolate brownie with an extra chocolatey finish.","price":"₹600"},
    {"category":"brownies","title":"Triple Chocolate Brownie","description":"A triple chocolate treat for serious chocolate lovers.","price":"₹650"},
    {"category":"brownies","title":"Nutella Brownie","description":"Fudgy brownie finished with Nutella.","price":"₹700"},
    {"category":"brownies","title":"Biscoff Brownie","description":"Rich brownie topped with Biscoff flavour.","price":"₹700"},
    {"category":"desserts","title":"Cupcakes — Without Icing","description":"Soft, freshly baked cupcakes without icing.","price":"₹90"},
    {"category":"desserts","title":"Cupcakes — With Icing","description":"Soft cupcakes finished with creamy icing.","price":"₹120"},
    {"category":"cookies","title":"Single-Serve Cookie","description":"One freshly baked 100g cookie.","price":"₹150 / 100g"},
    {"category":"cookies","title":"Cookies — 250g","description":"Five 50g cookies, perfect for sharing.","price":"₹300 / 250g"},
    {"category":"cookies","title":"Cookies — 500g","description":"Ten 50g cookies for a bigger treat.","price":"₹550 / 500g"}
  ]'::jsonb,
  now()
)
on conflict (id) do update
set items = excluded.items,
    updated_at = excluded.updated_at;

-- Replace the public gallery images while preserving reviews and contact data.
insert into public.homebaker_content (id, content, updated_at)
values (
  1,
  jsonb_build_object(
    'gallery',
    jsonb_build_object(
      'eyebrow', 'A Glimpse of Our Bakes',
      'title', 'Gallery',
      'description', 'A small collection of sweet moments.',
      'images', '[
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/IMG-20261203-WA0010(1).jpg","alt":"Cake gallery image 1"},
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/Screenshot_20270102_210424_Instagram.jpg","alt":"Cake gallery image 2"},
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/IMG-20250527-WA0029.jpg","alt":"Cake gallery image 3"},
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/Screenshot_20270102_210357_Instagram.jpg","alt":"Cake gallery image 4"},
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/IMG-20261203-WA0011.jpg","alt":"Cake gallery image 5"},
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/IMG-20250527-WA0025.jpg","alt":"Cake gallery image 6"},
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/IMG-20261231-WA0013.jpg","alt":"Cake gallery image 7"},
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/IMG-20261022-WA0012.jpg","alt":"Cake gallery image 8"},
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/IMG-20260918-WA0006.jpg","alt":"Cake gallery image 9"},
        {"image":"https://hqgvvihekvrrwddxguie.supabase.co/storage/v1/object/public/cake/Cakesimg/IMG-20261019-WA0011.jpg","alt":"Cake gallery image 10"}
      ]'::jsonb
    )
  ),
  now()
)
on conflict (id) do update
set content = jsonb_set(
      public.homebaker_content.content,
      '{gallery,images}',
      excluded.content -> 'gallery' -> 'images',
      true
    ),
    updated_at = excluded.updated_at;
