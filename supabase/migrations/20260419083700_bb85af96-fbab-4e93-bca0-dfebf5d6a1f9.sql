-- Restringir LIST (SELECT em storage.objects) para evitar enumeração mesmo em bucket público.
drop policy if exists "avatars_select_authenticated" on storage.objects;
create policy "avatars_select_own"
on storage.objects for select
to authenticated
using (
  bucket_id = 'avatars'
  and (storage.foldername(name))[1] = auth.uid()::text
);

drop policy if exists "tenant_logos_select_member" on storage.objects;
create policy "tenant_logos_select_member"
on storage.objects for select
to authenticated
using (
  bucket_id = 'tenant-logos'
  and (storage.foldername(name))[1] = public.get_user_tenant(auth.uid())::text
);