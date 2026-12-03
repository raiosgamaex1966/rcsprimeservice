-- Trocar o SELECT público amplo (que permite listar) por um SELECT restrito ao dono.
-- Como o bucket é "public = true", a leitura por URL pública (CDN) continua
-- funcionando independentemente desta policy — esta policy controla apenas a
-- API SQL/list de storage.objects.
DROP POLICY IF EXISTS "Avatars são publicamente legíveis" ON storage.objects;

CREATE POLICY "Dono lista seus próprios avatares"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );