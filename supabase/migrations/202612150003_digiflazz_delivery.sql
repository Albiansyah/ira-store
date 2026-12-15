begin;

alter table public.orders add column if not exists payment_recheck_at timestamptz;

alter table public.products add column if not exists digiflazz_policy jsonb;
alter table public.products add column if not exists provider_catalog jsonb;
alter table public.products add column if not exists provider_checked_at timestamptz;
alter table public.order_items add column if not exists provider_sku_snapshot text;
alter table public.order_items add column if not exists provider_target text;
alter table public.order_items add column if not exists provider_max_cost integer;
alter table public.order_items add column if not exists provider_testing boolean;
alter table public.order_items add column if not exists provider_nickname text;
alter table public.order_items add column if not exists provider_policy_snapshot jsonb;
alter table public.order_items add column if not exists provider_allow_multi boolean;
alter table public.order_items add column if not exists provider_first_attempt_at timestamptz;
alter table public.order_items add column if not exists provider_next_check_at timestamptz;
alter table public.order_items add column if not exists provider_attempts integer not null default 0;
alter table public.order_items add column if not exists provider_review text;
alter table public.order_items add column if not exists provider_sn text;

create index if not exists digiflazz_due_idx on public.order_items (provider_next_check_at, order_id)
where provider_review is null and provider_sku_snapshot is not null and
  (provider_status is null or provider_status = 'Pending');
create index if not exists digiflazz_destination_idx on public.order_items (provider_sku_snapshot, provider_target)
where provider_sku_snapshot is not null;
create index if not exists digiflazz_reference_idx on public.order_items (provider_order_id)
where provider_order_id is not null;

create unique index if not exists digiflazz_snapshot_ref_unique on public.order_items (provider_order_id)
where provider_sku_snapshot is not null and provider_order_id is not null;

create or replace function public.preserve_digiflazz_snapshot() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.provider_sku_snapshot is not null and (
    row(old.provider_sku_snapshot, old.provider_target, old.provider_max_cost, old.provider_testing,
      old.provider_nickname, old.provider_policy_snapshot, old.provider_allow_multi, old.target_data)
      is distinct from row(new.provider_sku_snapshot, new.provider_target, new.provider_max_cost, new.provider_testing,
      new.provider_nickname, new.provider_policy_snapshot, new.provider_allow_multi, new.target_data)
    or (old.provider_order_id is not null and old.provider_order_id is distinct from new.provider_order_id)
  ) then raise exception 'Digiflazz order snapshot cannot be changed'; end if;
  return new;
end;
$$;

drop trigger if exists preserve_digiflazz_snapshot on public.order_items;
create trigger preserve_digiflazz_snapshot before update on public.order_items
  for each row execute function public.preserve_digiflazz_snapshot();
revoke all on function public.preserve_digiflazz_snapshot() from public, anon, authenticated;

create table if not exists public.digiflazz_lookup_limits (
  identity text primary key,
  window_at timestamptz not null,
  requests integer not null
);
alter table public.digiflazz_lookup_limits enable row level security;
revoke all on public.digiflazz_lookup_limits from public, anon, authenticated;
grant select, insert, update, delete on public.digiflazz_lookup_limits to service_role;

create or replace function public.allow_digiflazz_lookup(client_key text) returns boolean
language plpgsql set search_path = '' as $$
declare used integer;
begin
  delete from public.digiflazz_lookup_limits where window_at < now() - interval '1 hour';
  insert into public.digiflazz_lookup_limits as existing (identity, window_at, requests)
    values (client_key, now(), 1)
    on conflict (identity) do update
      set window_at = case when existing.window_at <= now() - interval '1 minute' then now() else existing.window_at end,
          requests = case when existing.window_at <= now() - interval '1 minute' then 1 else least(existing.requests + 1, 21) end
    returning requests into used;
  if used > 20 then return false; end if;
  insert into public.digiflazz_lookup_limits as existing (identity, window_at, requests)
    values ('global', now(), 1)
    on conflict (identity) do update
      set window_at = case when existing.window_at <= now() - interval '1 minute' then now() else existing.window_at end,
          requests = case when existing.window_at <= now() - interval '1 minute' then 1 else least(existing.requests + 1, 121) end
    returning requests into used;
  return used <= 120;
end;
$$;

create or replace function public.sync_digiflazz_catalog(offers jsonb) returns integer
language plpgsql set search_path = '' as $$
declare synced integer;
begin
  if jsonb_typeof(offers) <> 'array' or jsonb_array_length(offers) = 0 then
    raise exception 'Empty Digiflazz catalog';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(61743, 2);
  insert into public.products as p
    (provider_sku, product_type, name, description, price, unit_count, category, is_active, provider_catalog, provider_checked_at)
  select offer.sku, 'ppob', left(offer.name, 120), left(offer.description, 2000), offer.cost, 1, offer.category,
    false, offer.catalog, now()
  from jsonb_to_recordset(offers) offer(sku text, name text, description text, cost integer, category text, catalog jsonb, importable boolean)
  where offer.importable or exists (
    select 1 from public.products old where old.provider_sku = offer.sku and old.product_type = 'ppob'
  )
  on conflict (provider_sku) do update set provider_catalog = excluded.provider_catalog, provider_checked_at = excluded.provider_checked_at
    where p.product_type = 'ppob';
  get diagnostics synced = row_count;
  update public.products p set provider_catalog = jsonb_set(coalesce(p.provider_catalog, '{}'::jsonb), '{available}', 'false'::jsonb),
    provider_checked_at = now()
    where p.product_type = 'ppob' and p.provider_sku is not null
      and not exists (select 1 from jsonb_array_elements(offers) offer where offer->>'sku' = p.provider_sku);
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

  insert into public.orders (user_id, buyer_email, buyer_phone, status, payment_reference, affiliate_id,
    checkout_attempt, checkout_fingerprint, reservation_expires_at)
  values (input_order.user_id, input_order.buyer_email, input_order.buyer_phone, 'pending', input_order.payment_reference,
    input_order.affiliate_id, input_order.checkout_attempt, input_order.checkout_fingerprint, now() + interval '15 minutes')
  returning * into new_order;

  insert into public.order_items (order_id, product_id, quantity, effective_unit_count, unit_price, total_price, target_data,
    provider_sku_snapshot, provider_target, provider_max_cost, provider_testing, provider_nickname, provider_policy_snapshot, provider_allow_multi)
  select new_order.id, li.product_id, li.quantity, li.effective_unit_count, li.unit_price, li.total_price, li.target_data,
    li.provider_sku_snapshot, li.provider_target, li.provider_max_cost, li.provider_testing, li.provider_nickname, li.provider_policy_snapshot,
    case when li.provider_sku_snapshot is not null then coalesce((p.provider_catalog->>'multi')::boolean, false) end
  from jsonb_populate_recordset(null::public.order_items, lines) li
  join public.products p on p.id = li.product_id;

  if not public.allocate_order_stock(new_order.id::text, false) then
    raise exception using errcode = 'P0002', message = 'Insufficient stock';
  end if;
  return to_jsonb(new_order);
end;
$$;

create or replace function public.claim_digiflazz_item(item_ref text)
returns setof public.order_items
language plpgsql set search_path = '' as $$
declare candidate public.order_items%rowtype;
begin
  select oi.* into candidate from public.order_items oi join public.orders o on o.id = oi.order_id
    where oi.id::text = item_ref and o.status = 'paid' and oi.provider_review is null;
  if not found then return; end if;
  if candidate.provider_order_id is null and candidate.provider_allow_multi is false and candidate.provider_target is not null then
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(concat_ws(':', candidate.provider_sku_snapshot, candidate.provider_target, candidate.provider_testing), 0)
    );
    if exists (
      select 1 from public.order_items oi where oi.id <> candidate.id
        and oi.provider_sku_snapshot = candidate.provider_sku_snapshot and oi.provider_target = candidate.provider_target
        and oi.provider_testing = candidate.provider_testing and oi.provider_order_id is not null
        and (oi.provider_status is null or oi.provider_status <> 'Gagal')
        and (oi.provider_first_attempt_at at time zone 'Asia/Jakarta')::date = (now() at time zone 'Asia/Jakarta')::date
    ) then
      update public.order_items set provider_review = 'daily_provider_limit',
        provider_message = 'Batas transaksi penyedia tercapai. Hubungi bantuan untuk penyelesaian.'
      where id = candidate.id and provider_order_id is null;
      return;
    end if;
  end if;

  -- A timeout is ambiguous, so preserve the same reference and wait before
  -- asking the prepaid endpoint again. Stop well before its reuse horizon.
  update public.order_items oi set provider_review = 'retry_window',
    provider_message = 'Status penyedia perlu diperiksa tim bantuan.'
  where oi.id::text = item_ref and oi.provider_review is null
    and (oi.provider_status is null or oi.provider_status = 'Pending')
    and (oi.provider_first_attempt_at < now() - interval '24 hours' or oi.provider_attempts >= 24);

  return query update public.order_items oi
    set provider_order_id = coalesce(oi.provider_order_id, 'INV-' || replace(oi.id::text, '-', '')),
        provider_first_attempt_at = coalesce(oi.provider_first_attempt_at, now()),
        provider_next_check_at = now() + make_interval(secs => least(900, 65 * (oi.provider_attempts + 1))),
        provider_attempts = oi.provider_attempts + 1
    from public.orders o
    where oi.id::text = item_ref and o.id = oi.order_id and o.status = 'paid'
      and oi.provider_review is null and (oi.provider_status is null or oi.provider_status = 'Pending')
      and oi.provider_sku_snapshot is not null and oi.provider_target is not null and oi.provider_max_cost > 0
      and (oi.provider_order_id is null or oi.provider_first_attempt_at is not null)
      and (oi.provider_next_check_at is null or oi.provider_next_check_at <= now())
    returning oi.*;
end;
$$;

create or replace function public.due_digiflazz_orders()
returns table(order_id text) language sql stable set search_path = '' as $$
  select o.id::text
  from public.orders o join public.order_items oi on oi.order_id = o.id
  where o.status = 'paid' and oi.provider_sku_snapshot is not null and oi.provider_review is null
    and (
      oi.provider_next_check_at <= now()
      or (oi.provider_next_check_at is null and oi.provider_status is null)
    )
  group by o.id
  order by min(coalesce(oi.provider_next_check_at, o.created_at)), o.id
  limit 3;
$$;

create or replace function public.claim_due_digiflazz_payments(gateway_marker text)
returns table(order_id text) language sql set search_path = '' as $$
  with due as (
    select o.id from public.orders o
    where o.status = 'pending' and o.payment_reference = gateway_marker and o.payment_url is not null
      and o.created_at between now() - interval '48 hours' and now() - interval '2 minutes'
      and (o.payment_recheck_at is null or o.payment_recheck_at <= now())
      and exists (select 1 from public.order_items oi
        where oi.order_id = o.id and oi.provider_sku_snapshot is not null)
    order by coalesce(o.payment_recheck_at, o.created_at), o.id
    limit 3 for update of o skip locked
  )
  update public.orders o set payment_recheck_at = now() +
    case when o.payment_state in ('expired', 'failed') then interval '1 hour' else interval '5 minutes' end
  from due where o.id = due.id returning o.id::text;
$$;

revoke all on function public.claim_due_digiflazz_payments(text) from public, anon, authenticated;
grant execute on function public.claim_due_digiflazz_payments(text) to service_role;

revoke all on function public.allow_digiflazz_lookup(text), public.sync_digiflazz_catalog(jsonb),
  public.claim_digiflazz_item(text), public.due_digiflazz_orders() from public, anon, authenticated;
grant execute on function public.allow_digiflazz_lookup(text), public.sync_digiflazz_catalog(jsonb),
  public.claim_digiflazz_item(text), public.due_digiflazz_orders() to service_role;

notify pgrst, 'reload schema';
commit;
