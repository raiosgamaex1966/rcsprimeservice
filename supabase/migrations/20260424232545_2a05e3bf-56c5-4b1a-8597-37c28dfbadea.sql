create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  user_id uuid not null,
  full_name text not null,
  cpf text not null,
  email text not null,
  phone text not null,
  birth_date date,
  cep text not null,
  state text not null,
  city text not null,
  neighborhood text not null,
  street text not null,
  number text not null,
  complement text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists customers_tenant_cpf_uidx on public.customers (tenant_id, cpf);
create index if not exists customers_tenant_idx on public.customers (tenant_id);
create index if not exists customers_user_idx on public.customers (user_id);

alter table public.customers enable row level security;

drop policy if exists customers_select_same_tenant on public.customers;
create policy customers_select_same_tenant on public.customers
  for select to authenticated
  using (tenant_id = public.get_user_tenant(auth.uid()) or public.is_global_admin(auth.uid()));

drop policy if exists customers_insert_same_tenant on public.customers;
create policy customers_insert_same_tenant on public.customers
  for insert to authenticated
  with check (tenant_id = public.get_user_tenant(auth.uid()) and user_id = auth.uid());

drop policy if exists customers_update_own_or_admin on public.customers;
create policy customers_update_own_or_admin on public.customers
  for update to authenticated
  using ((user_id = auth.uid() and tenant_id = public.get_user_tenant(auth.uid())) or public.is_global_admin(auth.uid()))
  with check ((user_id = auth.uid() and tenant_id = public.get_user_tenant(auth.uid())) or public.is_global_admin(auth.uid()));

drop policy if exists customers_delete_admin on public.customers;
create policy customers_delete_admin on public.customers
  for delete to authenticated
  using (public.is_global_admin(auth.uid()));

drop trigger if exists customers_set_updated_at on public.customers;
create trigger customers_set_updated_at before update on public.customers
  for each row execute function public.tg_set_updated_at();

insert into public.categories (slug, name, icon, sort_order)
values
  ('pedreiro', 'Pedreiro', 'hammer', 1),
  ('eletricista', 'Eletricista', 'zap', 2),
  ('encanador', 'Encanador', 'droplet', 3),
  ('pintor', 'Pintor', 'paint-bucket', 4)
on conflict (slug) do update set name = excluded.name, icon = excluded.icon, sort_order = excluded.sort_order, active = true;