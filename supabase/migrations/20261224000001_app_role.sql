-- Osobny użytkownik bazy dla aplikacji: tylko dane w schemacie public, bez zmian struktury.
-- Hasło i prawo logowania nadaje się poza repozytorium:
--   alter role mozn_app login password '...';
create role mozn_app nologin;
grant usage on schema public to mozn_app;
grant select, insert, update, delete on all tables in schema public to mozn_app;
grant usage, select, update on all sequences in schema public to mozn_app;

do $$
declare
  t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('create policy mozn_app_all on public.%I for all to mozn_app using (true) with check (true)', t);
  end loop;
  -- Publiczne role Supabase nie dostają nawet uprawnień do tabel (w lokalnej bazie ich nie ma).
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on all tables in schema public from anon, authenticated;
    revoke all on all sequences in schema public from anon, authenticated;
  end if;
end $$;

-- Listę adminów aplikacja tylko czyta.
revoke insert, update, delete on admins from mozn_app;
