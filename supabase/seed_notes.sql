-- Tras crear el primer usuario en Authentication → Users, promueve a admin:
-- update public.profiles set role = 'admin', display_name = 'Admin' where id = '<user-uuid>';

-- Ejecutar migraciones en SQL Editor (en orden):
-- 1) 20260729120000_init.sql
-- 2) 20260803120000_driver_finish_route.sql
-- 3) 20260803160000_route_schedule_weekdays.sql
-- 4) 20260803163000_route_approx_times.sql
-- 5) 20260803170000_profile_email.sql

-- Los conductores se crean desde la app (Admin → Conductores) con service role.
-- Alternativa manual: crear usuario en Auth y:
-- update public.profiles set role = 'driver', display_name = 'Nombre' where id = '<uuid>';
