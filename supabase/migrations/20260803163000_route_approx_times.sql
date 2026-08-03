-- Hora aproximada de la ruta (sin zona; orientativa para el equipo).

alter table public.routes
  add column if not exists approx_start_time time,
  add column if not exists approx_end_time time;

comment on column public.routes.approx_start_time is
  'Approximate start time for the route on scheduled weekdays.';
comment on column public.routes.approx_end_time is
  'Optional approximate end time for the route.';
