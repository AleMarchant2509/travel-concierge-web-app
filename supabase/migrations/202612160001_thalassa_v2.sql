create extension if not exists pgcrypto;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  destinations text[] not null default '{}',
  travelers integer not null default 2 check (travelers between 1 and 12),
  start_date date,
  end_date date,
  status text not null default 'draft'
    check (status in ('draft', 'planning', 'booked', 'archived')),
  budget_revision bigint not null default 0 check (budget_revision >= 0),
  import_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, import_key),
  check (start_date is null or end_date is null or end_date >= start_date)
);

create table public.travel_briefs (
  trip_id uuid primary key references public.trips(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object'),
  revision bigint not null default 1 check (revision > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.itineraries (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  version integer not null check (version > 0),
  title text not null,
  summary text not null,
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  created_at timestamptz not null default now(),
  unique (trip_id, version),
  unique (id, trip_id)
);

create table public.budget_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  itinerary_id uuid,
  line_key text not null,
  category text not null
    check (category in ('accommodation', 'transport', 'gastronomy', 'activities', 'other')),
  description text not null,
  destination text,
  day integer check (day is null or day > 0),
  quantity integer not null check (quantity between 0 and 1000),
  unit_label text not null,
  party_size integer not null check (party_size between 0 and 1000),
  party_label text not null,
  unit_price numeric(14, 2) not null check (unit_price between 0 and 100000),
  currency char(3) not null default 'EUR' check (currency = 'EUR'),
  source text not null,
  price_status text not null default 'estimated'
    check (price_status in ('estimated', 'quoted', 'confirmed')),
  is_optional boolean not null default false,
  is_removable boolean not null default false,
  is_custom boolean not null default false,
  is_removed boolean not null default false,
  manual_modified boolean not null default false,
  transport_options jsonb not null default '[]'::jsonb
    check (jsonb_typeof(transport_options) = 'array'),
  selected_option_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (trip_id, line_key),
  foreign key (itinerary_id, trip_id)
    references public.itineraries(id, trip_id) on delete set null (itinerary_id)
);

create table public.concierge_messages (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  message_id text not null,
  sequence integer not null check (sequence >= 0),
  role text not null check (role in ('user', 'assistant')),
  content text not null check (char_length(content) <= 12000),
  created_at timestamptz not null default now(),
  unique (trip_id, message_id),
  unique (trip_id, sequence)
);

create index trips_user_updated_idx on public.trips(user_id, updated_at desc);
create index budget_items_trip_idx on public.budget_items(trip_id, is_removed);
create index concierge_messages_trip_sequence_idx
  on public.concierge_messages(trip_id, sequence);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger trips_set_updated_at
before update on public.trips
for each row execute function public.set_updated_at();

create trigger briefs_set_updated_at
before update on public.travel_briefs
for each row execute function public.set_updated_at();

create trigger budget_items_set_updated_at
before update on public.budget_items
for each row execute function public.set_updated_at();

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles(id, email, full_name)
  values (
    new.id,
    new.email,
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.travel_briefs enable row level security;
alter table public.itineraries enable row level security;
alter table public.budget_items enable row level security;
alter table public.concierge_messages enable row level security;

create policy "Profiles are visible to their owner"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy "Profiles are editable by their owner"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy "Trips are visible to their owner"
  on public.trips for select to authenticated
  using (user_id = (select auth.uid()));
create policy "Trips can be created by their owner"
  on public.trips for insert to authenticated
  with check (user_id = (select auth.uid()));
create policy "Trips can be edited by their owner"
  on public.trips for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Trips can be deleted by their owner"
  on public.trips for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "Briefs are visible to their trip owner"
  on public.travel_briefs for select to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = travel_briefs.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Briefs can be created by their trip owner"
  on public.travel_briefs for insert to authenticated
  with check (exists (
    select 1 from public.trips
    where trips.id = travel_briefs.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Briefs can be edited by their trip owner"
  on public.travel_briefs for update to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = travel_briefs.trip_id and trips.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.trips
    where trips.id = travel_briefs.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Briefs can be deleted by their trip owner"
  on public.travel_briefs for delete to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = travel_briefs.trip_id and trips.user_id = (select auth.uid())
  ));

create policy "Itineraries are visible to their trip owner"
  on public.itineraries for select to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = itineraries.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Itineraries can be created by their trip owner"
  on public.itineraries for insert to authenticated
  with check (exists (
    select 1 from public.trips
    where trips.id = itineraries.trip_id and trips.user_id = (select auth.uid())
  ));

create policy "Budget items are visible to their trip owner"
  on public.budget_items for select to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = budget_items.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Budget items can be created by their trip owner"
  on public.budget_items for insert to authenticated
  with check (exists (
    select 1 from public.trips
    where trips.id = budget_items.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Budget items can be edited by their trip owner"
  on public.budget_items for update to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = budget_items.trip_id and trips.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.trips
    where trips.id = budget_items.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Budget items can be deleted by their trip owner"
  on public.budget_items for delete to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = budget_items.trip_id and trips.user_id = (select auth.uid())
  ));

create policy "Concierge messages are visible to their trip owner"
  on public.concierge_messages for select to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = concierge_messages.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Concierge messages can be created by their trip owner"
  on public.concierge_messages for insert to authenticated
  with check (exists (
    select 1 from public.trips
    where trips.id = concierge_messages.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Concierge messages can be edited by their trip owner"
  on public.concierge_messages for update to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = concierge_messages.trip_id and trips.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.trips
    where trips.id = concierge_messages.trip_id and trips.user_id = (select auth.uid())
  ));
create policy "Concierge messages can be deleted by their trip owner"
  on public.concierge_messages for delete to authenticated
  using (exists (
    select 1 from public.trips
    where trips.id = concierge_messages.trip_id and trips.user_id = (select auth.uid())
  ));

grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.trips to authenticated;
grant select, insert, update, delete on public.travel_briefs to authenticated;
grant select, insert on public.itineraries to authenticated;
grant select, insert, update, delete on public.budget_items to authenticated;
grant select, insert, update, delete on public.concierge_messages to authenticated;

create function public.create_trip_with_brief(
  p_name text,
  p_brief jsonb,
  p_import_key text default null
)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_trip_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if p_import_key is not null then
    select id into v_trip_id
    from public.trips
    where user_id = auth.uid() and import_key = p_import_key;
    if found then return v_trip_id; end if;
  end if;

  insert into public.trips(user_id, name, destinations, travelers, import_key)
  values (
    auth.uid(),
    btrim(p_name),
    array[coalesce(p_brief ->> 'destination', 'both')],
    coalesce((p_brief ->> 'travelers')::integer, 2),
    p_import_key
  )
  returning id into v_trip_id;

  insert into public.travel_briefs(trip_id, data)
  values (v_trip_id, p_brief);
  return v_trip_id;
end;
$$;

create function public.save_trip_brief(
  p_trip_id uuid,
  p_name text,
  p_brief jsonb,
  p_expected_revision bigint
)
returns bigint
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_revision bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_brief) <> 'object' then
    raise exception 'Invalid travel brief' using errcode = '22023';
  end if;

  select revision into v_revision
  from public.travel_briefs
  where trip_id = p_trip_id
  for update;
  if not found then raise exception 'Trip brief not found' using errcode = 'P0002'; end if;
  if v_revision <> p_expected_revision then
    raise exception 'BRIEF_VERSION_CONFLICT' using errcode = '40001';
  end if;

  update public.trips
  set name = coalesce(nullif(btrim(p_name), ''), name),
      destinations = array[coalesce(p_brief ->> 'destination', 'both')],
      travelers = coalesce((p_brief ->> 'travelers')::integer, travelers)
  where id = p_trip_id and user_id = auth.uid();
  if not found then raise exception 'Trip not found' using errcode = 'P0002'; end if;

  update public.travel_briefs
  set data = p_brief, revision = revision + 1
  where trip_id = p_trip_id
  returning revision into v_revision;
  return v_revision;
end;
$$;

create function public.save_trip_itinerary(
  p_trip_id uuid,
  p_expected_version integer,
  p_title text,
  p_summary text,
  p_content jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_current integer;
  v_version integer;
  v_itinerary_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_title is null or btrim(p_title) = '' or
     p_summary is null or btrim(p_summary) = '' then
    raise exception 'Invalid itinerary' using errcode = '22023';
  end if;

  perform 1 from public.trips
  where id = p_trip_id and user_id = auth.uid()
  for update;
  if not found then raise exception 'Trip not found' using errcode = 'P0002'; end if;

  select coalesce(max(version), 0) into v_current
  from public.itineraries where trip_id = p_trip_id;
  if v_current <> p_expected_version then
    raise exception 'ITINERARY_VERSION_CONFLICT' using errcode = '40001';
  end if;

  v_version := v_current + 1;
  insert into public.itineraries(trip_id, version, title, summary, content)
  values (p_trip_id, v_version, p_title, p_summary, p_content)
  returning id into v_itinerary_id;

  update public.trips set status = 'planning' where id = p_trip_id;
  return jsonb_build_object('id', v_itinerary_id, 'version', v_version);
end;
$$;

create function public.save_trip_budget(
  p_trip_id uuid,
  p_expected_revision bigint,
  p_items jsonb,
  p_active_keys text[]
)
returns bigint
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_revision bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select budget_revision into v_revision
  from public.trips
  where id = p_trip_id and user_id = auth.uid()
  for update;
  if not found then raise exception 'Trip not found' using errcode = 'P0002'; end if;
  if v_revision <> p_expected_revision then
    raise exception 'BUDGET_VERSION_CONFLICT' using errcode = '40001';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Invalid budget items' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 250 then
    raise exception 'Invalid budget items' using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_items) as items(item)
    where jsonb_typeof(item) is distinct from 'object'
       or not (item ? 'line_key')
       or not (item ? 'category')
       or not (item ? 'description')
       or not (item ? 'quantity')
       or not (item ? 'unit_label')
       or not (item ? 'party_size')
       or not (item ? 'party_label')
       or not (item ? 'unit_price')
       or not (item ? 'currency')
       or not (item ? 'source')
       or jsonb_typeof(item -> 'quantity') is distinct from 'number'
       or jsonb_typeof(item -> 'party_size') is distinct from 'number'
       or jsonb_typeof(item -> 'unit_price') not in ('number', 'string')
       or (
         jsonb_typeof(item -> 'unit_price') = 'string'
         and (item ->> 'unit_price') !~ '^[0-9]+([.][0-9]{1,2})?$'
       )
  ) then
    raise exception 'Invalid budget items' using errcode = '22023';
  end if;

  insert into public.budget_items(
    trip_id, itinerary_id, line_key, category, description, destination, day,
    quantity, unit_label, party_size, party_label, unit_price, currency, source,
    price_status, is_optional, is_removable, is_custom, is_removed,
    manual_modified, transport_options, selected_option_id
  )
  select
    p_trip_id, item.itinerary_id, item.line_key, item.category, item.description,
    item.destination, item.day, item.quantity, item.unit_label, item.party_size,
    item.party_label, item.unit_price, item.currency, item.source,
    coalesce(item.price_status, 'estimated'),
    coalesce(item.is_optional, false),
    coalesce(item.is_removable, false),
    coalesce(item.is_custom, false),
    coalesce(item.is_removed, false),
    coalesce(item.manual_modified, false), coalesce(item.transport_options, '[]'::jsonb),
    item.selected_option_id
  from jsonb_to_recordset(p_items) as item(
    itinerary_id uuid, line_key text, category text, description text,
    destination text, day integer, quantity integer, unit_label text,
    party_size integer, party_label text, unit_price numeric, currency text,
    source text, price_status text, is_optional boolean, is_removable boolean,
    is_custom boolean, is_removed boolean, manual_modified boolean,
    transport_options jsonb, selected_option_id text
  )
  on conflict (trip_id, line_key) do update set
    itinerary_id = excluded.itinerary_id,
    category = excluded.category,
    description = excluded.description,
    destination = excluded.destination,
    day = excluded.day,
    quantity = excluded.quantity,
    unit_label = excluded.unit_label,
    party_size = excluded.party_size,
    party_label = excluded.party_label,
    unit_price = excluded.unit_price,
    currency = excluded.currency,
    source = excluded.source,
    price_status = excluded.price_status,
    is_optional = excluded.is_optional,
    is_removable = excluded.is_removable,
    is_custom = excluded.is_custom,
    is_removed = excluded.is_removed,
    manual_modified = excluded.manual_modified,
    transport_options = excluded.transport_options,
    selected_option_id = excluded.selected_option_id;

  update public.budget_items
  set is_removed = true
  where trip_id = p_trip_id
    and not (line_key = any(coalesce(p_active_keys, array[]::text[])));

  update public.trips
  set budget_revision = budget_revision + 1
  where id = p_trip_id
  returning budget_revision into v_revision;
  return v_revision;
end;
$$;

create function public.duplicate_trip(p_trip_id uuid)
returns uuid
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_new_trip_id uuid;
  v_old_itinerary_id uuid;
  v_new_itinerary_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  insert into public.trips(user_id, name, destinations, travelers, start_date, end_date)
  select auth.uid(), left(name || ' copy', 100), destinations, travelers, start_date, end_date
  from public.trips
  where id = p_trip_id and user_id = auth.uid()
  returning id into v_new_trip_id;
  if v_new_trip_id is null then raise exception 'Trip not found' using errcode = 'P0002'; end if;

  insert into public.travel_briefs(trip_id, data)
  select v_new_trip_id, data from public.travel_briefs where trip_id = p_trip_id;

  select id into v_old_itinerary_id from public.itineraries
  where trip_id = p_trip_id order by version desc limit 1;

  if v_old_itinerary_id is not null then
    insert into public.itineraries(trip_id, version, title, summary, content)
    select v_new_trip_id, 1, title, summary, content
    from public.itineraries where id = v_old_itinerary_id
    returning id into v_new_itinerary_id;

    insert into public.budget_items(
      trip_id, itinerary_id, line_key, category, description, destination, day,
      quantity, unit_label, party_size, party_label, unit_price, currency, source,
      price_status, is_optional, is_removable, is_custom, is_removed,
      manual_modified, transport_options, selected_option_id
    )
    select
      v_new_trip_id, v_new_itinerary_id, line_key, category, description,
      destination, day, quantity, unit_label, party_size, party_label,
      unit_price, currency, source, price_status, is_optional, is_removable,
      is_custom, is_removed, manual_modified, transport_options, selected_option_id
    from public.budget_items
    where trip_id = p_trip_id and itinerary_id = v_old_itinerary_id;
  end if;
  return v_new_trip_id;
end;
$$;

create function public.import_local_trip(
  p_import_key text,
  p_name text,
  p_brief jsonb,
  p_itinerary jsonb,
  p_budget_items jsonb,
  p_messages jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_trip_id uuid;
  v_itinerary_id uuid;
  v_existing boolean := false;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_import_key is null or
     char_length(btrim(p_import_key)) = 0 or
     char_length(p_import_key) > 100 or
     char_length(btrim(p_import_key)) <> char_length(p_import_key) then
    raise exception 'Invalid local trip import key' using errcode = '22023';
  end if;
  if p_brief is null or jsonb_typeof(p_brief) is distinct from 'object' or
     p_itinerary is null or jsonb_typeof(p_itinerary) is distinct from 'object' or
     p_budget_items is null or jsonb_typeof(p_budget_items) is distinct from 'array' or
     p_messages is null or jsonb_typeof(p_messages) is distinct from 'array' then
    raise exception 'Invalid local trip snapshot' using errcode = '22023';
  end if;
  if jsonb_array_length(p_budget_items) > 250 or
     jsonb_array_length(p_messages) > 200 then
    raise exception 'Invalid local trip snapshot' using errcode = '22023';
  end if;
  if jsonb_typeof(p_itinerary -> 'title') is distinct from 'string' or
     btrim(p_itinerary ->> 'title') = '' or
     jsonb_typeof(p_itinerary -> 'summary') is distinct from 'string' or
     btrim(p_itinerary ->> 'summary') = '' then
    raise exception 'Invalid local trip itinerary' using errcode = '22023';
  end if;
  if exists (
    select 1
    from jsonb_array_elements(p_budget_items) as items(item)
    where jsonb_typeof(item) is distinct from 'object'
       or not (item ? 'line_key')
       or not (item ? 'category')
       or not (item ? 'description')
       or not (item ? 'quantity')
       or not (item ? 'unit_label')
       or not (item ? 'party_size')
       or not (item ? 'party_label')
       or not (item ? 'unit_price')
       or not (item ? 'currency')
       or not (item ? 'source')
       or jsonb_typeof(item -> 'quantity') is distinct from 'number'
       or jsonb_typeof(item -> 'party_size') is distinct from 'number'
       or jsonb_typeof(item -> 'unit_price') not in ('number', 'string')
       or (
         jsonb_typeof(item -> 'unit_price') = 'string'
         and (item ->> 'unit_price') !~ '^[0-9]+([.][0-9]{1,2})?$'
       )
  ) then
    raise exception 'Invalid local trip budget items' using errcode = '22023';
  end if;

  select id into v_trip_id from public.trips
  where user_id = auth.uid() and import_key = p_import_key;
  if found then
    return jsonb_build_object('trip_id', v_trip_id, 'imported', false);
  end if;

  insert into public.trips(user_id, name, destinations, travelers, import_key)
  values (
    auth.uid(), btrim(p_name),
    array[coalesce(p_brief ->> 'destination', 'both')],
    coalesce((p_brief ->> 'travelers')::integer, 2),
    p_import_key
  )
  on conflict (user_id, import_key) do nothing
  returning id into v_trip_id;
  if v_trip_id is null then
    select id into v_trip_id from public.trips
    where user_id = auth.uid() and import_key = p_import_key;
    return jsonb_build_object('trip_id', v_trip_id, 'imported', false);
  end if;

  insert into public.travel_briefs(trip_id, data) values (v_trip_id, p_brief);
  insert into public.itineraries(trip_id, version, title, summary, content)
  values (
    v_trip_id, 1, p_itinerary ->> 'title', p_itinerary ->> 'summary', p_itinerary
  )
  returning id into v_itinerary_id;

  insert into public.budget_items(
    trip_id, itinerary_id, line_key, category, description, destination, day,
    quantity, unit_label, party_size, party_label, unit_price, currency, source,
    price_status, is_optional, is_removable, is_custom, is_removed,
    manual_modified, transport_options, selected_option_id
  )
  select
    v_trip_id, v_itinerary_id, item.line_key, item.category, item.description,
    item.destination, item.day, item.quantity, item.unit_label, item.party_size,
    item.party_label, item.unit_price, item.currency, item.source,
    coalesce(item.price_status, 'estimated'),
    coalesce(item.is_optional, false),
    coalesce(item.is_removable, false),
    coalesce(item.is_custom, false),
    coalesce(item.is_removed, false),
    coalesce(item.manual_modified, false),
    coalesce(item.transport_options, '[]'::jsonb),
    item.selected_option_id
  from jsonb_to_recordset(p_budget_items) as item(
    line_key text, category text, description text, destination text,
    day integer, quantity integer, unit_label text, party_size integer,
    party_label text, unit_price numeric, currency text, source text,
    price_status text, is_optional boolean, is_removable boolean,
    is_custom boolean, is_removed boolean, manual_modified boolean,
    transport_options jsonb, selected_option_id text
  );

  insert into public.concierge_messages(trip_id, message_id, sequence, role, content)
  select v_trip_id, message.message_id, message.sequence, message.role, message.content
  from jsonb_to_recordset(p_messages) as message(
    message_id text, sequence integer, role text, content text
  );

  update public.trips set status = 'planning', budget_revision = 1 where id = v_trip_id;
  return jsonb_build_object('trip_id', v_trip_id, 'imported', true);
end;
$$;

revoke all on function public.create_trip_with_brief(text, jsonb, text) from public, anon;
revoke all on function public.save_trip_brief(uuid, text, jsonb, bigint) from public, anon;
revoke all on function public.save_trip_itinerary(uuid, integer, text, text, jsonb) from public, anon;
revoke all on function public.save_trip_budget(uuid, bigint, jsonb, text[]) from public, anon;
revoke all on function public.duplicate_trip(uuid) from public, anon;
revoke all on function public.import_local_trip(text, text, jsonb, jsonb, jsonb, jsonb) from public, anon;

grant execute on function public.create_trip_with_brief(text, jsonb, text) to authenticated;
grant execute on function public.save_trip_brief(uuid, text, jsonb, bigint) to authenticated;

alter table public.trips
  add constraint trips_import_key_shape
  check (import_key is null or char_length(import_key) between 1 and 100);

create policy "Itineraries can be edited by their trip owner"
  on public.itineraries for update to authenticated
  using (exists (
    select 1
    from public.trips
    where trips.id = itineraries.trip_id
      and trips.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1
    from public.trips
    where trips.id = itineraries.trip_id
      and trips.user_id = (select auth.uid())
  ));

create policy "Itineraries can be deleted by their trip owner"
  on public.itineraries for delete to authenticated
  using (exists (
    select 1
    from public.trips
    where trips.id = itineraries.trip_id
      and trips.user_id = (select auth.uid())
  ));

revoke all on table
  public.profiles,
  public.trips,
  public.travel_briefs,
  public.itineraries,
  public.budget_items,
  public.concierge_messages
  from anon, authenticated, public;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.trips to authenticated;
grant select, insert, update, delete on public.travel_briefs to authenticated;
grant select, insert, update, delete on public.itineraries to authenticated;
grant select, insert, update, delete on public.budget_items to authenticated;
grant select, insert, update, delete on public.concierge_messages to authenticated;
grant execute on function public.save_trip_itinerary(uuid, integer, text, text, jsonb) to authenticated;
grant execute on function public.save_trip_budget(uuid, bigint, jsonb, text[]) to authenticated;
grant execute on function public.duplicate_trip(uuid) to authenticated;
grant execute on function public.import_local_trip(text, text, jsonb, jsonb, jsonb, jsonb) to authenticated;
