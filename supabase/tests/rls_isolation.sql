begin;

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '00000000-0000-4000-8000-000000000101',
    'authenticated', 'authenticated', 'rls-owner-a@example.invalid', '',
    now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'authenticated', 'authenticated', 'rls-owner-b@example.invalid', '',
    now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  )
on conflict (id) do nothing;

insert into public.trips(id, user_id, name)
values (
  '00000000-0000-4000-8000-000000000201',
  '00000000-0000-4000-8000-000000000101',
  'RLS isolation fixture'
);

insert into public.travel_briefs(trip_id, data)
values (
  '00000000-0000-4000-8000-000000000201',
  '{"destination":"greece","days":7,"travelers":2,"month":"June","tier":"refined","pace":"balanced","styles":[],"notes":""}'::jsonb
);

insert into public.itineraries(id, trip_id, version, title, summary, content)
values (
  '00000000-0000-4000-8000-000000000301',
  '00000000-0000-4000-8000-000000000201',
  1,
  'Fixture itinerary',
  'Fixture summary',
  '{}'::jsonb
);

insert into public.budget_items(
  trip_id, itinerary_id, line_key, category, description, quantity,
  unit_label, party_size, party_label, unit_price, source
)
values (
  '00000000-0000-4000-8000-000000000201',
  '00000000-0000-4000-8000-000000000301',
  'fixture-room',
  'accommodation',
  'Fixture hotel',
  1,
  'night',
  1,
  'room',
  1.00,
  'Fixture estimate'
);

insert into public.concierge_messages(trip_id, message_id, sequence, role, content)
values (
  '00000000-0000-4000-8000-000000000201',
  'fixture-message',
  0,
  'user',
  'Fixture conversation'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000102', true);

do $$
declare
  v_rows integer;
begin
  if exists (
    select 1 from public.trips
    where id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: another user can read a trip';
  end if;

  if exists (
    select 1 from public.travel_briefs
    where trip_id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: another user can read a travel brief';
  end if;
  if exists (
    select 1 from public.itineraries
    where trip_id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: another user can read an itinerary';
  end if;
  if exists (
    select 1 from public.budget_items
    where trip_id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: another user can read budget items';
  end if;
  if exists (
    select 1 from public.concierge_messages
    where trip_id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: another user can read a concierge conversation';
  end if;
  if exists (
    select 1 from public.profiles
    where id = '00000000-0000-4000-8000-000000000101'
  ) then
    raise exception 'RLS failure: another user can read a profile';
  end if;

  update public.trips
  set name = 'Unauthorized change'
  where id = '00000000-0000-4000-8000-000000000201';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'RLS failure: another user can update a trip';
  end if;

  delete from public.trips
  where id = '00000000-0000-4000-8000-000000000201';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'RLS failure: another user can delete a trip';
  end if;

  update public.itineraries
  set title = 'Unauthorized change'
  where id = '00000000-0000-4000-8000-000000000301';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'RLS failure: another user can update an itinerary';
  end if;

  delete from public.itineraries
  where id = '00000000-0000-4000-8000-000000000301';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'RLS failure: another user can delete an itinerary';
  end if;

  update public.budget_items
  set description = 'Unauthorized change'
  where trip_id = '00000000-0000-4000-8000-000000000201'
    and line_key = 'fixture-room';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'RLS failure: another user can update a budget item';
  end if;

  delete from public.budget_items
  where trip_id = '00000000-0000-4000-8000-000000000201'
    and line_key = 'fixture-room';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'RLS failure: another user can delete a budget item';
  end if;

  update public.concierge_messages
  set content = 'Unauthorized change'
  where trip_id = '00000000-0000-4000-8000-000000000201'
    and message_id = 'fixture-message';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'RLS failure: another user can update a concierge message';
  end if;

  delete from public.concierge_messages
  where trip_id = '00000000-0000-4000-8000-000000000201'
    and message_id = 'fixture-message';
  get diagnostics v_rows = row_count;
  if v_rows <> 0 then
    raise exception 'RLS failure: another user can delete a concierge message';
  end if;

  begin
    insert into public.concierge_messages(trip_id, message_id, sequence, role, content)
    values (
      '00000000-0000-4000-8000-000000000201',
      'unauthorized-message',
      1,
      'user',
      'must not be inserted'
    );
    raise exception 'RLS failure: another user can insert a concierge message';
  exception
    when insufficient_privilege then null;
  end;
end;
$$;

reset role;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{}', true);

do $$
begin
  begin
    perform 1 from public.trips
    where id = '00000000-0000-4000-8000-000000000201';
    raise exception 'RLS failure: anon can access trips';
  exception when insufficient_privilege then null;
  end;

  begin
    perform 1 from public.itineraries
    where id = '00000000-0000-4000-8000-000000000301';
    raise exception 'RLS failure: anon can access itineraries';
  exception when insufficient_privilege then null;
  end;

  begin
    perform 1 from public.budget_items
    where trip_id = '00000000-0000-4000-8000-000000000201'
      and line_key = 'fixture-room';
    raise exception 'RLS failure: anon can access budget items';
  exception when insufficient_privilege then null;
  end;

  begin
    perform 1 from public.concierge_messages
    where trip_id = '00000000-0000-4000-8000-000000000201'
      and message_id = 'fixture-message';
    raise exception 'RLS failure: anon can access concierge messages';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000101', true);
do $$
begin
  if not exists (
    select 1 from public.trips
    where id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: the owner cannot read their trip';
  end if;
  if not exists (
    select 1 from public.travel_briefs
    where trip_id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: the owner cannot read their travel brief';
  end if;
  if not exists (
    select 1 from public.itineraries
    where trip_id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: the owner cannot read their itinerary';
  end if;
  if not exists (
    select 1 from public.budget_items
    where trip_id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: the owner cannot read their budget';
  end if;
  if not exists (
    select 1 from public.concierge_messages
    where trip_id = '00000000-0000-4000-8000-000000000201'
  ) then
    raise exception 'RLS failure: the owner cannot read their concierge messages';
  end if;
end;
$$;

rollback;
