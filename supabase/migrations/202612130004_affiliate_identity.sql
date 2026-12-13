begin;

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
commit;
