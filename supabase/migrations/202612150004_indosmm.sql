-- Make the product type available for installations using an enum or a
-- single-column type constraint. Keep other product constraints intact.
do $$
declare
  type_kind "char";
  type_name text;
  check_row record;
begin
  select t.typtype, format('%I.%I', n.nspname, t.typname) into type_kind, type_name
  from pg_catalog.pg_attribute a join pg_catalog.pg_type t on t.oid = a.atttypid
  join pg_catalog.pg_namespace n on n.oid = t.typnamespace
  where a.attrelid = 'public.products'::regclass and a.attname = 'product_type';
  if type_kind = 'e' then
    execute format('alter type %s add value if not exists %L', type_name, 'smm');
  end if;
  for check_row in
    select c.conname, pg_catalog.pg_get_expr(c.conbin, c.conrelid) as expression
    from pg_catalog.pg_constraint c join pg_catalog.pg_attribute a on a.attrelid = c.conrelid
    where c.conrelid = 'public.products'::regclass and c.contype = 'c' and a.attname = 'product_type'
      and c.conkey = array[a.attnum] and pg_catalog.pg_get_expr(c.conbin, c.conrelid) not like '%''smm''%'
  loop
    execute format('alter table public.products drop constraint %I, add constraint %I check ((%s) or product_type::text = %L)',
      check_row.conname, check_row.conname, check_row.expression, 'smm');
  end loop;
end;
$$;

begin;

alter table public.products add column if not exists smm_service_id text;
alter table public.products add column if not exists smm_offer jsonb;
alter table public.products add column if not exists smm_pricing jsonb;
alter table public.order_items add column if not exists smm_quote jsonb;
create unique index if not exists products_smm_service_id_idx on public.products(smm_service_id);

create table if not exists public.smm_settings (
  id integer primary key check (id = 1),
  currency text not null check (currency in ('IDR', 'USD')),
  rupiah_rate integer not null check ((currency = 'IDR' and rupiah_rate = 1) or
    (currency = 'USD' and rupiah_rate between 1 and 100000))
);
create table if not exists public.smm_order_jobs (
  order_item_id uuid primary key references public.order_items(id),
  order_id uuid not null references public.orders(id),
  service_id text not null,
  target_link text not null,
  quantity integer not null check (quantity between 1 and 1000000),
  provider_rate numeric not null check (provider_rate > 0),
  currency text not null check (currency in ('IDR', 'USD')),
  provider_order_id text unique,
  status text not null default 'queued' check (status in ('queued','submitting','processing','completed','partial','failed','review')),
  remains integer check (remains between 0 and quantity),
  message text,
  next_check_at timestamptz default now(),
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists smm_order_jobs_order_idx on public.smm_order_jobs(order_id);
create index if not exists smm_order_jobs_due_idx on public.smm_order_jobs(next_check_at)
  where status in ('queued','submitting','processing','completed','partial','failed','review');
alter table public.smm_settings enable row level security;
alter table public.smm_order_jobs enable row level security;
revoke all on public.smm_settings, public.smm_order_jobs from public, anon, authenticated;
grant select, insert, update on public.smm_settings, public.smm_order_jobs to service_role;

create or replace function public.sync_smm_catalog(offers jsonb, account_currency text)
returns integer language plpgsql set search_path = '' as $$
declare synced integer;
begin
  if jsonb_typeof(offers) <> 'array' or jsonb_array_length(offers) = 0
      or account_currency not in ('IDR','USD') then raise exception 'Invalid SMM catalog'; end if;
  perform pg_catalog.pg_advisory_xact_lock(61743, 3);
  insert into public.products as p
    (smm_service_id, product_type, name, price, unit_count, category, is_active, smm_offer, provider_checked_at)
  select data.id, 'smm', data.name, 1000, 1, data.category, false,
    jsonb_build_object('id', data.id, 'rate', data.rate, 'min', data.min, 'max', data.max, 'currency', account_currency), now()
  from jsonb_to_recordset(offers) data(id text, name text, category text, rate text, min integer, max integer)
  on conflict (smm_service_id) do update set smm_offer = excluded.smm_offer,
    provider_checked_at = excluded.provider_checked_at
  where p.product_type::text = 'smm';
  get diagnostics synced = row_count;
  update public.products p set provider_checked_at = null where p.product_type::text = 'smm'
    and p.provider_checked_at is not null
    and not exists (select 1 from jsonb_array_elements(offers) entry where entry->>'id' = p.smm_service_id);
  return synced;
end;
$$;

create or replace function public.create_store_order(
  purchase jsonb, lines jsonb
) returns jsonb language plpgsql set search_path = '' as $$
declare
  input_order public.orders%rowtype;
  new_order public.orders%rowtype;
  line record;
  offer public.products%rowtype;
  new_cost numeric;
  reserved_cost numeric;
  market public.smm_settings%rowtype;
  cost_per_thousand numeric;
  selling_per_thousand numeric;
  new_smm_cost numeric;
  reserved_smm_cost numeric;
begin
  perform pg_catalog.pg_advisory_xact_lock(61743, 1);
  input_order := jsonb_populate_record(null::public.orders, purchase);
  select * into new_order from public.orders
    where user_id = input_order.user_id and checkout_attempt = input_order.checkout_attempt;
  if found then return to_jsonb(new_order); end if;

  for line in select * from jsonb_populate_recordset(null::public.order_items, lines)
  loop
    select * into offer from public.products where id = line.product_id for share;
    if not found or offer.is_active is not true then
      raise exception using errcode = 'P0003', message = 'Product unavailable';
    end if;
    if offer.product_type::text = 'smm' then
      select * into market from public.smm_settings where id = 1 for share;
      if not found or input_order.payment_reference is distinct from 'borderpay:live' or line.smm_quote is null
        or offer.smm_service_id is null or offer.smm_offer is null or offer.smm_pricing is null
        or offer.provider_checked_at is null or offer.provider_checked_at < now() - interval '26 hours'
        or line.smm_quote->>'service_id' is distinct from offer.smm_service_id
        or line.smm_quote->>'provider_rate' is distinct from offer.smm_offer->>'rate'
        or line.smm_quote->>'currency' is distinct from market.currency
        or line.smm_quote->>'currency' is distinct from offer.smm_offer->>'currency'
        or line.target_data is null or line.target_data not like 'https://%'
        or line.quantity is null or line.quantity not between (offer.smm_offer->>'min')::integer and (offer.smm_offer->>'max')::integer
        or line.effective_unit_count is distinct from line.quantity then
        raise exception using errcode = 'P0006', message = 'SMM quote changed';
      end if;
      cost_per_thousand := ceil((offer.smm_offer->>'rate')::numeric * market.rupiah_rate);
      selling_per_thousand := case when offer.smm_pricing->>'mode' = 'fixed' then (offer.smm_pricing->>'fixed_price')::numeric
        else ceil(cost_per_thousand * (10000 + (offer.smm_pricing->>'markup_bps')::numeric) / 10000) end;
      if selling_per_thousand is null or selling_per_thousand < cost_per_thousand
        or line.unit_price is distinct from selling_per_thousand
        or line.total_price is distinct from ceil(selling_per_thousand * line.quantity / 1000) then
        raise exception using errcode = 'P0006', message = 'SMM quote changed';
      end if;
    elsif line.smm_quote is not null then
      raise exception using errcode = 'P0006', message = 'SMM product changed';
    end if;
    if offer.product_type = 'ppob' then
      if line.quantity <> 1 or line.provider_target is null or line.provider_target = ''
        or line.provider_sku_snapshot is null or offer.provider_sku is distinct from line.provider_sku_snapshot
        or offer.digiflazz_policy is distinct from line.provider_policy_snapshot
        or coalesce((offer.provider_catalog->>'available')::boolean, false) is not true
        or offer.provider_checked_at is null or offer.provider_checked_at < now() - interval '26 hours'
        or coalesce((offer.provider_catalog->>'cost')::integer, 2147483647) > line.provider_max_cost
        or line.provider_max_cost is null or line.provider_max_cost < 1 or line.provider_max_cost > line.unit_price
        or line.provider_testing is null
        or input_order.payment_reference is distinct from
          (case when line.provider_testing then 'borderpay:test' else 'borderpay:live' end) then
        raise exception using errcode = 'P0003', message = 'Digiflazz product unavailable';
      end if;
      if offer.provider_catalog->>'multi' = 'false' and (
        (select count(*) from jsonb_populate_recordset(null::public.order_items, lines) other
          where other.provider_sku_snapshot = line.provider_sku_snapshot and other.provider_target = line.provider_target) > 1
        or exists (
          select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
          where oi.provider_sku_snapshot = line.provider_sku_snapshot and oi.provider_target = line.provider_target
            and coalesce(oi.provider_testing, true) = line.provider_testing
            and (oi.provider_status is null or oi.provider_status <> 'Gagal')
            and (o.status in ('paid', 'completed') or
              (o.status = 'pending' and coalesce(o.reservation_expires_at, o.created_at + interval '15 minutes') > now()))
            and (o.created_at at time zone 'Asia/Jakarta')::date = (now() at time zone 'Asia/Jakarta')::date
        )
      ) then raise exception using errcode = 'P0004', message = 'Daily provider limit'; end if;
    elsif line.provider_sku_snapshot is not null then
      raise exception using errcode = 'P0003', message = 'Product changed';
    end if;
  end loop;

  select coalesce(sum(li.provider_max_cost), 0) into new_cost
  from jsonb_populate_recordset(null::public.order_items, lines) li
  where li.provider_testing is false;
  if new_cost > 0 then
    select coalesce(sum(oi.provider_max_cost), 0) into reserved_cost
    from public.order_items oi join public.orders o on o.id = oi.order_id
    where oi.provider_testing is false and oi.provider_sku_snapshot is not null and oi.provider_review is null
      and (oi.provider_status is null or oi.provider_status = 'Pending')
      and (o.status = 'paid' or (o.status = 'pending' and o.reservation_expires_at > now()));
    if purchase->>'provider_balance' is null or (purchase->>'provider_balance')::numeric < reserved_cost + new_cost then
      raise exception using errcode = 'P0005', message = 'Provider balance below reserved exposure';
    end if;
  end if;

  select coalesce(sum((li.smm_quote->>'provider_rate')::numeric * li.quantity / 1000), 0)
    into new_smm_cost from jsonb_populate_recordset(null::public.order_items, lines) li where li.smm_quote is not null;
  if new_smm_cost > 0 then
    select coalesce(sum(j.provider_rate * j.quantity / 1000), 0) into reserved_smm_cost
    from public.smm_order_jobs j join public.orders o on o.id = j.order_id
    where j.status in ('queued','submitting') and j.currency = market.currency
      and (o.status = 'paid' or (o.status = 'pending' and o.reservation_expires_at > now()));
    if purchase->>'smm_balance' is null or (purchase->>'smm_balance')::numeric < reserved_smm_cost + new_smm_cost then
      raise exception using errcode = 'P0007', message = 'SMM balance below reserved cost';
    end if;
  end if;

  insert into public.orders (user_id, buyer_email, buyer_phone, status, payment_reference, affiliate_id,
    checkout_attempt, checkout_fingerprint, reservation_expires_at)
  values (input_order.user_id, input_order.buyer_email, input_order.buyer_phone, 'pending', input_order.payment_reference,
    input_order.affiliate_id, input_order.checkout_attempt, input_order.checkout_fingerprint, now() + interval '15 minutes')
  returning * into new_order;

  insert into public.order_items (order_id, product_id, quantity, effective_unit_count, unit_price, total_price, target_data,
    provider_sku_snapshot, provider_target, provider_max_cost, provider_testing, provider_nickname, provider_policy_snapshot, provider_allow_multi, smm_quote)
  select new_order.id, li.product_id, li.quantity, li.effective_unit_count, li.unit_price, li.total_price, li.target_data,
    li.provider_sku_snapshot, li.provider_target, li.provider_max_cost, li.provider_testing, li.provider_nickname, li.provider_policy_snapshot,
    case when li.provider_sku_snapshot is not null then coalesce((p.provider_catalog->>'multi')::boolean, false) end, li.smm_quote
  from jsonb_populate_recordset(null::public.order_items, lines) li
  join public.products p on p.id = li.product_id;

  insert into public.smm_order_jobs (order_item_id, order_id, service_id, target_link, quantity, provider_rate, currency)
  select oi.id, oi.order_id, oi.smm_quote->>'service_id', oi.target_data, oi.quantity,
    (oi.smm_quote->>'provider_rate')::numeric, oi.smm_quote->>'currency'
  from public.order_items oi where oi.order_id = new_order.id and oi.smm_quote is not null;

  if not public.allocate_order_stock(new_order.id::text, false) then
    raise exception using errcode = 'P0002', message = 'Insufficient stock';
  end if;
  return to_jsonb(new_order);
end;
$$;

create or replace function public.claim_smm_job(item_ref text, next_action text)
returns setof public.smm_order_jobs language sql set search_path = '' as $$
  update public.smm_order_jobs j
  set status = case when next_action = 'submit' then 'submitting' else j.status end,
    submitted_at = case when next_action = 'submit' then now() else j.submitted_at end,
    next_check_at = now() + interval '2 minutes'
  from public.orders o
  where j.order_item_id::text = item_ref and o.id = j.order_id and o.status = 'paid'
    and o.payment_reference = 'borderpay:live' and j.next_check_at <= now()
    and ((next_action = 'submit' and j.status = 'queued' and j.provider_order_id is null
      and j.created_at >= now() - interval '24 hours')
      or (next_action = 'status' and j.status = 'processing' and j.provider_order_id is not null))
  returning j.*;
$$;

create or replace function public.due_smm_orders()
returns table(order_id text) language plpgsql set search_path = '' as $$
begin
  update public.smm_order_jobs j
  set status = 'review', message = case when j.status = 'submitting' then 'Hasil pengiriman ke IndoSMM belum diketahui.'
    else 'Pesanan belum dikirim dalam batas waktu.' end, next_check_at = now()
  from public.orders o where o.id = j.order_id and o.status = 'paid'
    and ((j.status = 'submitting' and j.next_check_at <= now()) or
      (j.status = 'queued' and j.created_at < now() - interval '24 hours'));

  return query select o.id::text from public.orders o join public.smm_order_jobs j on j.order_id = o.id
    where o.status = 'paid' and j.next_check_at <= now()
    group by o.id order by min(j.next_check_at), o.id limit 3;
end;
$$;

create or replace function public.claim_due_smm_payments()
returns table(order_id text) language sql set search_path = '' as $$
  with due as (
    select o.id from public.orders o where o.status = 'pending' and o.payment_reference = 'borderpay:live'
      and o.payment_url is not null and o.created_at between now() - interval '48 hours' and now() - interval '2 minutes'
      and (o.payment_recheck_at is null or o.payment_recheck_at <= now())
      and exists(select 1 from public.smm_order_jobs j where j.order_id = o.id)
    order by coalesce(o.payment_recheck_at, o.created_at), o.id limit 3 for update of o skip locked
  )
  update public.orders o set payment_recheck_at = now() +
    case when o.payment_state in ('expired','failed') then interval '1 hour' else interval '5 minutes' end
  from due where o.id = due.id returning o.id::text;
$$;

revoke all on function public.sync_smm_catalog(jsonb,text), public.claim_smm_job(text,text),
  public.due_smm_orders(), public.claim_due_smm_payments() from public, anon, authenticated;
grant execute on function public.sync_smm_catalog(jsonb,text), public.claim_smm_job(text,text),
  public.due_smm_orders(), public.claim_due_smm_payments() to service_role;

notify pgrst, 'reload schema';
commit;
