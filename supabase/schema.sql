-- Family Coordination App Schema
-- Run this in the Supabase SQL editor to set up your database

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ─────────────────────────────────────────
-- families
-- ─────────────────────────────────────────
create table public.families (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  invite_code text unique not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz default now() not null
);

alter table public.families enable row level security;

create policy "Family members can read their family"
  on public.families for select
  using (
    id in (
      select family_id from public.profiles where id = auth.uid()
    )
  );

create policy "Family members can update family name"
  on public.families for update
  using (
    id in (
      select family_id from public.profiles where id = auth.uid()
    )
  );

create policy "Authenticated users can create families"
  on public.families for insert
  with check (auth.uid() is not null);

-- ─────────────────────────────────────────
-- profiles (extends auth.users)
-- ─────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  avatar_url text,
  family_id uuid references public.families(id) on delete set null,
  color text default '#2563eb' not null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.profiles enable row level security;

create policy "Users can read all profiles in their family"
  on public.profiles for select
  using (
    family_id in (
      select family_id from public.profiles where id = auth.uid()
    )
    or id = auth.uid()
  );

create policy "Users can update their own profile"
  on public.profiles for update
  using (id = auth.uid());

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (id = auth.uid());

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ─────────────────────────────────────────
-- calendar_connections
-- ─────────────────────────────────────────
create table public.calendar_connections (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.profiles(id) on delete cascade not null,
  provider text not null check (provider in ('google')),
  access_token text not null,
  refresh_token text,
  token_expiry timestamptz,
  privacy_default text default 'busy' not null check (privacy_default in ('busy', 'title', 'full')),
  created_at timestamptz default now() not null,
  unique (user_id, provider)
);

alter table public.calendar_connections enable row level security;

create policy "Users can manage their own connections"
  on public.calendar_connections for all
  using (user_id = auth.uid());

-- ─────────────────────────────────────────
-- calendar_events
-- ─────────────────────────────────────────
create table public.calendar_events (
  id uuid primary key default uuid_generate_v4(),
  family_id uuid references public.families(id) on delete cascade not null,
  user_id uuid references public.profiles(id) on delete cascade not null,
  source text default 'app' not null check (source in ('google', 'app')),
  external_id text,
  title text not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  all_day boolean default false not null,
  privacy text default 'busy' not null check (privacy in ('busy', 'title', 'full')),
  location text,
  notes text,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null,
  unique (user_id, source, external_id)
);

alter table public.calendar_events enable row level security;

create policy "Family members can read events"
  on public.calendar_events for select
  using (
    family_id in (
      select family_id from public.profiles where id = auth.uid()
    )
  );

create policy "Users can manage their own events"
  on public.calendar_events for insert
  with check (user_id = auth.uid());

create policy "Users can update their own events"
  on public.calendar_events for update
  using (user_id = auth.uid());

create policy "Users can delete their own events"
  on public.calendar_events for delete
  using (user_id = auth.uid());

create index calendar_events_family_time on public.calendar_events(family_id, start_time);

-- ─────────────────────────────────────────
-- person_pages
-- ─────────────────────────────────────────
create table public.person_pages (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.profiles(id) on delete cascade not null unique,
  about text,
  health_notes text,
  notes text,
  updated_at timestamptz default now() not null
);

alter table public.person_pages enable row level security;

create policy "Family members can read person pages"
  on public.person_pages for select
  using (
    user_id in (
      select id from public.profiles
      where family_id = (select family_id from public.profiles where id = auth.uid())
    )
  );

create policy "Users can manage their own person page"
  on public.person_pages for all
  using (user_id = auth.uid());

-- ─────────────────────────────────────────
-- trips
-- ─────────────────────────────────────────
create table public.trips (
  id uuid primary key default uuid_generate_v4(),
  family_id uuid references public.families(id) on delete cascade not null,
  destination text not null,
  start_date date not null,
  end_date date not null,
  traveler_ids uuid[] default '{}' not null,
  notes text,
  dining_notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now() not null,
  updated_at timestamptz default now() not null
);

alter table public.trips enable row level security;

create policy "Family members can read trips"
  on public.trips for select
  using (
    family_id in (
      select family_id from public.profiles where id = auth.uid()
    )
  );

create policy "Family members can create trips"
  on public.trips for insert
  with check (
    family_id in (
      select family_id from public.profiles where id = auth.uid()
    )
  );

create policy "Family members can update trips"
  on public.trips for update
  using (
    family_id in (
      select family_id from public.profiles where id = auth.uid()
    )
  );

create policy "Family members can delete trips"
  on public.trips for delete
  using (
    family_id in (
      select family_id from public.profiles where id = auth.uid()
    )
  );

-- ─────────────────────────────────────────
-- trip_flights
-- ─────────────────────────────────────────
create table public.trip_flights (
  id uuid primary key default uuid_generate_v4(),
  trip_id uuid references public.trips(id) on delete cascade not null,
  airline text,
  flight_number text,
  from_airport text,
  to_airport text,
  departure_time timestamptz,
  arrival_time timestamptz,
  confirmation_number text,
  created_at timestamptz default now() not null
);

alter table public.trip_flights enable row level security;

create policy "Family members can manage trip flights"
  on public.trip_flights for all
  using (
    trip_id in (
      select id from public.trips
      where family_id in (
        select family_id from public.profiles where id = auth.uid()
      )
    )
  );

-- ─────────────────────────────────────────
-- activity_feed
-- ─────────────────────────────────────────
create table public.activity_feed (
  id uuid primary key default uuid_generate_v4(),
  family_id uuid references public.families(id) on delete cascade not null,
  actor_id uuid references public.profiles(id) on delete cascade not null,
  type text not null,
  target_id uuid,
  target_type text,
  summary text not null,
  created_at timestamptz default now() not null
);

alter table public.activity_feed enable row level security;

create policy "Family members can read activity feed"
  on public.activity_feed for select
  using (
    family_id in (
      select family_id from public.profiles where id = auth.uid()
    )
  );

create policy "Authenticated users can insert activity"
  on public.activity_feed for insert
  with check (actor_id = auth.uid());

create index activity_feed_family_time on public.activity_feed(family_id, created_at desc);
