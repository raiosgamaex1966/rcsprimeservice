-- 1) Privatizar buckets que estavam públicos
update storage.buckets set public = false where id in ('avatars', 'tenant-logos');

-- 2) Garantir policies de SELECT para que arquivos continuem acessíveis a usuários autenticados
-- avatars: leitura por usuário autenticado (apenas usuários logados podem visualizar avatares)
drop policy if exists "avatars_select_authenticated" on storage.objects;
create policy "avatars_select_authenticated"
on storage.objects for select
to authenticated
using (bucket_id = 'avatars');

-- avatars: upload do próprio (pasta = userId)
drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "avatars_update_own" on storage.objects;
create policy "avatars_update_own"
on storage.objects for update
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "avatars_delete_own" on storage.objects;
create policy "avatars_delete_own"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

-- tenant-logos: leitura por membros do mesmo tenant (pasta = tenantId)
drop policy if exists "tenant_logos_select_member" on storage.objects;
create policy "tenant_logos_select_member"
on storage.objects for select
to authenticated
using (
  bucket_id = 'tenant-logos'
  and (storage.foldername(name))[1] = public.get_user_tenant(auth.uid())::text
);

-- tenant-logos: upload/update/delete somente owner/admin do tenant
drop policy if exists "tenant_logos_write_owner" on storage.objects;
create policy "tenant_logos_write_owner"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'tenant-logos'
  and (storage.foldername(name))[1] = public.get_user_tenant(auth.uid())::text
  and (
    public.is_global_admin(auth.uid())
    or exists (
      select 1 from public.user_roles ur
      where ur.user_id = auth.uid()
        and ur.tenant_id::text = (storage.foldername(name))[1]
        and ur.role = 'owner'
    )
  )
);

drop policy if exists "tenant_logos_update_owner" on storage.objects;
create policy "tenant_logos_update_owner"
on storage.objects for update
to authenticated
using (
  bucket_id = 'tenant-logos'
  and (
    public.is_global_admin(auth.uid())
    or exists (
      select 1 from public.user_roles ur
      where ur.user_id = auth.uid()
        and ur.tenant_id::text = (storage.foldername(name))[1]
        and ur.role = 'owner'
    )
  )
);

drop policy if exists "tenant_logos_delete_owner" on storage.objects;
create policy "tenant_logos_delete_owner"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'tenant-logos'
  and (
    public.is_global_admin(auth.uid())
    or exists (
      select 1 from public.user_roles ur
      where ur.user_id = auth.uid()
        and ur.tenant_id::text = (storage.foldername(name))[1]
        and ur.role = 'owner'
    )
  )
);

-- 3) Restringir SELECT na tabela profiles: cada usuário só vê seu próprio perfil
-- (admins globais continuam vendo tudo via outra policy já existente)
drop policy if exists "profiles_select_same_tenant" on public.profiles;
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using (id = auth.uid());

-- 4) Bloquear INSERT direto via cliente em profiles (criação só via trigger handle_new_user)
drop policy if exists "profiles_no_client_insert" on public.profiles;
create policy "profiles_no_client_insert"
on public.profiles for insert
to authenticated
with check (false);

-- 5) Bloquear DELETE direto via cliente em profiles
drop policy if exists "profiles_no_client_delete" on public.profiles;
create policy "profiles_no_client_delete"
on public.profiles for delete
to authenticated
using (false);