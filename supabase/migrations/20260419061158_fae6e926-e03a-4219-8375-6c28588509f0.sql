-- 1) Adicionar coluna avatar_url ao perfil
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS avatar_url text;

-- 2) Criar bucket público "avatars" (idempotente)
INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- 3) RLS no storage.objects para o bucket "avatars"
-- Convenção de path: <user_id>/<filename>  → o primeiro segmento da pasta é o dono.

-- Leitura pública (bucket é público — qualquer um pode ler avatares)
DROP POLICY IF EXISTS "Avatars são publicamente legíveis" ON storage.objects;
CREATE POLICY "Avatars são publicamente legíveis"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

-- Usuário autenticado só pode enviar/atualizar/deletar arquivos dentro da pasta com o seu próprio user_id
DROP POLICY IF EXISTS "Usuário envia seu próprio avatar" ON storage.objects;
CREATE POLICY "Usuário envia seu próprio avatar"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Usuário atualiza seu próprio avatar" ON storage.objects;
CREATE POLICY "Usuário atualiza seu próprio avatar"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

DROP POLICY IF EXISTS "Usuário deleta seu próprio avatar" ON storage.objects;
CREATE POLICY "Usuário deleta seu próprio avatar"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );