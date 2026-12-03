-- Global system settings (singleton row) + audit log of changes.
-- Only global admins can read/write settings; the signup gate reads the
-- flag through a SECURITY DEFINER function so unauthenticated visitors
-- can still check whether registration is open.

create table if not exists public.app_settings (
  id boolean primary key default true,
  allow_registration boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid,
  constraint app_settings_singleton check (id = true)
);

-- Seed the singleton row (idempotent).
insert into public.app_settings (id, allow_registration)
values (true, true)
on conflict (id) do nothing;

alter table public.app_settings enable row level security;

-- Only global admins may read or modify settings directly.
drop policy if exists "app_settings_select_admin" on public.app_settings;
create policy "app_settings_select_admin"
  on public.app_settings for select
  to authenticated
  using (public.is_global_admin(auth.uid()));

drop policy if exists "app_settings_update_admin" on public.app_settings;
create policy "app_settings_update_admin"
  on public.app_settings for update
  to authenticated
  using (public.is_global_admin(auth.uid()))
  with check (public.is_global_admin(auth.uid()));

-- Audit log of every settings change.
create table if not exists public.app_settings_audit (
  id uuid primary key default gen_random_uuid(),
  changed_by uuid,
  changed_at timestamptz not null default now(),
  field text not null,
  old_value jsonb,
  new_value jsonb,
  reason text
);

alter table public.app_settings_audit enable row level security;

drop policy if exists "app_settings_audit_select_admin" on public.app_settings_audit;
create policy "app_settings_audit_select_admin"
  on public.app_settings_audit for select
  to authenticated
  using (public.is_global_admin(auth.uid()));

-- No insert/update/delete policies — only the SECURITY DEFINER function below
-- writes audit rows. Direct writes are denied by RLS.

-- Public read of just the registration flag (used by the signup form before
-- the user is authenticated). SECURITY DEFINER bypasses RLS but exposes
-- only the single boolean — never the full settings row.
create or replace function public.is_registration_open()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (select allow_registration from public.app_settings where id = true),
    true
  );
$$;

grant execute on function public.is_registration_open() to anon, authenticated;

-- Admin-only mutator that updates the flag and writes an audit row in one
-- transaction. Rejects callers that aren't global admins so the function
-- is safe to expose to authenticated users.
create or replace function public.set_allow_registration(
  _allow boolean,
  _reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_old boolean;
begin
  if v_caller is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  if not public.is_global_admin(v_caller) then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select allow_registration into v_old from public.app_settings where id = true;

  update public.app_settings
     set allow_registration = _allow,
         updated_at = now(),
         updated_by = v_caller
   where id = true;

  insert into public.app_settings_audit (changed_by, field, old_value, new_value, reason)
  values (
    v_caller,
    'allow_registration',
    to_jsonb(v_old),
    to_jsonb(_allow),
    nullif(trim(_reason), '')
  );

  return _allow;
end;
$$;

grant execute on function public.set_allow_registration(boolean, text) to authenticated;