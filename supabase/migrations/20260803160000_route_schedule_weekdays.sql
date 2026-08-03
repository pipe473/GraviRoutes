-- Días de la semana en que aplica la ruta (ISO: 1=Lunes … 7=Domingo).
-- Vacío = sin calendario fijo (la asignación decide).

alter table public.routes
  add column if not exists schedule_weekdays smallint[] not null default '{}';

comment on column public.routes.schedule_weekdays is
  'ISO weekdays 1-7 (Mon-Sun). Empty means no weekly schedule constraint.';
