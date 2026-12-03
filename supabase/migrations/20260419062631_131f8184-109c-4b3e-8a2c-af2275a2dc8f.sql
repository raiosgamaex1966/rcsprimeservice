-- Replace broad public SELECT with a restricted SELECT (listing).
-- Public CDN reads via the public URL keep working — they don't go through this policy.
DROP POLICY IF EXISTS "Tenant logos públicos" ON storage.objects;

CREATE POLICY "Tenant logos: lista por workspace"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'tenant-logos'
    AND (
      public.is_global_admin(auth.uid())
      OR (storage.foldername(name))[1] = public.get_user_tenant(auth.uid())::text
    )
  );