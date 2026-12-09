-- Novità inbox: one persistent place for imported suggestions and server connector metadata.
-- evidence is a short quote kept only while status = 'pending'; the client clears it on accept/dismiss.
create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('preference','wish','date','person','place')),
  payload jsonb not null,
  evidence text,
  source text not null check (source in ('import','telegram','whatsapp','quick')),
  status text not null default 'pending' check (status in ('pending','accepted','dismissed')),
  key text not null,
  unique (partner_id, key),
  constraint fk_suggestions_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_suggestions_user_partner on public.suggestions (user_id, partner_id);

alter table public.suggestions enable row level security;

create policy suggestions_select_authenticated on public.suggestions
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy suggestions_insert_authenticated on public.suggestions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy suggestions_update_authenticated on public.suggestions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy suggestions_delete_authenticated on public.suggestions
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- chat_links are read-only for the client: server connectors use the service role to write them.
create table public.chat_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  source text not null check (source in ('telegram','whatsapp')),
  chat_ref text not null,
  chat_label text,
  cursor text,
  last_run_at timestamptz,
  last_status text,
  unique (partner_id, source),
  constraint fk_chat_links_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_chat_links_user_partner on public.chat_links (user_id, partner_id);

alter table public.chat_links enable row level security;

create policy chat_links_select_authenticated on public.chat_links
  for select to authenticated
  using (user_id = (select auth.uid()));

-- connector_sessions stores encrypted OAuth tokens, readable and writable only by the
-- server via the service role. Therefore RLS is enabled but no policies are created.
create table public.connector_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source text not null check (source in ('telegram','whatsapp')),
  ciphertext text not null,
  iv text not null,
  updated_at timestamptz not null default now(),
  unique (user_id, source)
);

alter table public.connector_sessions enable row level security;
-- Novità inbox: one persistent place for imported suggestions and server connector metadata.
-- evidence is a short quote kept only while status = 'pending'; the client clears it on accept/dismiss.
create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('preference','wish','date','person','place')),
  payload jsonb not null,
  evidence text,
  source text not null check (source in ('import','telegram','whatsapp','quick')),
  status text not null default 'pending' check (status in ('pending','accepted','dismissed')),
  key text not null,
  unique (partner_id, key),
  constraint fk_suggestions_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_suggestions_user_partner on public.suggestions (user_id, partner_id);

alter table public.suggestions enable row level security;

create policy suggestions_select_authenticated on public.suggestions
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy suggestions_insert_authenticated on public.suggestions
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy suggestions_update_authenticated on public.suggestions
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy suggestions_delete_authenticated on public.suggestions
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- chat_links are read-only for the client: server connectors use the service role to write them.
create table public.chat_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  partner_id uuid not null,
  created_at timestamptz not null default now(),
  source text not null check (source in ('telegram','whatsapp')),
  chat_ref text not null,
  chat_label text,
  cursor text,
  last_run_at timestamptz,
  last_status text,
  unique (partner_id, source),
  constraint fk_chat_links_partner
    foreign key (partner_id, user_id)
    references public.partners (id, user_id)
    on delete cascade
);

create index idx_chat_links_user_partner on public.chat_links (user_id, partner_id);

alter table public.chat_links enable row level security;

create policy chat_links_select_authenticated on public.chat_links
  for select to authenticated
  using (user_id = (select auth.uid()));

-- connector_sessions stores encrypted OAuth tokens, readable and writable only by the
-- server via the service role. Therefore RLS is enabled but no policies are created.
create table public.connector_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  source text not null check (source in ('telegram','whatsapp')),
  ciphertext text not null,
  iv text not null,
  updated_at timestamptz not null default now(),
  unique (user_id, source)
);

alter table public.connector_sessions enable row level security;
