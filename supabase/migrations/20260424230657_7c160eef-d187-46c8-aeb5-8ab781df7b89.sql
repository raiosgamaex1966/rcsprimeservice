-- ============================================================
-- 1. NEW ENUM for marketplace roles (additive — keep old enum working)
-- ============================================================
do $$ begin
  create type public.user_kind as enum ('admin', 'professional', 'client');
exception when duplicate_object then null; end $$;

-- Add 'kind' column to profiles to identify user type quickly
alter table public.profiles
  add column if not exists kind public.user_kind not null default 'client';

-- ============================================================
-- 2. CATEGORIES
-- ============================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  icon text,
  sort_order int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.categories enable row level security;

drop policy if exists categories_select_public on public.categories;
create policy categories_select_public on public.categories
  for select to anon, authenticated using (active = true);

drop policy if exists categories_admin_all on public.categories;
create policy categories_admin_all on public.categories
  for all to authenticated
  using (public.is_global_admin(auth.uid()))
  with check (public.is_global_admin(auth.uid()));

-- ============================================================
-- 3. PROFESSIONALS
-- ============================================================
create table if not exists public.professionals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  display_name text not null,
  headline text,
  bio text,
  category_id uuid references public.categories(id) on delete set null,
  city text,
  state text,
  whatsapp text,
  avatar_url text,
  years_experience int,
  is_featured boolean not null default false,
  is_online boolean not null default false,
  accepting_clients boolean not null default true,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_professionals_category on public.professionals(category_id);
create index if not exists idx_professionals_city on public.professionals(city);
create index if not exists idx_professionals_state on public.professionals(state);
create index if not exists idx_professionals_featured on public.professionals(is_featured) where is_featured;

alter table public.professionals enable row level security;

drop policy if exists professionals_select_public on public.professionals;
create policy professionals_select_public on public.professionals
  for select to anon, authenticated using (true);

drop policy if exists professionals_insert_own on public.professionals;
create policy professionals_insert_own on public.professionals
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists professionals_update_own on public.professionals;
create policy professionals_update_own on public.professionals
  for update to authenticated
  using (user_id = auth.uid() or public.is_global_admin(auth.uid()))
  with check (user_id = auth.uid() or public.is_global_admin(auth.uid()));

drop policy if exists professionals_delete_admin on public.professionals;
create policy professionals_delete_admin on public.professionals
  for delete to authenticated using (public.is_global_admin(auth.uid()));

drop trigger if exists trg_professionals_updated_at on public.professionals;
create trigger trg_professionals_updated_at
  before update on public.professionals
  for each row execute function public.tg_set_updated_at();

-- ============================================================
-- 4. SERVICE QUOTES (orçamentos)
-- ============================================================
create table if not exists public.service_quotes (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references public.professionals(id) on delete cascade,
  client_user_id uuid references auth.users(id) on delete set null,
  client_name text not null,
  client_email text,
  client_phone text,
  message text not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create index if not exists idx_quotes_professional on public.service_quotes(professional_id);
create index if not exists idx_quotes_client on public.service_quotes(client_user_id);

alter table public.service_quotes enable row level security;

drop policy if exists quotes_insert_anyone on public.service_quotes;
create policy quotes_insert_anyone on public.service_quotes
  for insert to anon, authenticated with check (true);

drop policy if exists quotes_select_involved on public.service_quotes;
create policy quotes_select_involved on public.service_quotes
  for select to authenticated using (
    client_user_id = auth.uid()
    or exists (
      select 1 from public.professionals p
      where p.id = service_quotes.professional_id and p.user_id = auth.uid()
    )
    or public.is_global_admin(auth.uid())
  );

drop policy if exists quotes_update_pro_or_admin on public.service_quotes;
create policy quotes_update_pro_or_admin on public.service_quotes
  for update to authenticated using (
    exists (
      select 1 from public.professionals p
      where p.id = service_quotes.professional_id and p.user_id = auth.uid()
    )
    or public.is_global_admin(auth.uid())
  ) with check (
    exists (
      select 1 from public.professionals p
      where p.id = service_quotes.professional_id and p.user_id = auth.uid()
    )
    or public.is_global_admin(auth.uid())
  );

-- ============================================================
-- 5. JOBS (vagas / oportunidades)
-- ============================================================
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  created_by uuid not null references auth.users(id) on delete cascade,
  title text not null,
  description text not null,
  category_id uuid references public.categories(id) on delete set null,
  city text,
  state text,
  job_type text not null default 'service',
  contact_whatsapp text,
  contact_email text,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_jobs_active on public.jobs(is_active) where is_active;
create index if not exists idx_jobs_category on public.jobs(category_id);
create index if not exists idx_jobs_city on public.jobs(city);

alter table public.jobs enable row level security;

drop policy if exists jobs_select_public on public.jobs;
create policy jobs_select_public on public.jobs
  for select to anon, authenticated using (is_active = true);

drop policy if exists jobs_select_own on public.jobs;
create policy jobs_select_own on public.jobs
  for select to authenticated using (created_by = auth.uid() or public.is_global_admin(auth.uid()));

drop policy if exists jobs_insert_authenticated on public.jobs;
create policy jobs_insert_authenticated on public.jobs
  for insert to authenticated with check (created_by = auth.uid());

drop policy if exists jobs_update_own_or_admin on public.jobs;
create policy jobs_update_own_or_admin on public.jobs
  for update to authenticated
  using (created_by = auth.uid() or public.is_global_admin(auth.uid()))
  with check (created_by = auth.uid() or public.is_global_admin(auth.uid()));

drop policy if exists jobs_delete_own_or_admin on public.jobs;
create policy jobs_delete_own_or_admin on public.jobs
  for delete to authenticated
  using (created_by = auth.uid() or public.is_global_admin(auth.uid()));

drop trigger if exists trg_jobs_updated_at on public.jobs;
create trigger trg_jobs_updated_at
  before update on public.jobs
  for each row execute function public.tg_set_updated_at();

-- ============================================================
-- 6. UPDATED handle_new_user — keep tenant for compat, set kind=client, first user = admin
-- ============================================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_tenant_id uuid;
  v_full_name text;
  v_user_count bigint;
  v_kind public.user_kind := 'client';
begin
  v_full_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1));

  -- Detect requested kind from signup metadata
  if (new.raw_user_meta_data->>'kind') in ('professional','client','admin') then
    v_kind := (new.raw_user_meta_data->>'kind')::public.user_kind;
  end if;

  insert into public.tenants (name)
  values (coalesce(v_full_name, 'Workspace'))
  returning id into v_tenant_id;

  insert into public.profiles (id, tenant_id, full_name, email, kind)
  values (new.id, v_tenant_id, v_full_name, new.email, v_kind);

  insert into public.user_roles (user_id, tenant_id, role)
  values (new.id, v_tenant_id, 'owner');

  perform pg_advisory_xact_lock(hashtext('first_admin_check'));
  select count(*) into v_user_count from public.profiles;

  if v_user_count = 1 then
    insert into public.user_roles (user_id, tenant_id, role)
    values (new.id, null, 'admin')
    on conflict do nothing;
    update public.profiles set kind = 'admin' where id = new.id;
  end if;

  -- If signed up as professional, auto-create empty professional row
  if v_kind = 'professional' then
    insert into public.professionals (user_id, display_name)
    values (new.id, coalesce(v_full_name, 'Profissional'))
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$function$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================
-- 7. Allow profile.kind update by user (without tripping the sensitive-fields trigger)
-- ============================================================
create or replace function public.profiles_block_sensitive_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.tenant_id is distinct from old.tenant_id then raise exception 'profiles.tenant_id is immutable from client' using errcode = '42501'; end if;
  if new.email is distinct from old.email then raise exception 'profiles.email can only be changed via server' using errcode = '42501'; end if;
  if new.deactivated_at is distinct from old.deactivated_at then raise exception 'profiles.deactivated_at can only be changed via server' using errcode = '42501'; end if;
  if new.deactivation_reason is distinct from old.deactivation_reason then raise exception 'profiles.deactivation_reason can only be changed via server' using errcode = '42501'; end if;
  if new.terms_accepted_at is distinct from old.terms_accepted_at then raise exception 'profiles.terms_accepted_at can only be changed via server' using errcode = '42501'; end if;
  if new.terms_version is distinct from old.terms_version then raise exception 'profiles.terms_version can only be changed via server' using errcode = '42501'; end if;
  if new.id is distinct from old.id then raise exception 'profiles.id is immutable' using errcode = '42501'; end if;
  return new;
end;
$function$;

-- ============================================================
-- 8. SEED categories
-- ============================================================
insert into public.categories (name, slug, icon, sort_order) values
  ('Marido de Aluguel', 'marido-de-aluguel', 'wrench', 1),
  ('Pedreiro', 'pedreiro', 'hammer', 2),
  ('Eletricista', 'eletricista', 'zap', 3),
  ('Encanador', 'encanador', 'droplet', 4),
  ('Pintor', 'pintor', 'paintbrush', 5),
  ('Marceneiro', 'marceneiro', 'axe', 6),
  ('Jardineiro', 'jardineiro', 'leaf', 7),
  ('Diarista', 'diarista', 'sparkles', 8),
  ('Construção Civil', 'construcao-civil', 'hard-hat', 9),
  ('Reformas', 'reformas', 'home', 10),
  ('Mudanças', 'mudancas', 'truck', 11),
  ('Técnico em Informática', 'tecnico-informatica', 'monitor', 12),
  ('Ar-Condicionado', 'ar-condicionado', 'wind', 13),
  ('Drywall', 'drywall', 'layers', 14),
  ('Serralheria', 'serralheria', 'square', 15),
  ('Vidraceiro', 'vidraceiro', 'square-stack', 16)
on conflict (slug) do nothing;