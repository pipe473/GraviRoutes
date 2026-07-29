# GraviRoutes

App de rutas de limpieza con flota, panel admin y flujo Play (Waze / Google Maps).

## Requisitos

- Node.js **>= 20.9** (`.nvmrc`)
- Proyecto [Supabase](https://supabase.com) (Auth + Postgres + Realtime)

```bash
nvm use
npm install
cp .env.local.example .env.local   # rellena URL y anon key
npm run dev
```

## Marca

Identidad basada en la web oficial [Solucions Gravi](https://cys-solucionsgravi.com/):

- Azul primario `#046bd2`
- Logo en `/public/gravi-logo.jpg`
- Modo noche con toggle (sol/luna)


Sin internet el conductor puede seguir la ruta:

- Copia local de la asignación/paradas
- Cola de acciones (Play, llegada, siguiente, GPS)
- Al recuperar conexión se sincroniza con Supabase automáticamente
- Banner «Sin conexión» / pendientes de subir


En el detalle de cada ruta (Admin), el botón **Optimizar orden**:

- Usa **OSRM** (OpenStreetMap, gratis) para tiempos reales de conducción
- Si OSRM no responde, cae a distancia haversine
- Algoritmo: vecino más cercano + mejora 2-opt
- Muestra el ahorro estimado (minutos o km)

```bash
npm test   # incluye tests del optimizador
```


Si no hay `.env.local`, la app arranca en **mock backend** local:

1. Abre [http://localhost:3000/login](http://localhost:3000/login)
2. Entra como Admin o Conductor (demo)
3. Conductor: Play → Maps/Waze → **Simular llegada** → cronómetro → Play siguiente
4. Admin: Panel / Tiempos (o botón **Simular ruta** para generar historial)

Tests del flujo mock:

```bash
npm test
```


1. Crea un proyecto en Supabase.
2. En **SQL Editor**, ejecuta [`supabase/migrations/20260729120000_init.sql`](supabase/migrations/20260729120000_init.sql).
3. Copia URL y anon key a `.env.local`.
4. Crea usuarios en **Authentication → Users**.
5. Promueve un admin (ver [`supabase/seed_notes.sql`](supabase/seed_notes.sql)):

```sql
update public.profiles
set role = 'admin', display_name = 'Admin'
where id = '<uuid-del-usuario>';
```

6. Los conductores deben tener `role = 'driver'` en `profiles`.

## Roles y rutas

| Ruta | Rol | Función |
| --- | --- | --- |
| `/login` | — | Acceso |
| `/admin` | admin | Mapa flota en vivo + últimos tiempos |
| `/admin/vehicles` | admin | CRUD vehículos |
| `/admin/routes` | admin | Rutas, paradas (Nominatim), asignación vehículo/conductor |
| `/admin/sessions` | admin | Historial de cronómetros |
| `/driver` | driver | Play → Waze/GMaps, GPS, geocerca, cronómetro |

## Flujo conductor

1. **Play** abre Google Maps o Waze (enlaces externos) hacia la parada activa.
2. El GPS se publica en `vehicle_locations` (~8 s) para el mapa admin.
3. Al entrar en ~100 m del destino se crea `stop_sessions` y arranca el cronómetro.
4. El cronómetro sigue hasta **Play · Siguiente** / **Finalizar**; entonces se guarda `duration_seconds` (solo visible en admin).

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
