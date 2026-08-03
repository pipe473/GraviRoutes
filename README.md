# GraviRoutes

App de rutas de limpieza con flota, panel admin y flujo Play (Waze / Google Maps). Backend: **Supabase** (Auth + Postgres + Realtime).

## Requisitos

- Node.js **>= 20.9** (`.nvmrc`)
- Proyecto [Supabase](https://supabase.com)

```bash
nvm use
npm install
cp .env.local.example .env.local   # rellena las 3 variables
npm run dev
```

## Configurar Supabase (obligatorio)

1. Crea un proyecto en [supabase.com](https://supabase.com) (región EU si aplica).
2. En **SQL Editor**, ejecuta en orden:
   - [`supabase/migrations/20260729120000_init.sql`](supabase/migrations/20260729120000_init.sql)
   - [`supabase/migrations/20260803120000_driver_finish_route.sql`](supabase/migrations/20260803120000_driver_finish_route.sql)
3. En **Settings → API**, copia:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (solo servidor; no la expongas en el cliente)
4. Pega las tres en `.env.local` (no se sube a git).
5. En **Authentication → Users**, crea el primer usuario (email/password).
6. Promueve a admin (ver [`supabase/seed_notes.sql`](supabase/seed_notes.sql)):

```sql
update public.profiles
set role = 'admin', display_name = 'Admin'
where id = '<uuid-del-usuario>';
```

7. Reinicia `npm run dev` e inicia sesión en [/login](http://localhost:3000/login).

Los conductores se crean desde **Admin → Conductores** (necesita `SUPABASE_SERVICE_ROLE_KEY`).

Sin estas variables, el login muestra un aviso de configuración; no hay modo mock.

## Checklist smoke test (local)

- [ ] Login admin con email/password → `/admin`
- [ ] **Vehículos**: crear al menos uno
- [ ] **Conductores**: crear uno (email + contraseña temporal)
- [ ] **Rutas**: crear ruta, renombrar, añadir paradas, asignar vehículo + conductor, estado `active`
- [ ] Cerrar sesión; login como conductor → `/driver`
- [ ] Play → Maps/Waze → marcar llegada → Siguiente / Finalizar jornada
- [ ] Como admin: **Panel** (mapa/ubicaciones) y **Tiempos** (historial)

## Despliegue Vercel

1. Proyecto ya conectado al repo GitHub (si aplica).
2. **Settings → Environment Variables** (Production + Preview):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
3. Redeploy (`vercel --prod` o push a `main`).
4. En Supabase → **Authentication → URL configuration**, añade la URL de Vercel a Redirect URLs / Site URL si usas flujos de auth con redirect.

## Marca

Identidad basada en [Solucions Gravi](https://cys-solucionsgravi.com/):

- Azul primario `#046bd2`
- Logo en `/public/gravi-logo.jpg`
- Modo noche con toggle (sol/luna)

## Offline (conductor)

Sin internet el conductor puede seguir la ruta:

- Copia local de la asignación/paradas
- Cola de acciones (Play, llegada, siguiente, GPS)
- Al recuperar conexión se sincroniza con Supabase
- Banner «Sin conexión» / pendientes de subir

## Optimizar orden de paradas

En el detalle de cada ruta (Admin), **Optimizar orden**:

- **OSRM** (OpenStreetMap) para tiempos de conducción; fallback haversine
- Vecino más cercano + 2-opt
- Muestra ahorro estimado

```bash
npm test
```

## Roles y rutas

| Ruta | Rol | Función |
| --- | --- | --- |
| `/login` | — | Acceso |
| `/admin` | admin | Mapa flota en vivo + últimos tiempos |
| `/admin/vehicles` | admin | CRUD vehículos |
| `/admin/drivers` | admin | Alta/edición de conductores |
| `/admin/routes` | admin | Rutas, paradas (Nominatim), asignación |
| `/admin/sessions` | admin | Historial de cronómetros |
| `/driver` | driver | Play → Waze/GMaps, GPS, geocerca |

## Flujo conductor

1. **Play** abre Google Maps o Waze hacia la parada activa.
2. El GPS se publica en `vehicle_locations` (~8 s) para el mapa admin.
3. Al entrar en ~100 m del destino se crea `stop_sessions` (cronómetro; solo visible en admin).
4. **Siguiente** / **Finalizar jornada** cierra el tiempo y avanza o marca la ruta `done`.

## Stack

- Next.js App Router + TypeScript + Tailwind
- React Leaflet + OpenStreetMap
- Nominatim (`/api/geocode`)
- Supabase Auth / DB / Realtime
- Lucide React

## Notas

- Sin APIs de pago de mapas. Navegación solo por deep links.
- Leaflet siempre con `next/dynamic` + `{ ssr: false }`.
- El tracking se detiene si se cierra la pestaña del navegador (limitación web).
