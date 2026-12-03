drop policy if exists quotes_insert_anyone on public.service_quotes;
create policy quotes_insert_validated on public.service_quotes
  for insert to anon, authenticated
  with check (
    length(trim(client_name)) between 2 and 120
    and length(trim(message)) between 5 and 2000
    and exists (select 1 from public.professionals p where p.id = professional_id)
  );