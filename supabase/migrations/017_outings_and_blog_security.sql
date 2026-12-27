-- ============================================================
-- Blog-personal: taula d'outings (salides) + tancament del forat
-- de seguretat del blog d'articles existent.
--
-- IMPORTANT: executar manualment al SQL Editor de Supabase.
-- No toca cap dada existent (articles, blog_categories, grup_excursions...),
-- només esquema nou i polítiques RLS.
--
-- Admin únic autoritzat a escriure: fe3c1ff7-a818-4df3-bc51-f7e1810a7f55
-- ============================================================

-- ------------------------------------------------------------
-- 0. Helper: comprova si l'usuari actual és l'admin del blog
-- (un sol punt per canviar l'UID en el futur si cal)
-- ------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql stable
as $$
  select auth.uid() = 'fe3c1ff7-a818-4df3-bc51-f7e1810a7f55'::uuid;
$$;


-- ------------------------------------------------------------
-- 1. OUTINGS — salides del Blog-personal (2027: senderisme, passeigs, BTT)
-- ------------------------------------------------------------
create table if not exists public.outings (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  slug              text unique not null,
  outing_date       date not null,
  activity          text not null,           -- senderisme | passeig | btt
  distance_km       numeric(6,2),
  elevation_gain    integer,
  zone              text,
  beyond_emporda    boolean not null default false,  -- secció "Més enllà de l'Empordà"
  wikiloc_url       text,
  body              text,                    -- crònica en HTML (es neteja amb DOMPurify en mostrar-se)
  cover_url         text,
  published         boolean not null default false,
  published_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists outings_published_date_idx on public.outings(published, outing_date desc);
create index if not exists outings_zone_idx on public.outings(zone);
create index if not exists outings_activity_idx on public.outings(activity);

create table if not exists public.outing_photos (
  id          uuid primary key default gen_random_uuid(),
  outing_id   uuid not null references public.outings(id) on delete cascade,
  url         text not null,
  path        text not null,          -- ruta dins el bucket "blog", per poder esborrar-la
  item_order  integer not null default 0,
  created_at  timestamptz not null default now()
);

create index if not exists outing_photos_outing_id_idx on public.outing_photos(outing_id);

alter table public.outings       enable row level security;
alter table public.outing_photos enable row level security;

-- OUTINGS: lectura pública si está publicada; l'admin ho veu tot (esborranys inclosos)
create policy "outings: lectura pública"
  on public.outings for select
  using (published = true);

create policy "outings: lectura admin"
  on public.outings for select
  using (public.is_admin());

create policy "outings: insert admin"
  on public.outings for insert
  with check (public.is_admin());

create policy "outings: update admin"
  on public.outings for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "outings: delete admin"
  on public.outings for delete
  using (public.is_admin());

-- OUTING_PHOTOS: visibles si la sortida pare és visible (pública o admin)
create policy "outing_photos: lectura"
  on public.outing_photos for select
  using (
    exists (
      select 1 from public.outings o
      where o.id = outing_id and (o.published = true or public.is_admin())
    )
  );

create policy "outing_photos: insert admin"
  on public.outing_photos for insert
  with check (public.is_admin());

create policy "outing_photos: update admin"
  on public.outing_photos for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "outing_photos: delete admin"
  on public.outing_photos for delete
  using (public.is_admin());


-- ------------------------------------------------------------
-- 2. TANCAR EL FORAT DEL BLOG D'ARTICLES EXISTENT
--
-- Les polítiques actuals de `articles` i `blog_categories` (creades
-- manualment / a la migració 016) donen escriptura a QUALSEVOL usuari
-- "authenticated" — i el registre és públic des de /login. Les
-- restringim a l'admin, igual que outings.
-- ------------------------------------------------------------

-- articles: noms segons SPEC.md ("public read published", "auth manage")
drop policy if exists "auth manage" on public.articles;
drop policy if exists "public read published" on public.articles;

create policy "articles: lectura pública"
  on public.articles for select
  using (published = true);

create policy "articles: lectura admin"
  on public.articles for select
  using (public.is_admin());

create policy "articles: insert admin"
  on public.articles for insert
  with check (public.is_admin());

create policy "articles: update admin"
  on public.articles for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "articles: delete admin"
  on public.articles for delete
  using (public.is_admin());

-- blog_categories: noms segons migració 016 (es manté la lectura pública tal qual)
drop policy if exists "blog_categories_insert_authenticated" on public.blog_categories;
drop policy if exists "blog_categories_update_authenticated" on public.blog_categories;
drop policy if exists "blog_categories_delete_authenticated" on public.blog_categories;

create policy "blog_categories_insert_admin"
  on public.blog_categories for insert
  with check (public.is_admin());

create policy "blog_categories_update_admin"
  on public.blog_categories for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "blog_categories_delete_admin"
  on public.blog_categories for delete
  using (public.is_admin());


-- ------------------------------------------------------------
-- 3. STORAGE — bucket "blog" (es reutilitza per a les fotos d'outings)
-- ------------------------------------------------------------
-- Noms exactes de les polítiques existents (vistes al Dashboard):
-- "blog upload (auth)" INSERT, "blog update (auth)" UPDATE,
-- "blog delete (auth)" DELETE — totes aplicades a "authenticated" sense
-- restricció d'usuari. "blog read (public)" (SELECT) es manté igual.

drop policy if exists "blog upload (auth)" on storage.objects;
drop policy if exists "blog update (auth)" on storage.objects;
drop policy if exists "blog delete (auth)" on storage.objects;

create policy "blog upload (admin)"
  on storage.objects for insert
  with check (bucket_id = 'blog' and public.is_admin());

create policy "blog update (admin)"
  on storage.objects for update
  using (bucket_id = 'blog' and public.is_admin())
  with check (bucket_id = 'blog' and public.is_admin());

create policy "blog delete (admin)"
  on storage.objects for delete
  using (bucket_id = 'blog' and public.is_admin());

-- "blog read (public)" no es toca: la lectura segueix sent pública.
