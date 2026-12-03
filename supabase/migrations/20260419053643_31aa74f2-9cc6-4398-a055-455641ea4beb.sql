alter table public.profiles
  add column if not exists deactivation_reason text;

alter table public.profiles
  add constraint profiles_deactivation_reason_length
  check (deactivation_reason is null or char_length(deactivation_reason) <= 500);