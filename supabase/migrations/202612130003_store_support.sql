begin;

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
commit;
