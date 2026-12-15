begin;

-- All storefront and admin reads for these tables go through server APIs.
revoke all on public.accounts_stock, public.products, public.orders, public.order_items,
  public.order_deliveries from public, anon, authenticated;
-- Remove explicit column grants too, if the previous setup used them.
do $$
declare
  relation record;
begin
  for relation in
    select table_name, string_agg(format('%I', column_name), ', ') as columns
    from information_schema.columns
    where table_schema = 'public' and table_name in ('accounts_stock', 'products', 'orders', 'order_items', 'order_deliveries')
    group by table_name
  loop
    execute format('revoke select (%1$s), insert (%1$s), update (%1$s), references (%1$s) on public.%2$I from public, anon, authenticated',
      relation.columns, relation.table_name);
  end loop;
end;
$$;
grant all on public.accounts_stock, public.products, public.orders, public.order_items,
  public.order_deliveries to service_role;

alter table public.accounts_stock enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_deliveries enable row level security;

alter table public.order_items add column if not exists provider_message text;

alter table public.orders add column if not exists reservation_expires_at timestamptz;
alter table public.orders add column if not exists checkout_attempt text;
alter table public.orders add column if not exists checkout_fingerprint text;
alter table public.orders add column if not exists payment_state text;
alter table public.orders add column if not exists payment_url text;
alter table public.orders add column if not exists payment_expires_at timestamptz;
create unique index if not exists orders_checkout_attempt_idx
  on public.orders(user_id, checkout_attempt) where checkout_attempt is not null;

create or replace function public.available_account_stock() returns integer
language sql stable set search_path = ''
as $$
  select count(*)::integer from public.accounts_stock s
  where s.is_used is not true and (
    s.assigned_order_item_id is null or exists (
      select 1 from public.order_items oi join public.orders o on o.id = oi.order_id
      where oi.id = s.assigned_order_item_id and o.status = 'pending'
        and o.reservation_expires_at <= now()
    )
  );
$$;

-- Serialize allocation across checkouts and payment callbacks.
create or replace function public.allocate_order_stock(order_ref text, finalize boolean)
returns boolean language plpgsql set search_path = '' as $$
declare
  item record;
  missing integer;
  allocated integer;
begin
  perform pg_catalog.pg_advisory_xact_lock(61743, 1);
  update public.accounts_stock s
  set assigned_order_item_id = null
  from public.order_items oi join public.orders o on o.id = oi.order_id
  where s.assigned_order_item_id = oi.id and s.is_used is not true
    and o.id::text <> order_ref and o.status = 'pending' and o.reservation_expires_at <= now();

  begin
    for item in
      select oi.id, oi.effective_unit_count
      from public.order_items oi join public.products p on p.id = oi.product_id
      where oi.order_id::text = order_ref
        and (p.product_type = 'gmail' or
          (p.product_type = 'ai' and nullif(p.file_url, '') is null
            and nullif(p.api_key, '') is null and nullif(p.username, '') is null))
      order by oi.id
    loop
      select item.effective_unit_count - count(*)::integer into missing
      from public.accounts_stock where assigned_order_item_id = item.id;
      if missing > 0 then
        update public.accounts_stock set assigned_order_item_id = item.id
        where id in (
          select id from public.accounts_stock where is_used is not true and assigned_order_item_id is null
          order by id limit missing for update
        );
        get diagnostics allocated = row_count;
        if allocated <> missing then raise exception using errcode = 'P0002', message = 'Insufficient stock'; end if;
      end if;
      if finalize then
        update public.accounts_stock set is_used = true where assigned_order_item_id = item.id;
      end if;
    end loop;
    return true;
  exception when no_data_found then
    return false;
  end;
end;
$$;

create or replace function public.create_store_order(
  purchase jsonb, lines jsonb
) returns jsonb language plpgsql set search_path = '' as $$
declare
  input_order public.orders%rowtype;
  new_order public.orders%rowtype;
begin
  perform pg_catalog.pg_advisory_xact_lock(61743, 1);
  input_order := jsonb_populate_record(null::public.orders, purchase);
  select * into new_order from public.orders
    where user_id = input_order.user_id and checkout_attempt = input_order.checkout_attempt;
  if found then return to_jsonb(new_order); end if;

  insert into public.orders (user_id, buyer_email, buyer_phone, status, payment_reference, affiliate_id,
    checkout_attempt, checkout_fingerprint, reservation_expires_at)
  values (input_order.user_id, input_order.buyer_email, input_order.buyer_phone, 'pending', input_order.payment_reference,
    input_order.affiliate_id, input_order.checkout_attempt, input_order.checkout_fingerprint, now() + interval '15 minutes')
  returning * into new_order;

  insert into public.order_items (order_id, product_id, quantity, effective_unit_count, unit_price, total_price, target_data)
  select new_order.id, li.product_id, li.quantity, li.effective_unit_count, li.unit_price, li.total_price, li.target_data
  from jsonb_populate_recordset(null::public.order_items, lines) li;

  if not public.allocate_order_stock(new_order.id::text, false) then
    raise exception using errcode = 'P0002', message = 'Insufficient stock';
  end if;
  return to_jsonb(new_order);
end;
$$;

create or replace function public.prepare_paid_order(order_ref text, verified_amount numeric, provider_marker text)
returns text language plpgsql set search_path = '' as $$
declare
  purchase public.orders%rowtype;
  subtotal numeric;
begin
  perform pg_catalog.pg_advisory_xact_lock(61743, 1);
  select * into purchase from public.orders where id::text = order_ref for update;
  if not found or (provider_marker is not null and purchase.payment_reference is distinct from provider_marker)
    or (provider_marker is null and coalesce(purchase.payment_reference, '') like 'borderpay:%') then
    return 'mismatch';
  end if;
  select sum(total_price) into subtotal from public.order_items where order_id = purchase.id;
  if subtotal is null or subtotal <= 0 or subtotal is distinct from verified_amount then return 'mismatch'; end if;
  if purchase.status = 'completed' then return 'complete'; end if;

  if purchase.status = 'pending' or (purchase.status = 'cancelled' and provider_marker is not null) then
    update public.affiliates set balance = coalesce(balance, 0) + floor(subtotal * 0.10)
      where id = purchase.affiliate_id;
    update public.orders set status = 'paid', payment_state = 'paid' where id = purchase.id;
  elsif purchase.status <> 'paid' then
    return 'mismatch';
  end if;

  if not public.allocate_order_stock(order_ref, true) then return 'stock_pending'; end if;
  return 'ready';
end;
$$;

create or replace function public.claim_guest_order(order_ref text, owner_id uuid, verified_email text)
returns boolean language sql set search_path = '' as $$
  with linked as (
    update public.orders set user_id = owner_id
    where id::text = order_ref and (user_id is null or user_id = owner_id)
      and status in ('paid', 'completed') and lower(trim(buyer_email)) = verified_email
    returning id
  )
  select exists (select 1 from linked);
$$;

revoke all on function public.claim_guest_order(text, uuid, text) from public, anon, authenticated;
grant execute on function public.claim_guest_order(text, uuid, text) to service_role;

revoke all on function public.available_account_stock(), public.allocate_order_stock(text, boolean),
  public.create_store_order(jsonb, jsonb), public.prepare_paid_order(text, numeric, text) from public, anon, authenticated;
grant execute on function public.available_account_stock(), public.allocate_order_stock(text, boolean),
  public.create_store_order(jsonb, jsonb), public.prepare_paid_order(text, numeric, text) to service_role;

notify pgrst, 'reload schema';
commit;
