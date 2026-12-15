begin;

create or replace function public.bulk_smm_pricing(
  platform_key text,
  search_text text,
  drafts_only boolean,
  pricing_mode text,
  pricing_value integer,
  expected_preview text default null
) returns jsonb
language plpgsql set search_path = '' as $$
declare
  market public.smm_settings%rowtype;
  summary jsonb;
  updates jsonb;
  stamp text;
  updated_count integer;
  filter_text text := lower(trim(coalesce(search_text, '')));
begin
  if platform_key is null or platform_key not in
      ('all','instagram','tiktok','youtube','facebook','twitter','threads','telegram','twitch','spotify','soundcloud')
    or char_length(filter_text) > 100 or drafts_only is null
    or pricing_mode is null or pricing_mode not in ('fixed','markup') or pricing_value is null
    or (pricing_mode = 'fixed' and pricing_value not between 1 and 100000000)
    or (pricing_mode = 'markup' and pricing_value not between 0 and 100000)
  then raise exception using errcode = '22023', message = 'Invalid SMM pricing filter'; end if;

  -- Coordinate with catalog sync; keep price validation and its writes atomic.
  perform pg_catalog.pg_advisory_xact_lock(61743, 3);
  select * into market from public.smm_settings where id = 1 for share;
  if not found then return jsonb_build_object('error', 'rate_required'); end if;

  with platforms(platform, category_pattern, canonical_domain, known_domains) as (
    values
      ('instagram', '^instagram([[:space:][:punct:]]|$)', 'instagram.com', array['instagram.com']),
      ('tiktok', '^(tiktok|tik tok)([[:space:][:punct:]]|$)', 'tiktok.com', array['tiktok.com']),
      ('youtube', '^youtube([[:space:][:punct:]]|$)', 'youtube.com', array['youtube.com','youtu.be']),
      ('facebook', '^facebook([[:space:][:punct:]]|$)', 'facebook.com', array['facebook.com','fb.watch']),
      ('twitter', '^(twitter([[:space:][:punct:]]|$)|x[[:space:]/(]|x$)', 'x.com', array['x.com','twitter.com']),
      ('threads', '^threads([[:space:][:punct:]]|$)', 'threads.net', array['threads.net']),
      ('telegram', '^telegram([[:space:][:punct:]]|$)', 't.me', array['t.me','telegram.me']),
      ('twitch', '^twitch([[:space:][:punct:]]|$)', 'twitch.tv', array['twitch.tv']),
      ('spotify', '^spotify([[:space:][:punct:]]|$)', 'spotify.com', array['spotify.com']),
      ('soundcloud', '^soundcloud([[:space:][:punct:]]|$)', 'soundcloud.com', array['soundcloud.com'])
  ), selected as materialized (
    select p.id, p.name, p.category, p.price, p.is_active, p.smm_pricing,
      case when resolved.platform is not null
        then coalesce(nullif(p.smm_pricing->>'domain',''), resolved.canonical_domain) end as domain,
      case when p.smm_offer->>'currency' = market.currency
        and p.provider_checked_at >= now() - interval '26 hours'
        and p.smm_offer->>'rate' ~ '^[0-9]{1,8}([.][0-9]{1,8})?$'
      then ceil((p.smm_offer->>'rate')::numeric * market.rupiah_rate) end as cost
    from public.products p
    left join lateral (
      select platform, canonical_domain from platforms
      where coalesce(nullif(p.smm_pricing->>'domain',''), '') = any(known_domains)
        or (nullif(p.smm_pricing->>'domain','') is null and lower(trim(coalesce(p.category, ''))) ~ category_pattern)
      limit 1
    ) resolved on true
    where p.product_type::text = 'smm'
      and (platform_key = 'all' or resolved.platform = platform_key)
      and (not drafts_only or p.is_active is not true)
      and (filter_text = '' or p.smm_service_id = filter_text or strpos(lower(p.name), filter_text) > 0
        or strpos(lower(coalesce(p.category, '')), filter_text) > 0)
    for update of p
  ), quotes as (
    select *, case when pricing_mode = 'fixed' then pricing_value::numeric
      else ceil(cost * (10000 + pricing_value)::numeric / 10000) end as next_price
    from selected
  ), valid as (
    select *, jsonb_build_object('mode', pricing_mode, 'domain', domain,
      'fixed_price', case when pricing_mode = 'fixed' then pricing_value else 0 end,
      'markup_bps', case when pricing_mode = 'markup' then pricing_value else 0 end) as next_pricing
    from quotes where domain is not null and cost > 0 and next_price between cost and 100000000
      and (pricing_mode <> 'markup' or next_price > 0)
  ), changes as materialized (
    select * from valid where price is distinct from next_price or smm_pricing is distinct from next_pricing
  )
  select jsonb_build_object(
      'matched', (select count(*) from selected),
      'skipped', (select count(*) from selected) - (select count(*) from valid),
      'belowCost', (select count(*) from quotes where domain is not null and cost > next_price),
      'noPlatform', (select count(*) from selected where domain is null),
      'count', count(*),
      'minPrice', min(next_price),
      'maxPrice', max(next_price),
      'examples', coalesce((select jsonb_agg(example) from (
        select name, cost, case when smm_pricing is not null then price end as previous_price,
          next_price as price, is_active from changes order by name, id limit 6
      ) example), '[]'::jsonb)
    ),
    md5(jsonb_build_array(platform_key, filter_text, drafts_only, pricing_mode, pricing_value, market.currency, market.rupiah_rate,
      coalesce(jsonb_agg(jsonb_build_array(id, cost, price, smm_pricing, next_price, next_pricing, is_active) order by id), '[]'::jsonb)
    )::text),
    coalesce(jsonb_agg(jsonb_build_object('id', id, 'price', next_price, 'pricing', next_pricing)), '[]'::jsonb)
  into summary, stamp, updates
  from changes;

  if expected_preview is null then return summary || jsonb_build_object('preview', stamp); end if;
  if expected_preview <> stamp then return jsonb_build_object('error', 'preview_changed'); end if;

  update public.products p set price = change.price, smm_pricing = change.pricing
  from jsonb_to_recordset(updates) change(id text, price numeric, pricing jsonb)
  where p.id::text = change.id and p.product_type::text = 'smm';
  get diagnostics updated_count = row_count;
  return summary || jsonb_build_object('updated', updated_count);
end;
$$;

revoke all on function public.bulk_smm_pricing(text,text,boolean,text,integer,text) from public, anon, authenticated;
grant execute on function public.bulk_smm_pricing(text,text,boolean,text,integer,text) to service_role;
notify pgrst, 'reload schema';

commit;
