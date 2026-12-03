-- 1) Allow tenant_id to be NULL for global (platform-wide) admin roles
alter table public.user_roles
  alter column tenant_id drop not null;

-- Replace the unique constraint so NULL tenant_id is treated as a single bucket
alter table public.user_roles
  drop constraint if exists user_roles_user_id_tenant_id_role_key;

create unique index if not exists user_roles_unique_with_tenant
  on public.user_roles (user_id, tenant_id, role)
  where tenant_id is not null;

create unique index if not exists user_roles_unique_global
  on public.user_roles (user_id, role)
  where tenant_id is null;

-- 2) Helper: is the user a platform-wide admin?
create or replace function public.is_global_admin(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_roles
    where user_id = _user_id
      and role = 'admin'
      and tenant_id is null
  );
$$;

-- 3) Updated signup trigger: first ever user also becomes global admin.
--    Uses pg_advisory_xact_lock to serialize concurrent signups during the
--    "first user" check, eliminating any race condition.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tenant_id uuid;
  v_full_name text;
  v_user_count bigint;
begin
  v_full_name := coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1));

  -- Always: create tenant + profile + owner role for own tenant
  insert into public.tenants (name)
  values (coalesce(v_full_name, 'My workspace'))
  returning id into v_tenant_id;

  insert into public.profiles (id, tenant_id, full_name, email)
  values (new.id, v_tenant_id, v_full_name, new.email);

  insert into public.user_roles (user_id, tenant_id, role)
  values (new.id, v_tenant_id, 'owner');

  -- Atomic "first user becomes admin" check.
  -- Advisory lock with a constant key serializes this section across
  -- concurrent signups so only ONE user can ever pass the count == 1 check.
  perform pg_advisory_xact_lock(hashtext('first_admin_check'));

  select count(*) into v_user_count from public.profiles;

  if v_user_count = 1 then
    -- This is the very first user → grant global admin role
    insert into public.user_roles (user_id, tenant_id, role)
    values (new.id, null, 'admin')
    on conflict do nothing;
  end if;

  return new;
end;
$$;

-- 4) Defense-in-depth RLS: global admins can read everything
create policy "items_select_global_admin"
  on public.items for select
  to authenticated
  using (public.is_global_admin(auth.uid()));

create policy "profiles_select_global_admin"
  on public.profiles for select
  to authenticated
  using (public.is_global_admin(auth.uid()));

create policy "tenants_select_global_admin"
  on public.tenants for select
  to authenticated
  using (public.is_global_admin(auth.uid()));

create policy "user_roles_select_global_admin"
  on public.user_roles for select
  to authenticated
  using (public.is_global_admin(auth.uid()));