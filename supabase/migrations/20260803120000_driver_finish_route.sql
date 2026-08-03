-- Allow assigned drivers to mark their route as done when finishing the last stop.

create policy "routes_driver_update_assigned"
  on public.routes for update
  using (
    exists (
      select 1 from public.assignments a
      where a.route_id = routes.id and a.driver_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.assignments a
      where a.route_id = routes.id and a.driver_id = auth.uid()
    )
  );
