begin;

-- Signup can issue a session without proving ownership of the email address.
drop function if exists public.claim_guest_order(text, uuid, text);
alter table public.affiliates add column if not exists user_id uuid references auth.users(id);
create unique index if not exists affiliates_user_id_idx on public.affiliates(user_id) where user_id is not null;

revoke all on public.affiliates, public.withdrawals from public, anon, authenticated;
grant select, insert, update on public.affiliates, public.withdrawals to service_role;
alter table public.affiliates enable row level security;
alter table public.withdrawals enable row level security;

create table if not exists public.cart_recommendations (
  source text primary key,
  title text not null check (char_length(title) between 3 and 120),
  detail text not null default '' check (char_length(detail) <= 240),
  category text,
  product_id text,
  active boolean not null default true,
  check ((category is null) <> (product_id is null))
);
alter table public.cart_recommendations enable row level security;
revoke all on public.cart_recommendations from public, anon, authenticated;
grant select, insert, update on public.cart_recommendations to service_role;

-- Publish a revision only. Prices are still loaded through the public catalog API.
create table if not exists public.store_catalog_revision (
  id integer primary key check (id = 1),
  changed_at timestamptz not null default clock_timestamp()
);
insert into public.store_catalog_revision (id) values (1) on conflict (id) do nothing;
alter table public.store_catalog_revision enable row level security;
revoke all on public.store_catalog_revision from public, anon, authenticated;
grant select on public.store_catalog_revision to anon, authenticated;
drop policy if exists read_store_catalog_revision on public.store_catalog_revision;
create policy read_store_catalog_revision on public.store_catalog_revision for select to anon, authenticated using (id = 1);

create or replace function public.signal_store_catalog_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.store_catalog_revision set changed_at = clock_timestamp() where id = 1;
  return null;
end;
$$;
revoke all on function public.signal_store_catalog_change() from public, anon, authenticated;
drop trigger if exists signal_store_catalog_change on public.products;
create trigger signal_store_catalog_change after insert or update or delete on public.products
  for each statement execute function public.signal_store_catalog_change();

do $$
begin
  if exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') and
    not exists (select 1 from pg_catalog.pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'store_catalog_revision') then
    alter publication supabase_realtime add table public.store_catalog_revision;
  end if;
end;
$$;

notify pgrst, 'reload schema';
commit;
