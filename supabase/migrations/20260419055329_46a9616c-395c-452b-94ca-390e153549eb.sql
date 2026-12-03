-- Track user acceptance of legal terms (Terms of Service + Privacy Policy)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS terms_accepted_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS terms_version text;

COMMENT ON COLUMN public.profiles.terms_accepted_at IS
  'When the user accepted the Terms of Service + Privacy Policy';
COMMENT ON COLUMN public.profiles.terms_version IS
  'Version string of the legal documents the user accepted';
