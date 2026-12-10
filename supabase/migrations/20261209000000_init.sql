-- Composite FKs enforce tenant isolation: every child row must belong to the same user_id as its partner.

create table public.partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  favorite_dish text,
  favorite_flowers text,
  notes text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

alter table public.partners enable row level security;

create policy partners_select_authenticated on public.partners
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy partners_insert_authenticated on public.partners
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy partners_update_authenticated on public.partners
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy partners_delete_authenticated on public.partners
  for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.important_dates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('birthday','anniversary','custom')),
  label text not null,
  date date not null,
  constraint fk_important_dates_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_important_dates_user_partner on public.important_dates (user_id, partner_id);

alter table public.important_dates enable row level security;

create policy important_dates_select_authenticated on public.important_dates
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy important_dates_insert_authenticated on public.important_dates
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy important_dates_update_authenticated on public.important_dates
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy important_dates_delete_authenticated on public.important_dates
  for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  title text not null,
  note text,
  url text,
  price numeric(10,2),
  purchased boolean not null default false,
  starred boolean not null default false, -- pinned by the user: shown first in the highlights
  constraint fk_wishlist_items_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_wishlist_items_user_partner on public.wishlist_items (user_id, partner_id);

alter table public.wishlist_items enable row level security;

create policy wishlist_items_select_authenticated on public.wishlist_items
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy wishlist_items_insert_authenticated on public.wishlist_items
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy wishlist_items_update_authenticated on public.wishlist_items
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy wishlist_items_delete_authenticated on public.wishlist_items
  for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.places (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  name text not null,
  note text,
  url text,
  visited_at date,
  unique (id, user_id),
  constraint fk_places_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_places_user_partner on public.places (user_id, partner_id);

alter table public.places enable row level security;

create policy places_select_authenticated on public.places
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy places_insert_authenticated on public.places
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy places_update_authenticated on public.places
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy places_delete_authenticated on public.places
  for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.people (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  name text not null,
  relation text,
  notes text,
  birthday date,
  constraint fk_people_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_people_user_partner on public.people (user_id, partner_id);

alter table public.people enable row level security;

create policy people_select_authenticated on public.people
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy people_insert_authenticated on public.people
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy people_update_authenticated on public.people
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy people_delete_authenticated on public.people
  for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.date_nights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  place_id uuid,
  title text not null,
  happened_on date not null,
  notes text,
  constraint fk_date_nights_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade,
  -- set null only on place_id: user_id is NOT NULL and shared with the partner FK
  constraint fk_date_nights_place
    foreign key (place_id, user_id)
    references public.places (id, user_id)
    on delete set null (place_id)
);

create index idx_date_nights_user_partner on public.date_nights (user_id, partner_id);

alter table public.date_nights enable row level security;

create policy date_nights_select_authenticated on public.date_nights
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy date_nights_insert_authenticated on public.date_nights
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy date_nights_update_authenticated on public.date_nights
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy date_nights_delete_authenticated on public.date_nights
  for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.flower_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  sent_on date not null,
  note text,
  next_due_on date not null,
  constraint fk_flower_logs_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_flower_logs_user_partner on public.flower_logs (user_id, partner_id);

alter table public.flower_logs enable row level security;

create policy flower_logs_select_authenticated on public.flower_logs
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy flower_logs_insert_authenticated on public.flower_logs
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy flower_logs_update_authenticated on public.flower_logs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy flower_logs_delete_authenticated on public.flower_logs
  for delete to authenticated
  using (user_id = (select auth.uid()));

create table public.apologies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  situation text not null,
  suggestion text not null,
  constraint fk_apologies_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_apologies_user_partner on public.apologies (user_id, partner_id);

alter table public.apologies enable row level security;

create policy apologies_select_authenticated on public.apologies
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy apologies_insert_authenticated on public.apologies
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy apologies_update_authenticated on public.apologies
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy apologies_delete_authenticated on public.apologies
  for delete to authenticated
  using (user_id = (select auth.uid()));
