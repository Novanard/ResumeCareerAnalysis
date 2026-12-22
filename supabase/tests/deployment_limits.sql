-- Run after the migration in an isolated test database. Everything rolls back.
begin;
do $$
begin
  if has_function_privilege('anon', 'public.consume_request_budget(text[],integer[])', 'execute')
     or has_function_privilege('authenticated', 'public.claim_generation(text,integer,text)', 'execute')
     or has_table_privilege('authenticated', 'public.generation_leases', 'select') then
    raise exception 'Unexpected client privilege';
  end if;
end;
$$;
set local role service_role;
do $$
declare
  k text := repeat('a', 64);
  keys text[] := array['qa:ip:' || k, 'qa:token:' || k, 'qa:global'];
  slot text;
begin
  assert public.consume_request_budget(keys, array[1,2,3]) = 0;
  assert public.consume_request_budget(keys, array[1,2,3]) between 1 and 60;
  assert (select used from public.request_budgets where bucket = 'qa:global') = 1;
  assert public.consume_request_budget(array['read:ip:' || k], array[1]) = 0;
  update public.request_budgets set expires_at = now() - interval '1 second';
  assert public.consume_request_budget(keys, array[1,2,3]) = 0;
  slot := public.claim_generation('qa', 1, null);
  assert public.claim_generation('qa', 1, null) = 'busy';
  assert public.finish_generation(slot::uuid, false);
  slot := public.claim_generation('analytics', 1, k);
  assert public.claim_generation('analytics', 1, k) = 'pending';
  assert public.finish_generation(slot::uuid, true);
  assert public.claim_generation('analytics', 1, k) = 'cooldown';
  assert public.claim_generation('analytics', 1, repeat('b', 64))::uuid is not null;
  update public.generation_leases set expires_at = now() - interval '1 second';
  assert public.claim_generation('analytics', 1, k)::uuid is not null;
end;
$$;
rollback;
