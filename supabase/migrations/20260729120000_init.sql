-- GraviRoutes schema + RLS
-- Run in Supabase SQL editor or via CLI

create extension if not exists "pgcrypto";

-- Roles
create type public.user_role as enum ('admin', 'driver');
create type public.route_status as enum ('draft', 'active', 'done');
create type public.stop_status as enum ('pending', 'navigating', 'arrived', 'done');

-- Profiles
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role public.user_role not null default 'driver',
  display_name text not null default '',
  created_at timestamptz not null default now()
);

-- Vehicles
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  plate text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Routes
create table public.routes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  status public.route_status not null default 'draft',
  sort_order integer not null default 0,
  scheduled_date date,
  created_at timestamptz not null default now()
);

-- Route stops
create table public.route_stops (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes (id) on delete cascade,
  sort_order integer not null default 0,
  label text not null,
  address text not null,
  lat double precision not null,
  lng double precision not null,
  status public.stop_status not null default 'pending',
  created_at timestamptz not null default now()
);

create index route_stops_route_id_idx on public.route_stops (route_id, sort_order);

-- Assignments (route + vehicle + driver)
create table public.assignments (
  id uuid primary key default gen_random_uuid(),
  route_id uuid not null references public.routes (id) on delete cascade,
  vehicle_id uuid not null references public.vehicles (id) on delete restrict,
  driver_id uuid not null references public.profiles (id) on delete restrict,
  assigned_date date not null default (current_date),
  active_stop_index integer not null default 0,
  created_at timestamptz not null default now(),
  unique (route_id, assigned_date)
);

create index assignments_driver_id_idx on public.assignments (driver_id);
create index assignments_vehicle_id_idx on public.assignments (vehicle_id);

-- Stop sessions (timer records)
create table public.stop_sessions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments (id) on delete cascade,
  stop_id uuid not null references public.route_stops (id) on delete cascade,
  arrived_at timestamptz not null default now(),
  departed_at timestamptz,
  duration_seconds integer,
  created_at timestamptz not null default now()
);

create index stop_sessions_assignment_id_idx on public.stop_sessions (assignment_id);

-- Live vehicle locations
create table public.vehicle_locations (
  vehicle_id uuid primary key references public.vehicles (id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id)
);

-- Auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, display_name)
  values (
    new.id,
    coalesce((new.raw_user_meta_data->>'role')::public.user_role, 'driver'),
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1), 'Usuario')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helpers
create or replace function public.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- RLS
alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.routes enable row level security;
alter table public.route_stops enable row level security;
alter table public.assignments enable row level security;
alter table public.stop_sessions enable row level security;
alter table public.vehicle_locations enable row level security;

-- Profiles
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

create policy "profiles_update_own_or_admin"
  on public.profiles for update
  using (id = auth.uid() or public.is_admin());

create policy "profiles_insert_admin"
  on public.profiles for insert
  with check (public.is_admin() or id = auth.uid());

-- Vehicles
create policy "vehicles_admin_all"
  on public.vehicles for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "vehicles_driver_select_assigned"
  on public.vehicles for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.assignments a
      where a.vehicle_id = vehicles.id and a.driver_id = auth.uid()
    )
  );

-- Routes
create policy "routes_admin_all"
  on public.routes for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "routes_driver_select_assigned"
  on public.routes for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.assignments a
      where a.route_id = routes.id and a.driver_id = auth.uid()
    )
  );

-- Route stops
create policy "route_stops_admin_all"
  on public.route_stops for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "route_stops_driver_select"
  on public.route_stops for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.assignments a
      where a.route_id = route_stops.route_id and a.driver_id = auth.uid()
    )
  );

create policy "route_stops_driver_update_status"
  on public.route_stops for update
  using (
    exists (
      select 1 from public.assignments a
      where a.route_id = route_stops.route_id and a.driver_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.assignments a
      where a.route_id = route_stops.route_id and a.driver_id = auth.uid()
    )
  );

-- Assignments
create policy "assignments_admin_all"
  on public.assignments for all
  using (public.is_admin())
  with check (public.is_admin());

create policy "assignments_driver_select_own"
  on public.assignments for select
  using (driver_id = auth.uid() or public.is_admin());

create policy "assignments_driver_update_own"
  on public.assignments for update
  using (driver_id = auth.uid())
  with check (driver_id = auth.uid());

-- Stop sessions: drivers write own; admins read all; drivers can read own (resume timer)
create policy "stop_sessions_admin_select"
  on public.stop_sessions for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.assignments a
      where a.id = stop_sessions.assignment_id and a.driver_id = auth.uid()
    )
  );

create policy "stop_sessions_driver_insert"
  on public.stop_sessions for insert
  with check (
    exists (
      select 1 from public.assignments a
      where a.id = assignment_id and a.driver_id = auth.uid()
    )
  );

create policy "stop_sessions_driver_update"
  on public.stop_sessions for update
  using (
    exists (
      select 1 from public.assignments a
      where a.id = stop_sessions.assignment_id and a.driver_id = auth.uid()
    )
  );

create policy "stop_sessions_admin_all"
  on public.stop_sessions for all
  using (public.is_admin())
  with check (public.is_admin());

-- Vehicle locations
create policy "vehicle_locations_admin_select"
  on public.vehicle_locations for select
  using (public.is_admin() or updated_by = auth.uid());

create policy "vehicle_locations_driver_upsert"
  on public.vehicle_locations for insert
  with check (
    exists (
      select 1 from public.assignments a
      where a.vehicle_id = vehicle_locations.vehicle_id and a.driver_id = auth.uid()
    )
  );

create policy "vehicle_locations_driver_update"
  on public.vehicle_locations for update
  using (
    exists (
      select 1 from public.assignments a
      where a.vehicle_id = vehicle_locations.vehicle_id and a.driver_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.assignments a
      where a.vehicle_id = vehicle_locations.vehicle_id and a.driver_id = auth.uid()
    )
  );

create policy "vehicle_locations_admin_all"
  on public.vehicle_locations for all
  using (public.is_admin())
  with check (public.is_admin());

-- Realtime
alter publication supabase_realtime add table public.vehicle_locations;
alter publication supabase_realtime add table public.stop_sessions;
alter publication supabase_realtime add table public.assignments;
alter publication supabase_realtime add table public.route_stops;
