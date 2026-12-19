-- 0001_extensions_helpers.sql
-- Ekstensi dasar dan trigger helper set_updated_at() untuk seluruh tabel Teaching OS.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
