create type public.app_role as enum ('owner', 'admin', 'member');

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  full_name text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_tenant_idx on public.profiles(tenant_id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, tenant_id, role)
);
create index user_roles_user_idx on public.user_roles(user_id);

create table public.items (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  created_by uuid not null references auth.users(id),
  title text not null,
  description text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_tenant_created_idx on public.items(tenant_id, created_at desc);
create index items_status_idx on public.items(tenant_id, status);

create or replace function public.tg_set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger items_set_updated_at
  before update on public.items
  for each row execute function public.tg_set_updated_at();

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.tg_set_updated_at();

create or replace function public.get_user_tenant(_user_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id from public.profiles where id = _user_id;
$$;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id and role = _role
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_full_name text;
begin
  v_full_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1));

  insert into public.tenants (name)
  values (coalesce(v_full_name, 'My workspace'))
  returning id into v_tenant_id;

  insert into public.profiles (id, tenant_id, full_name, email)
  values (new.id, v_tenant_id, v_full_name, new.email);

  insert into public.user_roles (user_id, tenant_id, role)
  values (new.id, v_tenant_id, 'owner');

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.tenants    enable row level security;
alter table public.profiles   enable row level security;
alter table public.user_roles enable row level security;
alter table public.items      enable row level security;

create policy "tenants_select_own"
  on public.tenants for select
  to authenticated
  using (id = public.get_user_tenant(auth.uid()));

create policy "profiles_select_same_tenant"
  on public.profiles for select
  to authenticated
  using (tenant_id = public.get_user_tenant(auth.uid()));

create policy "profiles_update_own"
  on public.profiles for update
  to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy "user_roles_select_own"
  on public.user_roles for select
  to authenticated
  using (user_id = auth.uid());

create policy "items_select_same_tenant"
  on public.items for select
  to authenticated
  using (tenant_id = public.get_user_tenant(auth.uid()));

create policy "items_insert_same_tenant"
  on public.items for insert
  to authenticated
  with check (
    tenant_id = public.get_user_tenant(auth.uid())
    and created_by = auth.uid()
  );

create policy "items_update_same_tenant"
  on public.items for update
  to authenticated
  using (tenant_id = public.get_user_tenant(auth.uid()))
  with check (tenant_id = public.get_user_tenant(auth.uid()));

create policy "items_delete_same_tenant"
  on public.items for delete
  to authenticated
  using (tenant_id = public.get_user_tenant(auth.uid()));