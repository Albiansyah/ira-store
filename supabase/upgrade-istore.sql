-- Upgrade iStore.com dari skema toko yang sudah ada.
-- Jalankan satu kali melalui SQL Editor project Supabase yang dipakai iStore.com.
-- Sumber: empat migrasi di supabase/migrations. Script ini tidak mengganti tabel toko yang sudah ada.
-- Script ini tidak memasukkan transaksi, mengubah saldo, atau menghapus data produk.

begin;

-- 202612130001_payment_fulfillment.sql
alter table public.orders add column if not exists payment_reference text;
alter table public.orders add column if not exists delivery_claimed_at timestamptz;

create or replace function public.prepare_paid_order(
  order_ref text, verified_amount numeric, provider_marker text
) returns text
language plpgsql set search_path = ''
as $$
declare
  purchase public.orders%rowtype;
  item record;
  subtotal numeric;
  reserved_count integer;
begin
  select * into purchase from public.orders where id::text = order_ref for update;
  if not found or (provider_marker is not null and purchase.payment_reference is distinct from provider_marker)
    or (provider_marker is null and coalesce(purchase.payment_reference, '') like 'borderpay:%') then
    return 'mismatch';
  end if;
  select sum(total_price) into subtotal from public.order_items where order_id = purchase.id;
  if subtotal is null or subtotal <= 0 or subtotal is distinct from verified_amount then return 'mismatch'; end if;
  if purchase.status = 'completed' then return 'complete'; end if;

  if purchase.status = 'pending' then
    for item in
      select oi.id, oi.effective_unit_count
      from public.order_items oi join public.products p on p.id = oi.product_id
      where oi.order_id = purchase.id and p.product_type = 'gmail' order by oi.id
    loop
      update public.accounts_stock
      set is_used = true, assigned_order_item_id = item.id
      where id in (
        select id from public.accounts_stock where is_used = false
        order by id limit item.effective_unit_count for update skip locked
      );
      get diagnostics reserved_count = row_count;
      if reserved_count <> item.effective_unit_count then raise exception 'Insufficient Gmail stock'; end if;
    end loop;
    update public.affiliates set balance = coalesce(balance, 0) + floor(subtotal * 0.10)
    where id = purchase.affiliate_id;
    update public.orders set status = 'paid' where id = purchase.id;
  elsif purchase.status <> 'paid' then
    return 'mismatch';
  end if;
  return 'ready';
end;
$$;

revoke all on function public.prepare_paid_order(text, numeric, text) from public, anon, authenticated;
grant execute on function public.prepare_paid_order(text, numeric, text) to service_role;

-- 202612130002_catalog_logos_and_ai.sql
alter table public.products add column if not exists image_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-logos', 'product-logos', true, 1048576, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- 202612130003_store_support.sql
create table if not exists public.support_reports (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  email text not null check (char_length(email) between 3 and 200),
  phone text not null check (char_length(phone) between 8 and 16),
  reason text not null check (char_length(reason) between 10 and 2000),
  status text not null default 'new' check (status in ('new', 'reviewing', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists support_reports_email_date on public.support_reports(email, created_at desc);
create index if not exists support_reports_created_at on public.support_reports(created_at desc);

create table if not exists public.store_banner (
  id integer primary key check (id = 1),
  kind text not null check (kind in ('community', 'flash_sale')),
  title text not null check (char_length(title) between 3 and 100),
  detail text not null check (char_length(detail) <= 240),
  ends_at timestamptz,
  active boolean not null default false,
  check (kind <> 'flash_sale' or ends_at is not null)
);

alter table public.support_reports enable row level security;
alter table public.store_banner enable row level security;
revoke all on public.support_reports, public.store_banner from public, anon, authenticated;
grant select, insert, update on public.support_reports, public.store_banner to service_role;

create or replace function public.submit_store_report(
  reporter_name text, reporter_email text, reporter_phone text, report_reason text
) returns uuid
language plpgsql
set search_path = ''
as $$
declare
  report_id uuid;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(reporter_email, 0));
  if exists (
    select 1 from public.support_reports where email = reporter_email
    and created_at > now() - interval '1 minute'
  ) then return null; end if;
  insert into public.support_reports(name, email, phone, reason)
  values(reporter_name, reporter_email, reporter_phone, report_reason)
  returning id into report_id;
  return report_id;
end;
$$;

revoke all on function public.submit_store_report(text, text, text, text) from public, anon, authenticated;
grant execute on function public.submit_store_report(text, text, text, text) to service_role;

-- 202612130004_affiliate_identity.sql
create or replace function public.request_affiliate_withdrawal(
  partner_email text, requested_amount integer, requested_bank text
) returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  partner public.affiliates%rowtype;
  withdrawal public.withdrawals%rowtype;
begin
  if requested_amount < 50000 or char_length(requested_bank) not between 5 and 500 then
    return null;
  end if;

  update public.affiliates as a set balance = a.balance - requested_amount
  where a.email = partner_email and a.status = 'active' and a.balance >= requested_amount
  returning a.* into partner;
  if not found then return null; end if;

  insert into public.withdrawals (affiliate_id, amount, bank_details, status)
  values (partner.id, requested_amount, requested_bank, 'pending') returning * into withdrawal;
  return jsonb_build_object('newBalance', partner.balance, 'withdrawalId', withdrawal.id);
end;
$$;

revoke all on function public.request_affiliate_withdrawal(text, integer, text) from public, anon, authenticated;
grant execute on function public.request_affiliate_withdrawal(text, integer, text) to service_role;

-- Minta REST Supabase memuat metadata baru saat transaksi berhasil.
notify pgrst, 'reload schema';
commit;

-- Semua nilai pada hasil akhir seharusnya true.
select
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'products' and column_name = 'image_url'
  ) as product_thumbnail,
  exists (
    select 1 from storage.buckets
    where id = 'product-logos' and public and file_size_limit = 1048576
      and allowed_mime_types @> array['image/png', 'image/jpeg', 'image/webp']
  ) as logo_bucket,
  exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'orders' and column_name = 'delivery_claimed_at'
  ) as payment_delivery_tracking,
  has_function_privilege('service_role', 'public.prepare_paid_order(text,numeric,text)', 'execute') as payment_rpc,
  to_regclass('public.support_reports') is not null as support_reports,
  to_regclass('public.store_banner') is not null as banner,
  has_function_privilege('service_role', 'public.submit_store_report(text,text,text,text)', 'execute') as report_rpc,
  has_function_privilege('service_role', 'public.request_affiliate_withdrawal(text,integer,text)', 'execute') as affiliate_rpc;
