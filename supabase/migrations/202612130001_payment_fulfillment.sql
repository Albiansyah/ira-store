begin;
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
commit;
