begin;

create table public.ski_classes (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{0,63}$'),
  name text not null,
  level text not null check (level in ('iniciacion', 'intermedio', 'avanzado')),
  day_offset smallint not null check (day_offset between 0 and 2),
  start_time text not null check (start_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  duration_minutes smallint not null check (duration_minutes > 0),
  capacity smallint not null check (capacity between 1 and 12),
  price_cents integer not null check (price_cents >= 0),
  instructor text not null
);

create table public.ski_bookings (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  workspace_id uuid not null,
  class_id text not null references public.ski_classes (id),
  student_name text not null check (
    char_length(student_name) between 1 and 70
    and student_name !~ '[[:cntrl:]]|^[[:space:]]|[[:space:]]$'
  ),
  seats smallint not null check (seats between 1 and 12),
  request_id uuid,
  created_at timestamptz not null default now(),
  canceled_at timestamptz,
  unique (workspace_id, request_id)
);

create index ski_bookings_workspace_created_idx
  on public.ski_bookings (workspace_id, created_at desc);

create index ski_bookings_active_class_idx
  on public.ski_bookings (workspace_id, class_id) include (seats)
  where canceled_at is null;

alter table public.ski_classes enable row level security;
alter table public.ski_bookings enable row level security;

revoke all on table public.ski_classes, public.ski_bookings
  from public, anon, authenticated, service_role;
grant select on table public.ski_classes, public.ski_bookings to service_role;

create function public.create_ski_booking(
  p_workspace_id uuid,
  p_class_id text,
  p_student_name text,
  p_seats integer,
  p_request_id uuid default null
)
returns public.ski_bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_name text := pg_catalog.btrim(p_student_name);
  v_capacity integer;
  v_occupied integer;
  v_booking public.ski_bookings;
begin
  if p_workspace_id is null or p_class_id is null or v_student_name is null
    or pg_catalog.char_length(v_student_name) not between 1 and 70
    or v_student_name ~ '[[:cntrl:]]|^[[:space:]]|[[:space:]]$'
    or p_seats is null or p_seats not between 1 and 12 then
    raise exception 'INVALID_BOOKING' using errcode = 'P0001';
  end if;

  if p_request_id is not null then
    -- Un reintento concurrente espera y reutiliza el resultado de la primera escritura.
    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended('booking-request/' || p_workspace_id || '/' || p_request_id, 0)
    );

    select * into v_booking from public.ski_bookings
    where workspace_id = p_workspace_id and request_id = p_request_id;

    if found then
      if v_booking.class_id <> p_class_id or v_booking.student_name <> v_student_name
        or v_booking.seats <> p_seats then
        raise exception 'REQUEST_CONFLICT' using errcode = 'P0001';
      end if;
      return v_booking;
    end if;
  end if;

  select capacity into v_capacity from public.ski_classes where id = p_class_id;
  if not found then
    raise exception 'CLASS_NOT_FOUND' using errcode = 'P0001';
  end if;

  -- Crear y cancelar comparten este bloqueo por sesión y clase hasta el commit.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('class-capacity/' || p_workspace_id || '/' || p_class_id, 0)
  );

  select coalesce(sum(seats), 0) into v_occupied
  from public.ski_bookings
  where workspace_id = p_workspace_id and class_id = p_class_id and canceled_at is null;

  if v_occupied + p_seats > v_capacity then
    raise exception 'CAPACITY_EXCEEDED' using errcode = 'P0001';
  end if;

  insert into public.ski_bookings (workspace_id, class_id, student_name, seats, request_id)
  values (p_workspace_id, p_class_id, v_student_name, p_seats, p_request_id)
  returning * into v_booking;
  return v_booking;
end;
$$;

create function public.cancel_ski_booking(p_workspace_id uuid, p_booking_id uuid)
returns public.ski_bookings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_booking public.ski_bookings;
begin
  select * into v_booking from public.ski_bookings
  where workspace_id = p_workspace_id and id = p_booking_id;
  if not found then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0001';
  end if;

  if v_booking.canceled_at is not null then
    return v_booking;
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('class-capacity/' || p_workspace_id || '/' || v_booking.class_id, 0)
  );

  update public.ski_bookings set canceled_at = pg_catalog.clock_timestamp()
  where workspace_id = p_workspace_id and id = p_booking_id and canceled_at is null
  returning * into v_booking;

  if not found then
    select * into v_booking from public.ski_bookings
    where workspace_id = p_workspace_id and id = p_booking_id;
  end if;
  return v_booking;
end;
$$;

revoke all on function public.create_ski_booking(uuid, text, text, integer, uuid),
  public.cancel_ski_booking(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.create_ski_booking(uuid, text, text, integer, uuid),
  public.cancel_ski_booking(uuid, uuid) to service_role;

insert into public.ski_classes
  (id, name, level, day_offset, start_time, duration_minutes, capacity, price_cents, instructor)
values
  ('primeras-huellas', 'Primeras huellas', 'iniciacion', 0, '09:30', 120, 8, 4500, 'Lucía Vega'),
  ('giros-en-pista', 'Giros en pista', 'intermedio', 0, '10:00', 120, 6, 5500, 'Álvaro Sanz'),
  ('tecnica-en-pendiente', 'Técnica en pendiente', 'avanzado', 0, '12:00', 90, 4, 6500, 'Nora Gil'),
  ('esqui-en-familia', 'Esquí en familia', 'iniciacion', 1, '09:30', 120, 10, 4500, 'Lucía Vega'),
  ('del-verde-al-azul', 'Del verde al azul', 'intermedio', 1, '10:30', 120, 6, 5500, 'Mateo Soler'),
  ('control-y-canto', 'Control y canto', 'avanzado', 1, '12:30', 120, 5, 6800, 'Nora Gil'),
  ('vuelta-a-la-nieve', 'Vuelta a la nieve', 'iniciacion', 2, '09:45', 90, 8, 3900, 'Lucía Vega'),
  ('paralelo-en-azules', 'Paralelo en azules', 'intermedio', 2, '11:30', 120, 6, 5500, 'Álvaro Sanz');

notify pgrst, 'reload schema';

commit;
