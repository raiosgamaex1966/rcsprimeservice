-- 1) Add soft-delete column on profiles
alter table public.profiles
  add column if not exists deactivated_at timestamptz;

create index if not exists idx_profiles_deactivated_at
  on public.profiles (deactivated_at)
  where deactivated_at is null;

-- 2) get_user_tenant: deactivated users resolve to NULL tenant (loses access via RLS)
create or replace function public.get_user_tenant(_user_id uuid)
returns uuid
language sql
stable
security definer
set search_path = public
as $$
  select tenant_id
  from public.profiles
  where id = _user_id
    and deactivated_at is null;
$$;

-- 3) is_global_admin: deactivated admins are no longer admins
create or replace function public.is_global_admin(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = _user_id
      and ur.role = 'admin'
      and ur.tenant_id is null
      and p.deactivated_at is null
  );
$$;