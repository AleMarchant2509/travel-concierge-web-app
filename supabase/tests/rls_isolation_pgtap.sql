begin;

select plan(42);

insert into auth.users (
  id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at
)
values
  (
    '00000000-0000-4000-8000-000000000101',
    'authenticated', 'authenticated', 'rls-pgtap-owner-a@example.invalid', '',
    now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  ),
  (
    '00000000-0000-4000-8000-000000000102',
    'authenticated', 'authenticated', 'rls-pgtap-owner-b@example.invalid', '',
    now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  )
on conflict (id) do nothing;

insert into public.trips(id, user_id, name)
values (
  '00000000-0000-4000-8000-000000000201',
  '00000000-0000-4000-8000-000000000101',
  'pgTAP RLS fixture'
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
  'pgTAP fixture itinerary',
  'pgTAP fixture summary',
  '{}'::jsonb
);

insert into public.budget_items(
  trip_id, itinerary_id, line_key, category, description, quantity,
  unit_label, party_size, party_label, unit_price, source
)
values (
  '00000000-0000-4000-8000-000000000201',
  '00000000-0000-4000-8000-000000000301',
  'pgtap-fixture-room',
  'accommodation',
  'pgTAP fixture hotel',
  1,
  'night',
  1,
  'room',
  1.00,
  'pgTAP fixture estimate'
);

insert into public.concierge_messages(trip_id, message_id, sequence, role, content)
values (
  '00000000-0000-4000-8000-000000000201',
  'pgtap-fixture-message',
  0,
  'user',
  'pgTAP fixture conversation'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.profiles'::regclass),
  'RLS is enabled on profiles'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.trips'::regclass),
  'RLS is enabled on trips'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.travel_briefs'::regclass),
  'RLS is enabled on travel briefs'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.itineraries'::regclass),
  'RLS is enabled on itineraries'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.budget_items'::regclass),
  'RLS is enabled on budget items'
);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.concierge_messages'::regclass),
  'RLS is enabled on concierge messages'
);

set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000101';
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000101","role":"authenticated"}';

select is(
  (select count(*) from public.profiles where id = '00000000-0000-4000-8000-000000000101'),
  1::bigint,
  'an owner can read their profile'
);
select is(
  (select count(*) from public.trips where id = '00000000-0000-4000-8000-000000000201'),
  1::bigint,
  'an owner can read their trip'
);
select is(
  (select count(*) from public.travel_briefs where trip_id = '00000000-0000-4000-8000-000000000201'),
  1::bigint,
  'an owner can read their travel brief'
);
select is(
  (select count(*) from public.itineraries where trip_id = '00000000-0000-4000-8000-000000000201'),
  1::bigint,
  'an owner can read their itinerary'
);
select is(
  (select count(*) from public.budget_items where trip_id = '00000000-0000-4000-8000-000000000201'),
  1::bigint,
  'an owner can read their budget'
);
select is(
  (select count(*) from public.concierge_messages where trip_id = '00000000-0000-4000-8000-000000000201'),
  1::bigint,
  'an owner can read their concierge conversation'
);

select lives_ok(
  $owner_crud$
  do $body$
  declare
    v_rows integer;
  begin
    update public.profiles
    set full_name = 'Owner A'
    where id = '00000000-0000-4000-8000-000000000101';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not update their profile'; end if;

    update public.trips
    set name = 'Owner-updated trip'
    where id = '00000000-0000-4000-8000-000000000201';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not update their trip'; end if;

    update public.travel_briefs
    set data = data || '{"notes":"Owner-updated brief"}'::jsonb
    where trip_id = '00000000-0000-4000-8000-000000000201';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not update their brief'; end if;

    update public.itineraries
    set summary = 'Owner-updated itinerary'
    where id = '00000000-0000-4000-8000-000000000301';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not update their itinerary'; end if;

    update public.budget_items
    set description = 'Owner-updated budget item'
    where trip_id = '00000000-0000-4000-8000-000000000201'
      and line_key = 'pgtap-fixture-room';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not update their budget item'; end if;

    update public.concierge_messages
    set content = 'Owner-updated message'
    where trip_id = '00000000-0000-4000-8000-000000000201'
      and message_id = 'pgtap-fixture-message';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not update their concierge message'; end if;

    insert into public.trips(id, user_id, name)
    values (
      '00000000-0000-4000-8000-000000000202',
      '00000000-0000-4000-8000-000000000101',
      'Owner CRUD fixture'
    );
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not create a trip'; end if;

    insert into public.travel_briefs(trip_id, data)
    values (
      '00000000-0000-4000-8000-000000000202',
      '{"destination":"greece","days":3,"travelers":1,"month":"June","tier":"essential","pace":"balanced","styles":[],"notes":""}'::jsonb
    );
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not create a brief'; end if;

    insert into public.itineraries(id, trip_id, version, title, summary, content)
    values (
      '00000000-0000-4000-8000-000000000302',
      '00000000-0000-4000-8000-000000000202',
      1,
      'Owner CRUD itinerary',
      'Owner CRUD summary',
      '{}'::jsonb
    );
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not create an itinerary'; end if;

    insert into public.budget_items(
      trip_id, itinerary_id, line_key, category, description, quantity,
      unit_label, party_size, party_label, unit_price, source
    )
    values (
      '00000000-0000-4000-8000-000000000202',
      '00000000-0000-4000-8000-000000000302',
      'owner-crud-room',
      'accommodation',
      'Owner CRUD hotel',
      1,
      'night',
      1,
      'room',
      1.00,
      'pgTAP owner estimate'
    );
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not create a budget item'; end if;

    insert into public.concierge_messages(trip_id, message_id, sequence, role, content)
    values (
      '00000000-0000-4000-8000-000000000202',
      'owner-crud-message',
      1,
      'user',
      'Owner CRUD message'
    );
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not create a concierge message'; end if;

    delete from public.concierge_messages
    where trip_id = '00000000-0000-4000-8000-000000000202'
      and message_id = 'owner-crud-message';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not delete a concierge message'; end if;

    delete from public.budget_items
    where trip_id = '00000000-0000-4000-8000-000000000202'
      and line_key = 'owner-crud-room';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not delete a budget item'; end if;

    delete from public.itineraries
    where id = '00000000-0000-4000-8000-000000000302';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not delete an itinerary'; end if;

    delete from public.travel_briefs
    where trip_id = '00000000-0000-4000-8000-000000000202';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not delete a brief'; end if;

    delete from public.trips
    where id = '00000000-0000-4000-8000-000000000202';
    get diagnostics v_rows = row_count;
    if v_rows <> 1 then raise exception 'Owner could not delete a trip'; end if;
  end;
  $body$;
  $owner_crud$,
  'an owner can create, update and delete their own planning records'
);

select lives_ok(
  $profile_lifecycle$
  do $body$
  declare
    v_rows integer;
  begin
    if has_table_privilege('authenticated', 'public.profiles', 'INSERT')
      or has_table_privilege('authenticated', 'public.profiles', 'DELETE') then
      raise exception 'authenticated retains direct INSERT or DELETE privileges on profiles';
    end if;

    if exists (
      select 1
      from (values
        ('public.profiles'::text),
        ('public.trips'),
        ('public.travel_briefs'),
        ('public.itineraries'),
        ('public.budget_items'),
        ('public.concierge_messages')
      ) as app_table(table_name)
      where has_table_privilege('authenticated', table_name, 'TRUNCATE')
        or has_table_privilege('authenticated', table_name, 'REFERENCES')
        or has_table_privilege('authenticated', table_name, 'TRIGGER')
        or has_table_privilege('authenticated', table_name, 'MAINTAIN')
    ) then
      raise exception 'authenticated retains unintended table privileges on application tables';
    end if;

    begin
      insert into public.profiles(id, email, full_name)
      values (
        '00000000-0000-4000-8000-000000000103',
        'unauthorized-profile@example.invalid',
        'Unauthorized'
      );
      raise exception 'RLS failure: authenticated user created a profile directly';
    exception when insufficient_privilege then null;
    end;

    begin
      delete from public.profiles
      where id = '00000000-0000-4000-8000-000000000101';
      get diagnostics v_rows = row_count;
      if v_rows <> 0 then
        raise exception 'RLS failure: authenticated user deleted a profile directly';
      end if;
    exception when insufficient_privilege then null;
    end;
  end;
  $body$;
  $profile_lifecycle$,
  'profile lifecycle and application table privileges are least-privilege'
);

set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000102';
set local request.jwt.claims = '{"sub":"00000000-0000-4000-8000-000000000102","role":"authenticated"}';

select is(
  (select count(*) from public.profiles where id = '00000000-0000-4000-8000-000000000101'),
  0::bigint,
  'another user cannot read a profile'
);
select is(
  (select count(*) from public.trips where id = '00000000-0000-4000-8000-000000000201'),
  0::bigint,
  'another user cannot read a trip'
);
select is(
  (select count(*) from public.travel_briefs where trip_id = '00000000-0000-4000-8000-000000000201'),
  0::bigint,
  'another user cannot read a travel brief'
);
select is(
  (select count(*) from public.itineraries where trip_id = '00000000-0000-4000-8000-000000000201'),
  0::bigint,
  'another user cannot read an itinerary'
);
select is(
  (select count(*) from public.budget_items where trip_id = '00000000-0000-4000-8000-000000000201'),
  0::bigint,
  'another user cannot read budget items'
);
select is(
  (select count(*) from public.concierge_messages where trip_id = '00000000-0000-4000-8000-000000000201'),
  0::bigint,
  'another user cannot read concierge messages'
);

with changed as (
    update public.profiles set full_name = 'Unauthorized change'
    where id = '00000000-0000-4000-8000-000000000101' returning 1
  )
select is((select count(*) from changed),
  0::bigint,
  'another user cannot update a profile'
);
with changed as (
    update public.trips set name = 'Unauthorized change'
    where id = '00000000-0000-4000-8000-000000000201' returning 1
  )
select is((select count(*) from changed),
  0::bigint,
  'another user cannot update a trip'
);
with changed as (
    update public.travel_briefs set data = data || '{"notes":"Unauthorized"}'::jsonb
    where trip_id = '00000000-0000-4000-8000-000000000201' returning 1
  )
select is((select count(*) from changed),
  0::bigint,
  'another user cannot update a travel brief'
);
with changed as (
    update public.itineraries set title = 'Unauthorized change'
    where id = '00000000-0000-4000-8000-000000000301' returning 1
  )
select is((select count(*) from changed),
  0::bigint,
  'another user cannot update an itinerary'
);
with changed as (
    update public.budget_items set description = 'Unauthorized change'
    where trip_id = '00000000-0000-4000-8000-000000000201'
      and line_key = 'pgtap-fixture-room' returning 1
  )
select is((select count(*) from changed),
  0::bigint,
  'another user cannot update a budget item'
);
with changed as (
    update public.concierge_messages set content = 'Unauthorized change'
    where trip_id = '00000000-0000-4000-8000-000000000201'
      and message_id = 'pgtap-fixture-message' returning 1
  )
select is((select count(*) from changed),
  0::bigint,
  'another user cannot update a concierge message'
);

with removed as (
    delete from public.trips
    where id = '00000000-0000-4000-8000-000000000201' returning 1
  )
select is((select count(*) from removed),
  0::bigint,
  'another user cannot delete a trip'
);
with removed as (
    delete from public.travel_briefs
    where trip_id = '00000000-0000-4000-8000-000000000201' returning 1
  )
select is((select count(*) from removed),
  0::bigint,
  'another user cannot delete a travel brief'
);
with removed as (
    delete from public.itineraries
    where id = '00000000-0000-4000-8000-000000000301' returning 1
  )
select is((select count(*) from removed),
  0::bigint,
  'another user cannot delete an itinerary'
);
with removed as (
    delete from public.budget_items
    where trip_id = '00000000-0000-4000-8000-000000000201'
      and line_key = 'pgtap-fixture-room' returning 1
  )
select is((select count(*) from removed),
  0::bigint,
  'another user cannot delete a budget item'
);
with removed as (
    delete from public.concierge_messages
    where trip_id = '00000000-0000-4000-8000-000000000201'
      and message_id = 'pgtap-fixture-message' returning 1
  )
select is((select count(*) from removed),
  0::bigint,
  'another user cannot delete a concierge message'
);

select throws_ok(
  $$ insert into public.trips(id, user_id, name)
     values ('00000000-0000-4000-8000-000000000203',
             '00000000-0000-4000-8000-000000000101', 'Unauthorized trip') $$,
  '42501',
  null,
  'another user cannot create a trip owned by someone else'
);
select throws_ok(
  $$ insert into public.travel_briefs(trip_id, data)
     values ('00000000-0000-4000-8000-000000000201', '{"destination":"greece"}') $$,
  '42501',
  null,
  'another user cannot create a brief on someone else''s trip'
);
select throws_ok(
  $$ insert into public.itineraries(id, trip_id, version, title, summary, content)
     values ('00000000-0000-4000-8000-000000000303',
             '00000000-0000-4000-8000-000000000201', 2,
             'Unauthorized itinerary', 'Unauthorized summary', '{}') $$,
  '42501',
  null,
  'another user cannot create an itinerary on someone else''s trip'
);
select throws_ok(
  $$ insert into public.budget_items(
       trip_id, itinerary_id, line_key, category, description, quantity,
       unit_label, party_size, party_label, unit_price, source
     )
     values (
       '00000000-0000-4000-8000-000000000201',
       '00000000-0000-4000-8000-000000000301',
       'unauthorized-budget', 'accommodation', 'Unauthorized budget',
       1, 'night', 1, 'room', 1.00, 'RLS test'
     ) $$,
  '42501',
  null,
  'another user cannot create a budget item on someone else''s trip'
);
select throws_ok(
  $$ insert into public.concierge_messages(trip_id, message_id, sequence, role, content)
     values ('00000000-0000-4000-8000-000000000201',
             'unauthorized-pgtap-message', 1, 'user', 'Unauthorized') $$,
  '42501',
  null,
  'another user cannot create a concierge message on someone else''s trip'
);

reset role;

select ok(
  not has_table_privilege('anon', 'public.profiles', 'SELECT')
  and not has_table_privilege('anon', 'public.profiles', 'INSERT')
  and not has_table_privilege('anon', 'public.profiles', 'UPDATE')
  and not has_table_privilege('anon', 'public.profiles', 'DELETE'),
  'anon has no privileges on profiles'
);
select ok(
  not has_table_privilege('anon', 'public.trips', 'SELECT')
  and not has_table_privilege('anon', 'public.trips', 'INSERT')
  and not has_table_privilege('anon', 'public.trips', 'UPDATE')
  and not has_table_privilege('anon', 'public.trips', 'DELETE'),
  'anon has no privileges on trips'
);
select ok(
  not has_table_privilege('anon', 'public.travel_briefs', 'SELECT')
  and not has_table_privilege('anon', 'public.travel_briefs', 'INSERT')
  and not has_table_privilege('anon', 'public.travel_briefs', 'UPDATE')
  and not has_table_privilege('anon', 'public.travel_briefs', 'DELETE'),
  'anon has no privileges on travel briefs'
);
select ok(
  not has_table_privilege('anon', 'public.itineraries', 'SELECT')
  and not has_table_privilege('anon', 'public.itineraries', 'INSERT')
  and not has_table_privilege('anon', 'public.itineraries', 'UPDATE')
  and not has_table_privilege('anon', 'public.itineraries', 'DELETE'),
  'anon has no privileges on itineraries'
);
select ok(
  not has_table_privilege('anon', 'public.budget_items', 'SELECT')
  and not has_table_privilege('anon', 'public.budget_items', 'INSERT')
  and not has_table_privilege('anon', 'public.budget_items', 'UPDATE')
  and not has_table_privilege('anon', 'public.budget_items', 'DELETE'),
  'anon has no privileges on budget items'
);
select ok(
  not has_table_privilege('anon', 'public.concierge_messages', 'SELECT')
  and not has_table_privilege('anon', 'public.concierge_messages', 'INSERT')
  and not has_table_privilege('anon', 'public.concierge_messages', 'UPDATE')
  and not has_table_privilege('anon', 'public.concierge_messages', 'DELETE'),
  'anon has no privileges on concierge messages'
);

select * from finish();
rollback;
