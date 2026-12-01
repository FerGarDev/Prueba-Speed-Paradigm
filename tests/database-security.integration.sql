-- Ejecutar como propietario de la base ya migrada con psql -v ON_ERROR_STOP=1.
begin;

do $$
declare
  app_role name;
  app_table text;
  app_function text;
begin
  foreach app_table in array array['public.ski_classes', 'public.ski_bookings'] loop
    if not (select relrowsecurity from pg_catalog.pg_class where oid = app_table::regclass) then
      raise exception 'RLS no está activa en %', app_table;
    end if;

    foreach app_role in array array['anon'::name, 'authenticated'::name] loop
      if pg_catalog.has_table_privilege(app_role, app_table, 'SELECT,INSERT,UPDATE,DELETE') then
        raise exception 'El rol % tiene acceso directo a %', app_role, app_table;
      end if;
    end loop;

    if not pg_catalog.has_table_privilege('service_role', app_table, 'SELECT')
      or pg_catalog.has_table_privilege('service_role', app_table, 'INSERT,UPDATE,DELETE') then
      raise exception 'Permisos de service_role incorrectos para %', app_table;
    end if;
  end loop;

  foreach app_function in array array[
    'public.create_ski_booking(uuid,text,text,integer,uuid)',
    'public.cancel_ski_booking(uuid,uuid)'
  ] loop
    foreach app_role in array array['anon'::name, 'authenticated'::name] loop
      if pg_catalog.has_function_privilege(app_role, app_function, 'EXECUTE') then
        raise exception 'El rol % puede ejecutar %', app_role, app_function;
      end if;
    end loop;

    if not pg_catalog.has_function_privilege('service_role', app_function, 'EXECUTE') then
      raise exception 'El rol service_role no puede ejecutar %', app_function;
    end if;
  end loop;
end;
$$;

set local role service_role;

do $$
declare
  workspace uuid := pg_catalog.gen_random_uuid();
  booking public.ski_bookings;
begin
  select * into booking from public.create_ski_booking(workspace, 'primeras-huellas', 'QA SQL', 1);
  if booking.id is null or booking.workspace_id <> workspace or booking.canceled_at is not null then
    raise exception 'Resultado inesperado al reservar con service_role';
  end if;

  select * into booking from public.cancel_ski_booking(workspace, booking.id);
  if booking.id is null or booking.canceled_at is null then
    raise exception 'Resultado inesperado al cancelar con service_role';
  end if;
end;
$$;

rollback;
