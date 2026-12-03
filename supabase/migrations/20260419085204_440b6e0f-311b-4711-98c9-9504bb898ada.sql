-- =========================================================================
-- #1 — Imutabilidade de campos sensíveis em profiles (bloqueia tenant hopping)
-- =========================================================================
create or replace function public.profiles_block_sensitive_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Quando a alteração vem do service-role (edge functions), auth.uid() é null
  -- e pulamos o check. Para usuários autenticados, bloqueamos qualquer mudança
  -- nos campos sensíveis abaixo.
  if auth.uid() is null then
    return new;
  end if;

  if new.tenant_id is distinct from old.tenant_id then
    raise exception 'profiles.tenant_id is immutable from client'
      using errcode = '42501';
  end if;
  if new.email is distinct from old.email then
    raise exception 'profiles.email can only be changed via server'
      using errcode = '42501';
  end if;
  if new.deactivated_at is distinct from old.deactivated_at then
    raise exception 'profiles.deactivated_at can only be changed via server'
      using errcode = '42501';
  end if;
  if new.deactivation_reason is distinct from old.deactivation_reason then
    raise exception 'profiles.deactivation_reason can only be changed via server'
      using errcode = '42501';
  end if;
  if new.terms_accepted_at is distinct from old.terms_accepted_at then
    raise exception 'profiles.terms_accepted_at can only be changed via server'
      using errcode = '42501';
  end if;
  if new.terms_version is distinct from old.terms_version then
    raise exception 'profiles.terms_version can only be changed via server'
      using errcode = '42501';
  end if;
  if new.id is distinct from old.id then
    raise exception 'profiles.id is immutable'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_block_sensitive_updates_tg on public.profiles;
create trigger profiles_block_sensitive_updates_tg
  before update on public.profiles
  for each row
  execute function public.profiles_block_sensitive_updates();

-- =========================================================================
-- #3 — Ownership de items (UPDATE/DELETE somente para autor, owner, admin global)
-- =========================================================================

-- Função auxiliar: o usuário é owner do tenant indicado?
create or replace function public.is_tenant_owner(_user_id uuid, _tenant_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and tenant_id = _tenant_id
      and role = 'owner'
  );
$$;

-- Substitui as políticas permissivas de UPDATE/DELETE em items.
drop policy if exists items_update_same_tenant on public.items;
drop policy if exists items_delete_same_tenant on public.items;

create policy items_update_owner_or_admin
on public.items
for update
to authenticated
using (
  tenant_id = public.get_user_tenant(auth.uid())
  and (
    created_by = auth.uid()
    or public.is_tenant_owner(auth.uid(), tenant_id)
    or public.is_global_admin(auth.uid())
  )
)
with check (
  tenant_id = public.get_user_tenant(auth.uid())
  and (
    created_by = auth.uid()
    or public.is_tenant_owner(auth.uid(), tenant_id)
    or public.is_global_admin(auth.uid())
  )
);

create policy items_delete_owner_or_admin
on public.items
for delete
to authenticated
using (
  tenant_id = public.get_user_tenant(auth.uid())
  and (
    created_by = auth.uid()
    or public.is_tenant_owner(auth.uid(), tenant_id)
    or public.is_global_admin(auth.uid())
  )
);