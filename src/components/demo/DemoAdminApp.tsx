"use client";

import { useSyncExternalStore, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Check,
  LayoutDashboard,
  LogOut,
  Pencil,
  Plus,
  Route,
  Sparkles,
  Timer,
  Trash2,
  Truck,
  Users,
  X,
} from "lucide-react";
import RouteMapDynamic from "@/components/map/RouteMapDynamic";
import ThemeToggle from "@/components/theme/ThemeToggle";
import AddressSearch from "@/components/itinerary/AddressSearch";
import { shortLabel, type NominatimResult } from "@/lib/nominatim";
import { formatDuration } from "@/lib/geo";
import { clearDemoRole } from "@/lib/demo/mode";
import {
  getDemoStore,
  getServerDemoSnapshot,
  resetDemoStore,
  subscribeDemo,
  updateDemoStore,
  type DemoStore,
} from "@/lib/demo/store";
import { demoRunFullRoute } from "@/lib/demo/api";
import {
  formatOptimizeSummary,
  requestOptimizeRoute,
} from "@/lib/optimize-client";
import { routeStopToStop, type RouteStatus } from "@/types/route";

const links = [
  { href: "/admin", label: "Panel", icon: LayoutDashboard },
  { href: "/admin/vehicles", label: "Vehículos", icon: Truck },
  { href: "/admin/drivers", label: "Conductores", icon: Users },
  { href: "/admin/routes", label: "Rutas", icon: Route },
  { href: "/admin/sessions", label: "Tiempos", icon: Timer },
];

function useDemoStore(): DemoStore {
  return useSyncExternalStore(
    subscribeDemo,
    getDemoStore,
    getServerDemoSnapshot,
  );
}

export default function DemoAdminApp() {
  const pathname = usePathname();
  const router = useRouter();
  const store = useDemoStore();

  function signOut() {
    clearDemoRole();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="gravi-header safe-top z-20">
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--warning-fg)]">
              Modo demo local
            </p>
            <h1 className="truncate text-base font-semibold text-foreground">
              GraviRoutes Admin
            </h1>
          </div>
          <ThemeToggle />
          <button
            type="button"
            onClick={() => {
              demoRunFullRoute(45);
            }}
            className="min-h-11 rounded-xl border border-brand/30 bg-brand-soft px-3 text-xs font-medium text-brand-ink"
          >
            Simular ruta
          </button>
          <button
            type="button"
            onClick={() => resetDemoStore()}
            className="min-h-11 rounded-xl border border-border px-3 text-xs font-medium text-muted"
          >
            Reset datos
          </button>
          <button
            type="button"
            aria-label="Cerrar sesión"
            onClick={signOut}
            className="flex h-11 w-11 items-center justify-center rounded-xl text-muted active:bg-surface-2"
          >
            <LogOut className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium ${
                pathname === href
                  ? "bg-brand-soft text-brand-ink"
                  : "text-foreground/80 active:bg-surface-2"
              }`}
            >
              <Icon className="h-4 w-4 text-brand" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="flex min-h-0 flex-1 flex-col">
        {pathname === "/admin" && <DemoPanel store={store} />}
        {pathname.startsWith("/admin/vehicles") && (
          <DemoVehicles store={store} />
        )}
        {pathname.startsWith("/admin/drivers") && (
          <DemoDrivers store={store} />
        )}
        {pathname === "/admin/routes" && <DemoRoutes store={store} />}
        {pathname.startsWith("/admin/routes/") &&
          pathname !== "/admin/routes" && (
            <DemoRouteDetail
              store={store}
              routeId={pathname.split("/").pop()!}
            />
          )}
        {pathname.startsWith("/admin/sessions") && (
          <DemoSessions store={store} />
        )}
      </main>
    </div>
  );
}

function DemoPanel({ store }: { store: DemoStore }) {
  const vehicles = store.vehicles.filter((v) => v.active);
  const mapVehicles = store.locations
    .map((loc) => {
      const v = vehicles.find((x) => x.id === loc.vehicle_id);
      if (!v) return null;
      return {
        id: loc.vehicle_id,
        name: v.name,
        lat: loc.lat,
        lng: loc.lng,
        updated_at: loc.updated_at,
      };
    })
    .filter(Boolean) as {
    id: string;
    name: string;
    lat: number;
    lng: number;
    updated_at: string;
  }[];

  const sessions = [...store.sessions].reverse().slice(0, 8);

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
      <div className="relative min-h-[45dvh] flex-1">
        <RouteMapDynamic vehicles={mapVehicles} fitKey={mapVehicles.length} />
      </div>
      <aside className="safe-bottom flex max-h-[48dvh] w-full flex-col border-t border-border bg-surface lg:max-h-none lg:w-[380px] lg:border-l lg:border-t-0">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">
            Flota en vivo (demo)
          </h2>
          <p className="text-xs text-muted">
            {mapVehicles.length} vehículo(s) con posición
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
          <h3 className="mb-2 text-sm font-medium text-foreground">
            Últimos tiempos
          </h3>
          {sessions.length === 0 ? (
            <p className="text-sm text-muted">
              Aún no hay sesiones. Entra como conductor, haz Play y marca
              llegada.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {sessions.map((s) => {
                const stop = store.stops.find((x) => x.id === s.stop_id);
                return (
                  <li
                    key={s.id}
                    className="rounded-xl border border-border bg-background px-3 py-2"
                  >
                    <p className="text-sm font-medium">{stop?.label ?? "Parada"}</p>
                    <p className="text-xs font-medium text-brand-ink">
                      {s.duration_seconds != null
                        ? formatDuration(s.duration_seconds)
                        : "En curso"}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

function DemoVehicles({ store }: { store: DemoStore }) {
  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <h2 className="text-lg font-semibold">Vehículos</h2>
      <form
        className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
        onSubmit={(e) => {
          e.preventDefault();
          updateDemoStore((prev) => ({
            ...prev,
            vehicles: [
              {
                id: crypto.randomUUID(),
                name: name.trim(),
                plate: plate.trim() || null,
                active: true,
                created_at: new Date().toISOString(),
              },
              ...prev.vehicles,
            ],
          }));
          setName("");
          setPlate("");
        }}
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre"
          className="min-h-12 rounded-xl border border-border bg-background px-3"
        />
        <input
          value={plate}
          onChange={(e) => setPlate(e.target.value)}
          placeholder="Matrícula"
          className="min-h-12 rounded-xl border border-border bg-background px-3"
        />
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand text-white"
        >
          <Plus className="h-4 w-4" /> Añadir
        </button>
      </form>
      <ul className="flex flex-col gap-2">
        {store.vehicles.map((v) => (
          <li
            key={v.id}
            className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-3"
          >
            <div className="min-w-0 flex-1">
              <p className="font-medium">{v.name}</p>
              <p className="text-xs text-muted">
                {v.plate || "Sin matrícula"}
              </p>
            </div>
            <button
              type="button"
              aria-label="Eliminar"
              onClick={() =>
                updateDemoStore((prev) => ({
                  ...prev,
                  vehicles: prev.vehicles.filter((x) => x.id !== v.id),
                }))
              }
              className="flex h-11 w-11 items-center justify-center text-red-600"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DemoDrivers({ store }: { store: DemoStore }) {
  const [displayName, setDisplayName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  const drivers = store.profiles.filter((p) => p.role === "driver");

  function saveRename(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    const next = draftName.trim();
    if (!next) return;
    updateDemoStore((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === editingId ? { ...p, display_name: next } : p,
      ),
    }));
    setEditingId(null);
    setDraftName("");
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <div>
        <h2 className="text-lg font-semibold">Conductores</h2>
        <p className="mt-1 text-sm text-muted">
          Da de alta a los conductores aquí. Después asígnalos en el detalle de
          cada ruta (selector Conductor).
        </p>
      </div>
      <form
        className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const name = displayName.trim();
          if (!name) return;
          updateDemoStore((prev) => ({
            ...prev,
            profiles: [
              {
                id: crypto.randomUUID(),
                role: "driver",
                display_name: name,
                created_at: new Date().toISOString(),
              },
              ...prev.profiles,
            ],
          }));
          setDisplayName("");
        }}
      >
        <input
          required
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="Nombre del conductor"
          className="min-h-12 rounded-xl border border-border bg-background px-3"
        />
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand text-white"
        >
          <Plus className="h-4 w-4" /> Añadir conductor
        </button>
      </form>
      {drivers.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-sm text-muted">
          No hay conductores. Añade el primero con el formulario.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {drivers.map((d) => (
            <li
              key={d.id}
              className="rounded-2xl border border-border bg-surface px-3 py-2"
            >
              {editingId === d.id ? (
                <form
                  onSubmit={saveRename}
                  className="flex min-h-12 items-center gap-2"
                >
                  <input
                    autoFocus
                    required
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3"
                  />
                  <button
                    type="submit"
                    aria-label="Guardar"
                    className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand text-white"
                  >
                    <Check className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    aria-label="Cancelar"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-border text-muted"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2">
                  <p className="min-w-0 flex-1 font-medium">{d.display_name}</p>
                  <button
                    type="button"
                    aria-label="Renombrar"
                    onClick={() => {
                      setEditingId(d.id);
                      setDraftName(d.display_name);
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-muted"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Eliminar"
                    onClick={() => {
                      const assigned = store.assignments.some(
                        (a) => a.driver_id === d.id,
                      );
                      if (assigned) {
                        alert(
                          "Este conductor tiene rutas asignadas. Cambia la asignación antes de eliminarlo.",
                        );
                        return;
                      }
                      updateDemoStore((prev) => ({
                        ...prev,
                        profiles: prev.profiles.filter((p) => p.id !== d.id),
                      }));
                    }}
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-red-600"
                  >
                    <Trash2 className="h-5 w-5" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function DemoRoutes({ store }: { store: DemoStore }) {
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  function startRename(routeId: string, current: string) {
    setEditingId(routeId);
    setDraftName(current);
  }

  function cancelRename() {
    setEditingId(null);
    setDraftName("");
  }

  function saveRename(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    const next = draftName.trim();
    if (!next) return;
    updateDemoStore((prev) => ({
      ...prev,
      routes: prev.routes.map((r) =>
        r.id === editingId ? { ...r, name: next } : r,
      ),
    }));
    cancelRename();
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <h2 className="text-lg font-semibold">Rutas</h2>
      <form
        className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
        onSubmit={(e) => {
          e.preventDefault();
          const id = crypto.randomUUID();
          updateDemoStore((prev) => ({
            ...prev,
            routes: [
              {
                id,
                name: name.trim(),
                status: "draft",
                sort_order: prev.routes.length,
                scheduled_date: new Date().toISOString().slice(0, 10),
                created_at: new Date().toISOString(),
              },
              ...prev.routes,
            ],
          }));
          setName("");
        }}
      >
        <input
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nombre de la ruta"
          className="min-h-12 rounded-xl border border-border bg-background px-3"
        />
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand text-white"
        >
          <Plus className="h-4 w-4" /> Crear ruta
        </button>
      </form>
      <ul className="flex flex-col gap-2">
        {store.routes.map((r) => (
          <li
            key={r.id}
            className="rounded-2xl border border-border bg-surface"
          >
            {editingId === r.id ? (
              <form
                onSubmit={saveRename}
                className="flex min-h-14 items-center gap-2 px-3 py-2"
              >
                <input
                  autoFocus
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  aria-label="Nuevo nombre de la ruta"
                  className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-base"
                />
                <button
                  type="submit"
                  aria-label="Guardar nombre"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white"
                >
                  <Check className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={cancelRename}
                  aria-label="Cancelar"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-muted"
                >
                  <X className="h-5 w-5" />
                </button>
              </form>
            ) : (
              <div className="flex min-h-14 items-center gap-1 pr-2">
                <Link
                  href={`/admin/routes/${r.id}`}
                  className="flex min-h-14 min-w-0 flex-1 items-center px-4 font-medium"
                >
                  <span className="truncate">{r.name}</span>
                  <span className="ml-auto shrink-0 pl-2 text-xs font-normal text-muted">
                    {r.status}
                  </span>
                </Link>
                <button
                  type="button"
                  onClick={() => startRename(r.id, r.name)}
                  aria-label={`Renombrar ${r.name}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function DemoRouteDetail({
  store,
  routeId,
}: {
  store: DemoStore;
  routeId: string;
}) {
  const route = store.routes.find((r) => r.id === routeId);
  const stops = store.stops
    .filter((s) => s.route_id === routeId)
    .sort((a, b) => a.sort_order - b.sort_order);
  const assignment = store.assignments.find((a) => a.route_id === routeId);
  const [vehicleId, setVehicleId] = useState(assignment?.vehicle_id ?? "");
  const [driverId, setDriverId] = useState(assignment?.driver_id ?? "");
  const [optimizing, setOptimizing] = useState(false);
  const [optimizeInfo, setOptimizeInfo] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");

  if (!route) {
    return <p className="p-4 text-sm text-muted">Ruta no encontrada</p>;
  }

  function saveRouteName(e: FormEvent) {
    e.preventDefault();
    const next = draftName.trim();
    if (!next) return;
    updateDemoStore((prev) => ({
      ...prev,
      routes: prev.routes.map((r) =>
        r.id === routeId ? { ...r, name: next } : r,
      ),
    }));
    setEditingName(false);
  }

  function addStop(result: NominatimResult) {
    updateDemoStore((prev) => ({
      ...prev,
      stops: [
        ...prev.stops,
        {
          id: crypto.randomUUID(),
          route_id: routeId,
          sort_order: stops.length,
          label: shortLabel(result.display_name),
          address: result.display_name,
          lat: Number(result.lat),
          lng: Number(result.lon),
          status: "pending",
          created_at: new Date().toISOString(),
        },
      ],
    }));
  }

  async function optimizeStops() {
    if (stops.length < 2) return;
    setOptimizing(true);
    setOptimizeInfo(null);
    try {
      const result = await requestOptimizeRoute(
        stops.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng })),
      );
      updateDemoStore((prev) => {
        const routeStops = prev.stops.filter((s) => s.route_id === routeId);
        const others = prev.stops.filter((s) => s.route_id !== routeId);
        const byId = new Map(routeStops.map((s) => [s.id, s]));
        const ordered = result.orderedIds
          .map((id, index) => {
            const stop = byId.get(id);
            return stop ? { ...stop, sort_order: index } : null;
          })
          .filter(Boolean) as typeof routeStops;
        return { ...prev, stops: [...others, ...ordered] };
      });
      setOptimizeInfo(formatOptimizeSummary(result));
    } finally {
      setOptimizing(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4 pb-10">
      <Link href="/admin/routes" className="text-sm text-muted">
        ← Volver
      </Link>
      {editingName ? (
        <form onSubmit={saveRouteName} className="flex items-center gap-2">
          <input
            autoFocus
            required
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            aria-label="Nombre de la ruta"
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-lg font-semibold"
          />
          <button
            type="submit"
            aria-label="Guardar nombre"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white"
          >
            <Check className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setEditingName(false)}
            aria-label="Cancelar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border text-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </form>
      ) : (
        <div className="flex items-center gap-2">
          <h2 className="min-w-0 flex-1 text-lg font-semibold">{route.name}</h2>
          <button
            type="button"
            onClick={() => {
              setDraftName(route.name);
              setEditingName(true);
            }}
            aria-label="Renombrar ruta"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>
      )}
      <div className="flex gap-2">
        {(["draft", "active", "done"] as RouteStatus[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() =>
              updateDemoStore((prev) => ({
                ...prev,
                routes: prev.routes.map((r) =>
                  r.id === routeId ? { ...r, status: s } : r,
                ),
              }))
            }
            className={`min-h-11 rounded-xl px-3 text-sm ${
              route.status === s
                ? "bg-brand text-white"
                : "border border-border bg-surface"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-border bg-surface p-4">
        <h3 className="mb-2 text-sm font-semibold uppercase text-muted">
          Asignación
        </h3>
        <select
          value={vehicleId}
          onChange={(e) => setVehicleId(e.target.value)}
          className="mb-2 min-h-12 w-full rounded-xl border border-border bg-background px-3"
        >
          <option value="">Vehículo…</option>
          {store.vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name}
            </option>
          ))}
        </select>
        <select
          value={driverId}
          onChange={(e) => setDriverId(e.target.value)}
          className="mb-2 min-h-12 w-full rounded-xl border border-border bg-background px-3"
        >
          <option value="">Conductor…</option>
          {store.profiles
            .filter((p) => p.role === "driver")
            .map((d) => (
              <option key={d.id} value={d.id}>
                {d.display_name}
              </option>
            ))}
        </select>
        {store.profiles.filter((p) => p.role === "driver").length === 0 && (
          <p className="mb-2 text-xs text-[var(--warning-fg)]">
            No hay conductores.{" "}
            <Link href="/admin/drivers" className="font-medium underline">
              Añádelos en Conductores
            </Link>
            .
          </p>
        )}
        <button
          type="button"
          className="min-h-12 w-full rounded-xl bg-brand text-white"
          onClick={() => {
            if (!vehicleId || !driverId) return;
            updateDemoStore((prev) => {
              const existing = prev.assignments.find(
                (a) => a.route_id === routeId,
              );
              const nextAssignment = {
                id: existing?.id ?? crypto.randomUUID(),
                route_id: routeId,
                vehicle_id: vehicleId,
                driver_id: driverId,
                assigned_date:
                  route.scheduled_date ??
                  new Date().toISOString().slice(0, 10),
                active_stop_index: existing?.active_stop_index ?? 0,
                created_at: existing?.created_at ?? new Date().toISOString(),
              };
              return {
                ...prev,
                assignments: existing
                  ? prev.assignments.map((a) =>
                      a.id === existing.id ? nextAssignment : a,
                    )
                  : [...prev.assignments, nextAssignment],
                routes: prev.routes.map((r) =>
                  r.id === routeId ? { ...r, status: "active" as const } : r,
                ),
              };
            });
          }}
        >
          Guardar asignación
        </button>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold uppercase text-muted">
            Paradas
          </h3>
          <button
            type="button"
            disabled={optimizing || stops.length < 2}
            onClick={() => void optimizeStops()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-3 text-sm font-medium text-white disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {optimizing ? "Optimizando…" : "Optimizar orden"}
          </button>
        </div>
        <p className="mb-3 text-xs text-muted">
          Reduce desplazamientos entre paradas del furgón (OSRM gratis).
        </p>
        <AddressSearch onSelect={addStop} />
        {optimizeInfo && (
          <p className="mt-3 rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-ink">
            {optimizeInfo}
          </p>
        )}
        <ol className="mt-4 flex flex-col gap-2">
          {stops.map((stop, index) => (
            <li
              key={stop.id}
              className="rounded-xl border border-border bg-background px-3 py-3"
            >
              <div className="flex gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                  {index + 1}
                </span>
                <div>
                  <p className="text-sm font-medium">{stop.label}</p>
                  <p className="line-clamp-2 text-xs text-muted">
                    {stop.address}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ol>
        {stops.length > 0 && (
          <div className="mt-4 h-48 overflow-hidden rounded-xl">
            <RouteMapDynamic
              stops={stops.map(routeStopToStop)}
              fitKey={stops.length}
            />
          </div>
        )}
      </section>
    </div>
  );
}

function DemoSessions({ store }: { store: DemoStore }) {
  const rows = [...store.sessions].reverse();
  return (
    <div className="mx-auto w-full max-w-3xl p-4">
      <h2 className="mb-1 text-lg font-semibold">Historial de tiempos</h2>
      <p className="mb-4 text-sm text-muted">Solo visible en admin (demo).</p>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">Sin registros todavía.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {rows.map((s) => {
            const stop = store.stops.find((x) => x.id === s.stop_id);
            return (
              <li
                key={s.id}
                className="rounded-2xl border border-border bg-surface px-4 py-3"
              >
                <p className="font-medium">{stop?.label ?? "Parada"}</p>
                <p className="text-xs text-muted">
                  {new Date(s.arrived_at).toLocaleString()}
                </p>
                <p className="mt-1 font-medium text-brand-ink">
                  {s.duration_seconds != null
                    ? formatDuration(s.duration_seconds)
                    : "En curso"}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
