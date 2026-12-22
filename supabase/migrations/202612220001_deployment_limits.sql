-- Internal state only. No raw network addresses, share URLs, questions or profile data.
create table public.request_budgets (
  bucket text primary key,
  used integer not null check (used > 0),
  expires_at timestamptz not null
);
create index request_budgets_expiry on public.request_budgets (expires_at);

create table public.generation_leases (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('qa', 'analytics')),
  cache_key text unique,
  cooldown boolean not null default false,
  expires_at timestamptz not null
);
alter table public.request_budgets enable row level security;
alter table public.generation_leases enable row level security;
revoke all on public.request_budgets, public.generation_leases from public, anon, authenticated;
grant select, insert, update, delete on public.request_budgets, public.generation_leases to service_role;

-- Consume all matching budgets or none. Serialize only these short DB operations.
create function public.consume_request_budget(p_keys text[], p_limits integer[])
returns integer language plpgsql set search_path = '' as $$
declare
  t timestamptz;
  blocked_until timestamptz;
begin
  if cardinality(p_keys) is null or cardinality(p_keys) not in (1, 3)
     or cardinality(p_keys) is distinct from cardinality(p_limits)
     or exists (select 1 from unnest(p_limits) n where n is null or n < 1)
     or exists (select 1 from unnest(p_keys) k where k is null or
       k !~ '^(qa:global|(read:ip|qa:ip|qa:token):[a-f0-9]{64})$') then
    raise exception 'Invalid budget' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(1222, 1);
  t := clock_timestamp();
  delete from public.request_budgets where expires_at <= t;
  select max(b.expires_at) into blocked_until
    from public.request_budgets b join unnest(p_keys, p_limits) as v(k, n)
      on b.bucket = v.k where b.used >= v.n;
  if blocked_until is not null then
    return greatest(1, ceil(extract(epoch from blocked_until - t))::integer);
  end if;
  insert into public.request_budgets as b (bucket, used, expires_at)
    select k, 1, t + interval '1 minute' from unnest(p_keys) k
    on conflict (bucket) do update set used = b.used + 1;
  return 0;
end;
$$;

-- An expiring slot covers the provider timeout even if a function dies.
create function public.claim_generation(p_kind text, p_capacity integer, p_key text)
returns text language plpgsql set search_path = '' as $$
declare
  slot uuid;
  t timestamptz;
  failed boolean;
begin
  if p_capacity is null or p_capacity < 1 or p_kind is null or p_kind not in ('qa', 'analytics')
    or (p_kind = 'qa' and p_key is not null)
    or (p_kind = 'analytics' and (p_key is null or p_key !~ '^[a-f0-9]{64}$')) then
    raise exception 'Invalid generation request' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(1222, 2);
  t := clock_timestamp();
  delete from public.generation_leases where expires_at <= t;
  select cooldown into failed from public.generation_leases where cache_key = p_key;
  if found then
    return case when failed then 'cooldown' else 'pending' end;
  end if;
  if (select count(*) from public.generation_leases where kind = p_kind and not cooldown) >= p_capacity then
    return 'busy';
  end if;
  insert into public.generation_leases (kind, cache_key, expires_at)
    values (p_kind, p_key, t + interval '90 seconds') returning id into slot;
  return slot::text;
end;
$$;

create function public.finish_generation(p_id uuid, p_cooldown boolean)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_cooldown then
    update public.generation_leases set cooldown = true, expires_at = clock_timestamp() + interval '1 minute'
      where id = p_id and kind = 'analytics';
  else
    delete from public.generation_leases where id = p_id;
  end if;
  return found;
end;
$$;

revoke all on function public.consume_request_budget(text[], integer[]),
  public.claim_generation(text, integer, text), public.finish_generation(uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.consume_request_budget(text[], integer[]),
  public.claim_generation(text, integer, text), public.finish_generation(uuid, boolean)
  to service_role;
