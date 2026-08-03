-- Email del usuario para mostrar en admin (login).

alter table public.profiles
  add column if not exists email text;

comment on column public.profiles.email is
  'Login email mirrored from auth.users for admin display.';
