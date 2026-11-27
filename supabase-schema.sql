create extension if not exists pgcrypto;

create table if not exists public.guides (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(trim(title)) > 0),
  category text not null check (category in ('electronics', 'kitchen', 'lifestyle')),
  summary text not null check (length(trim(summary)) > 0),
  amazon_url text not null check (amazon_url ~ '^https://'),
  sort_order integer not null default 10 check (sort_order >= 0),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(trim(title)) > 0),
  category text not null check (category in ('electronics', 'kitchen', 'lifestyle')),
  summary text not null check (length(trim(summary)) > 0),
  amazon_url text not null check (amazon_url ~ '^https://'),
  sort_order integer not null default 10 check (sort_order >= 0),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.site_admins (
  email text primary key check (email = lower(email))
);

alter table public.guides enable row level security;
alter table public.products enable row level security;
alter table public.site_admins enable row level security;

create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.site_admins
    where email = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  );
$$;

revoke all on function public.is_site_admin() from public;
grant execute on function public.is_site_admin() to anon, authenticated;

create or replace function public.set_guide_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_guides_updated_at on public.guides;
create trigger set_guides_updated_at
before update on public.guides
for each row execute function public.set_guide_updated_at();

drop trigger if exists set_products_updated_at on public.products;
create trigger set_products_updated_at
before update on public.products
for each row execute function public.set_guide_updated_at();

grant usage on schema public to anon, authenticated;
grant select on public.guides to anon, authenticated;
grant insert, update, delete on public.guides to authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;
revoke all on public.site_admins from anon, authenticated;

drop policy if exists "Anyone can read published guides" on public.guides;
create policy "Anyone can read published guides"
on public.guides for select
to anon, authenticated
using (is_published or (select public.is_site_admin()));

drop policy if exists "Site admins can insert guides" on public.guides;
create policy "Site admins can insert guides"
on public.guides for insert
to authenticated
with check ((select public.is_site_admin()));

drop policy if exists "Site admins can update guides" on public.guides;
create policy "Site admins can update guides"
on public.guides for update
to authenticated
using ((select public.is_site_admin()))
with check ((select public.is_site_admin()));

drop policy if exists "Site admins can delete guides" on public.guides;
create policy "Site admins can delete guides"
on public.guides for delete
to authenticated
using ((select public.is_site_admin()));

drop policy if exists "Anyone can read published products" on public.products;
create policy "Anyone can read published products"
on public.products for select
to anon, authenticated
using (is_published or (select public.is_site_admin()));

drop policy if exists "Site admins can insert products" on public.products;
create policy "Site admins can insert products"
on public.products for insert
to authenticated
with check ((select public.is_site_admin()));

drop policy if exists "Site admins can update products" on public.products;
create policy "Site admins can update products"
on public.products for update
to authenticated
using ((select public.is_site_admin()))
with check ((select public.is_site_admin()));

drop policy if exists "Site admins can delete products" on public.products;
create policy "Site admins can delete products"
on public.products for delete
to authenticated
using ((select public.is_site_admin()));

insert into public.guides (slug, title, category, summary, amazon_url, sort_order)
values
  ('air-fryer-everyday-cooking', 'Choosing an air fryer for your everyday cooking', 'kitchen', 'Compare the details that shape day-to-day use, from capacity and counter space to cleanup.', 'https://www.amazon.com/s?k=air+fryer&tag=YOUR_ASSOCIATE_TAG', 10),
  ('smart-plug-buying-guide', 'What to know before buying a smart plug', 'electronics', 'Check compatibility, connection type, and the features you will actually use.', 'https://www.amazon.com/s?k=smart+plugs&tag=YOUR_ASSOCIATE_TAG', 20),
  ('robot-vacuum-home-fit', 'Is a robot vacuum right for your home?', 'lifestyle', 'Think through floor types, thresholds, upkeep, and the layout of your space.', 'https://www.amazon.com/s?k=robot+vacuum&tag=YOUR_ASSOCIATE_TAG', 30),
  ('coffee-maker-routine', 'Finding a coffee maker that fits your routine', 'kitchen', 'From a quick single cup to a shared pot, start with how you like to make coffee.', 'https://www.amazon.com/s?k=coffee+maker&tag=YOUR_ASSOCIATE_TAG', 40),
  ('air-purifier-basics', 'Air purifier basics: size, filters, and upkeep', 'electronics', 'Understand room coverage and ongoing filter costs before narrowing down your options.', 'https://www.amazon.com/s?k=air+purifier&tag=YOUR_ASSOCIATE_TAG', 50),
  ('smart-lighting-start', 'Smart lighting: a simple place to start', 'lifestyle', 'Learn the difference between smart bulbs and switches, and what your setup needs.', 'https://www.amazon.com/s?k=smart+light+bulbs&tag=YOUR_ASSOCIATE_TAG', 60)
on conflict (slug) do nothing;
