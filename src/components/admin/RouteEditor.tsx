"use client";

import { useCallback, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Pencil,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import AddressSearch from "@/components/itinerary/AddressSearch";
import WeekdayPicker from "@/components/admin/WeekdayPicker";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { routeStatusLabel } from "@/lib/i18n/dictionary";
import { shortLabel, type NominatimResult } from "@/lib/nominatim";
import {
  formatApproxTimeRange,
  formatWeekdaysLong,
  toTimeInputValue,
} from "@/lib/schedule";
import { useDeferredLoad } from "@/lib/useDeferredLoad";
import {
  formatOptimizeSummary,
  requestOptimizeRoute,
} from "@/lib/optimize-client";
import type {
  Assignment,
  CleaningRoute,
  Profile,
  RouteStop,
  RouteStatus,
  Vehicle,
} from "@/types/route";

type Props = { routeId: string };

export default function RouteEditor({ routeId }: Props) {
  const { locale, t } = useLocale();
  const [route, setRoute] = useState<CleaningRoute | null>(null);
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<Profile[]>([]);
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [vehicleId, setVehicleId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [optimizing, setOptimizing] = useState(false);
  const [optimizeInfo, setOptimizeInfo] = useState<string | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [renaming, setRenaming] = useState(false);

  const load = useCallback(async () => {
    const supabase = createClient();
    const [
      routeRes,
      stopsRes,
      vehiclesRes,
      driversApi,
      assignmentRes,
    ] = await Promise.all([
      supabase.from("routes").select("*").eq("id", routeId).maybeSingle(),
      supabase
        .from("route_stops")
        .select("*")
        .eq("route_id", routeId)
        .order("sort_order"),
      supabase.from("vehicles").select("*").eq("active", true).order("name"),
      fetch("/api/admin/drivers").then(async (res) => {
        const body = (await res.json()) as {
          drivers?: Profile[];
          error?: string;
        };
        return { ok: res.ok, body };
      }),
      supabase
        .from("assignments")
        .select("*")
        .eq("route_id", routeId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    if (routeRes.error) setError(routeRes.error.message);
    const loaded = routeRes.data as CleaningRoute | null;
    setRoute(
      loaded
        ? {
            ...loaded,
            schedule_weekdays: loaded.schedule_weekdays ?? [],
            approx_start_time: loaded.approx_start_time ?? null,
            approx_end_time: loaded.approx_end_time ?? null,
          }
        : null,
    );
    setStops((stopsRes.data as RouteStop[]) ?? []);
    setVehicles((vehiclesRes.data as Vehicle[]) ?? []);
    if (driversApi.ok) {
      setDrivers(driversApi.body.drivers ?? []);
    } else {
      setDrivers([]);
      if (driversApi.body.error) setError(driversApi.body.error);
    }
    const a = (assignmentRes.data as Assignment) ?? null;
    setAssignment(a);
    if (a) {
      setVehicleId(a.vehicle_id);
      setDriverId(a.driver_id);
    }
  }, [routeId]);

  useDeferredLoad(load, [load]);

  async function persistStopOrder(next: RouteStop[]) {
    const supabase = createClient();
    await Promise.all(
      next.map((stop, index) =>
        supabase
          .from("route_stops")
          .update({ sort_order: index })
          .eq("id", stop.id),
      ),
    );
  }

  async function addStop(result: NominatimResult) {
    setError(null);
    const supabase = createClient();
    const { error: insertError } = await supabase.from("route_stops").insert({
      route_id: routeId,
      sort_order: stops.length,
      label: shortLabel(result.display_name),
      address: result.display_name,
      lat: Number(result.lat),
      lng: Number(result.lon),
      status: "pending",
    });
    if (insertError) setError(insertError.message);
    else await load();
  }

  async function removeStop(id: string) {
    const supabase = createClient();
    await supabase.from("route_stops").delete().eq("id", id);
    const next = stops.filter((s) => s.id !== id);
    setStops(next);
    await persistStopOrder(next);
    await load();
  }

  async function moveStop(id: string, direction: "up" | "down") {
    const index = stops.findIndex((s) => s.id === id);
    if (index < 0) return;
    const target = direction === "up" ? index - 1 : index + 1;
    if (target < 0 || target >= stops.length) return;
    const next = [...stops];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setStops(next);
    await persistStopOrder(next);
    await load();
  }

  async function optimizeStops() {
    if (stops.length < 2) {
      setError("Añade al menos 2 paradas para optimizar");
      return;
    }
    setOptimizing(true);
    setError(null);
    setOptimizeInfo(null);
    try {
      const result = await requestOptimizeRoute(
        stops.map((s) => ({ id: s.id, lat: s.lat, lng: s.lng })),
      );
      const byId = new Map(stops.map((s) => [s.id, s]));
      const next = result.orderedIds
        .map((id) => byId.get(id))
        .filter(Boolean) as RouteStop[];
      // por si faltara algún id
      for (const s of stops) {
        if (!next.find((x) => x.id === s.id)) next.push(s);
      }
      setStops(next);
      await persistStopOrder(next);
      setOptimizeInfo(formatOptimizeSummary(result));
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo optimizar");
    } finally {
      setOptimizing(false);
    }
  }

  async function updateStatus(status: RouteStatus) {
    const supabase = createClient();
    await supabase.from("routes").update({ status }).eq("id", routeId);
    await load();
  }

  async function saveWeekdays(next: number[]) {
    if (next.length === 0) {
      setError(t("pickWeekday"));
      return;
    }
    setError(null);
    setRoute((prev) =>
      prev ? { ...prev, schedule_weekdays: next } : prev,
    );
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("routes")
      .update({ schedule_weekdays: next })
      .eq("id", routeId);
    if (updateError) {
      setError(updateError.message);
      await load();
    }
  }

  async function saveApproxTimes(start: string, end: string) {
    setError(null);
    const approx_start_time = start || null;
    const approx_end_time = end || null;
    setRoute((prev) =>
      prev
        ? { ...prev, approx_start_time, approx_end_time }
        : prev,
    );
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("routes")
      .update({ approx_start_time, approx_end_time })
      .eq("id", routeId);
    if (updateError) {
      setError(updateError.message);
      await load();
    }
  }

  async function saveRouteName(e: FormEvent) {
    e.preventDefault();
    const next = draftName.trim();
    if (!next) {
      setError(t("routeNameEmpty"));
      return;
    }
    setRenaming(true);
    setError(null);
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("routes")
      .update({ name: next })
      .eq("id", routeId);
    setRenaming(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setRoute((prev) => (prev ? { ...prev, name: next } : prev));
    setEditingName(false);
  }

  async function saveAssignment() {
    if (!vehicleId || !driverId) {
      setError(t("pickVehicleDriver"));
      return;
    }
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const payload = {
      route_id: routeId,
      vehicle_id: vehicleId,
      driver_id: driverId,
      assigned_date:
        route?.scheduled_date ?? new Date().toISOString().slice(0, 10),
      active_stop_index: assignment?.active_stop_index ?? 0,
    };

    if (assignment) {
      const { error: upError } = await supabase
        .from("assignments")
        .update(payload)
        .eq("id", assignment.id);
      if (upError) setError(upError.message);
    } else {
      const { error: inError } = await supabase
        .from("assignments")
        .insert(payload);
      if (inError) setError(inError.message);
    }

    await supabase.from("routes").update({ status: "active" }).eq("id", routeId);
    setSaving(false);
    await load();
  }

  if (!route) {
    return (
      <div className="p-4 text-sm text-muted">
        {error ?? t("loadingRoute")}
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4 pb-10">
      <Link
        href="/admin/routes"
        className="inline-flex min-h-11 w-fit items-center gap-2 text-sm text-muted"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("back")}
      </Link>

      <div>
        {editingName ? (
          <form onSubmit={saveRouteName} className="flex items-center gap-2">
            <input
              autoFocus
              required
              value={draftName}
              onChange={(e) => setDraftName(e.target.value)}
              aria-label="Nombre de la ruta"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-lg font-semibold outline-none focus:border-brand"
            />
            <button
              type="submit"
              disabled={renaming}
              aria-label="Guardar nombre"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand text-white disabled:opacity-60"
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
            <h2 className="min-w-0 flex-1 text-lg font-semibold text-foreground">
              {route.name}
            </h2>
            <button
              type="button"
              onClick={() => {
                setDraftName(route.name);
                setEditingName(true);
              }}
              aria-label={t("renameRoute")}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-background hover:text-foreground"
            >
              <Pencil className="h-4 w-4" />
            </button>
          </div>
        )}
        <p className="mt-1 text-xs text-muted">
          {formatWeekdaysLong(route.schedule_weekdays, locale)} ·{" "}
          {formatApproxTimeRange(
            route.approx_start_time,
            route.approx_end_time,
            locale,
          )}{" "}
          · {t("statusLabel")} {routeStatusLabel(locale, route.status)}
        </p>
      </div>

      <section className="rounded-2xl border border-border bg-surface p-4">
        <WeekdayPicker
          value={route.schedule_weekdays ?? []}
          onChange={(next) => void saveWeekdays(next)}
        />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">
              {t("approxStart")}
            </span>
            <input
              type="time"
              value={toTimeInputValue(route.approx_start_time)}
              onBlur={(e) =>
                void saveApproxTimes(
                  e.target.value,
                  toTimeInputValue(route.approx_end_time),
                )
              }
              onChange={(e) =>
                setRoute((prev) =>
                  prev
                    ? { ...prev, approx_start_time: e.target.value || null }
                    : prev,
                )
              }
              className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">
              {t("approxEndShort")}
            </span>
            <input
              type="time"
              value={toTimeInputValue(route.approx_end_time)}
              onBlur={(e) =>
                void saveApproxTimes(
                  toTimeInputValue(route.approx_start_time),
                  e.target.value,
                )
              }
              onChange={(e) =>
                setRoute((prev) =>
                  prev
                    ? { ...prev, approx_end_time: e.target.value || null }
                    : prev,
                )
              }
              className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
            />
          </label>
        </div>
      </section>

      <div className="flex flex-wrap gap-2">
        {(["draft", "active", "done"] as RouteStatus[]).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => updateStatus(s)}
            className={`min-h-11 rounded-xl px-3 text-sm font-medium ${
              route.status === s
                ? "bg-brand text-white"
                : "border border-border bg-surface text-foreground/80"
            }`}
          >
            {routeStatusLabel(locale, s)}
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-border bg-surface p-4">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">
          {t("assignment")}
        </h3>
        <div className="flex flex-col gap-2">
          <select
            value={vehicleId}
            onChange={(e) => setVehicleId(e.target.value)}
            className="min-h-12 rounded-xl border border-border bg-background px-3 text-base"
          >
            <option value="">{t("vehiclePlaceholder")}</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
                {v.plate ? ` (${v.plate})` : ""}
              </option>
            ))}
          </select>
          <select
            value={driverId}
            onChange={(e) => setDriverId(e.target.value)}
            className="min-h-12 rounded-xl border border-border bg-background px-3 text-base"
          >
            <option value="">{t("driverPlaceholder")}</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.display_name || d.id.slice(0, 8)}
                {d.email ? ` · ${d.email}` : ""}
              </option>
            ))}
          </select>
          {drivers.length === 0 && (
            <p className="text-xs text-[var(--warning-fg)]">
              {t("noDrivers")}{" "}
              <Link href="/admin/drivers" className="font-medium underline">
                {t("addInDrivers")}
              </Link>
              .
            </p>
          )}
          <button
            type="button"
            disabled={saving}
            onClick={() => void saveAssignment()}
            className="min-h-12 rounded-xl bg-brand text-sm font-medium text-white disabled:opacity-60"
          >
            {saving ? t("saving") : t("saveAssignment")}
          </button>
        </div>
      </section>

      <section className="rounded-2xl border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted">
            {t("stops")}
          </h3>
          <button
            type="button"
            disabled={optimizing || stops.length < 2}
            onClick={() => void optimizeStops()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-3 text-sm font-medium text-white disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {optimizing ? t("optimizing") : t("optimizeOrder")}
          </button>
        </div>
        <p className="mb-3 text-xs text-muted">{t("optimizeHint")}</p>
        <AddressSearch
          onSelect={addStop}
          placeholder={t("addStopPlaceholder")}
        />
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
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-foreground">
                    {stop.label}
                  </p>
                  <p className="line-clamp-2 text-xs text-muted">
                    {stop.address}
                  </p>
                </div>
              </div>
              <div className="mt-2 flex gap-1">
                <IconBtn
                  label="Subir"
                  disabled={index === 0}
                  onClick={() => moveStop(stop.id, "up")}
                >
                  <ChevronUp className="h-5 w-5" />
                </IconBtn>
                <IconBtn
                  label="Bajar"
                  disabled={index === stops.length - 1}
                  onClick={() => moveStop(stop.id, "down")}
                >
                  <ChevronDown className="h-5 w-5" />
                </IconBtn>
                <IconBtn
                  label="Eliminar"
                  className="ml-auto text-red-600"
                  onClick={() => removeStop(stop.id)}
                >
                  <Trash2 className="h-5 w-5" />
                </IconBtn>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}

function IconBtn({
  label,
  onClick,
  disabled,
  children,
  className = "text-muted",
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 w-11 items-center justify-center rounded-xl active:bg-surface-2 disabled:opacity-30 ${className}`}
    >
      {children}
    </button>
  );
}
