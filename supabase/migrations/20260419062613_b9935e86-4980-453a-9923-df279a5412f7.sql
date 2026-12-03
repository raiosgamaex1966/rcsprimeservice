-- 1) Branding columns on tenants
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS company_name text,
  ADD COLUMN IF NOT EXISTS primary_color text,
  ADD COLUMN IF NOT EXISTS logo_url text;

-- 2) Validation: HEX color + reasonable name length
ALTER TABLE public.tenants
  DROP CONSTRAINT IF EXISTS tenants_primary_color_hex_chk;
ALTER TABLE public.tenants
  ADD CONSTRAINT tenants_primary_color_hex_chk
  CHECK (primary_color IS NULL OR primary_color ~ '^#[0-9A-Fa-f]{6}$');

ALTER TABLE public.tenants
  DROP CONSTRAINT IF EXISTS tenants_company_name_len_chk;
ALTER TABLE public.tenants
  ADD CONSTRAINT tenants_company_name_len_chk
  CHECK (company_name IS NULL OR char_length(company_name) BETWEEN 1 AND 80);

-- 3) UPDATE policy: owner of the tenant OR global admin
DROP POLICY IF EXISTS tenants_update_owner_or_admin ON public.tenants;
CREATE POLICY tenants_update_owner_or_admin
  ON public.tenants
  FOR UPDATE
  TO authenticated
  USING (
    public.is_global_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = tenants.id
        AND ur.role = 'owner'
    )
  )
  WITH CHECK (
    public.is_global_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.user_roles ur
      WHERE ur.user_id = auth.uid()
        AND ur.tenant_id = tenants.id
        AND ur.role = 'owner'
    )
  );

-- 4) Public storage bucket for tenant logos
INSERT INTO storage.buckets (id, name, public)
VALUES ('tenant-logos', 'tenant-logos', true)
ON CONFLICT (id) DO NOTHING;

-- 5) RLS on storage.objects for the tenant-logos bucket.
-- Convention: path = {tenant_id}/{filename}
DROP POLICY IF EXISTS "Tenant logos públicos" ON storage.objects;
CREATE POLICY "Tenant logos públicos"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'tenant-logos');

DROP POLICY IF EXISTS "Owner envia logo do seu tenant" ON storage.objects;
CREATE POLICY "Owner envia logo do seu tenant"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'tenant-logos'
    AND (
      public.is_global_admin(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role = 'owner'
          AND ur.tenant_id::text = (storage.foldername(name))[1]
      )
    )
  );

DROP POLICY IF EXISTS "Owner atualiza logo do seu tenant" ON storage.objects;
CREATE POLICY "Owner atualiza logo do seu tenant"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'tenant-logos'
    AND (
      public.is_global_admin(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role = 'owner'
          AND ur.tenant_id::text = (storage.foldername(name))[1]
      )
    )
  )
  WITH CHECK (
    bucket_id = 'tenant-logos'
    AND (
      public.is_global_admin(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role = 'owner'
          AND ur.tenant_id::text = (storage.foldername(name))[1]
      )
    )
  );

DROP POLICY IF EXISTS "Owner deleta logo do seu tenant" ON storage.objects;
CREATE POLICY "Owner deleta logo do seu tenant"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'tenant-logos'
    AND (
      public.is_global_admin(auth.uid())
      OR EXISTS (
        SELECT 1 FROM public.user_roles ur
        WHERE ur.user_id = auth.uid()
          AND ur.role = 'owner'
          AND ur.tenant_id::text = (storage.foldername(name))[1]
      )
    )
  );