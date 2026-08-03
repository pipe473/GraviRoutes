"use client";

import { FormEvent, useCallback, useState } from "react";
import Link from "next/link";
import { Check, ChevronRight, Pencil, Plus, X } from "lucide-react";
import WeekdayPicker from "@/components/admin/WeekdayPicker";
import { useLocale } from "@/components/i18n/LocaleProvider";
import { routeStatusLabel } from "@/lib/i18n/dictionary";
import { createClient } from "@/lib/supabase/client";
import { formatApproxTimeRange, formatWeekdays } from "@/lib/schedule";
import { useDeferredLoad } from "@/lib/useDeferredLoad";
import type { CleaningRoute } from "@/types/route";

export default function RoutesManager() {
  const { locale, t } = useLocale();
  const [routes, setRoutes] = useState<CleaningRoute[]>([]);
  const [name, setName] = useState("");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");
  const [renaming, setRenaming] = useState(false);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data, error: qError } = await supabase
      .from("routes")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (qError) setError(qError.message);
    else {
      setRoutes(
        ((data as CleaningRoute[]) ?? []).map((r) => ({
          ...r,
          schedule_weekdays: r.schedule_weekdays ?? [],
          approx_start_time: r.approx_start_time ?? null,
          approx_end_time: r.approx_end_time ?? null,
        })),
      );
    }
    setLoading(false);
  }, []);

  useDeferredLoad(load, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (weekdays.length === 0) {
      setError(t("pickWeekday"));
      return;
    }
    const supabase = createClient();
    const { error: insertError } = await supabase.from("routes").insert({
      name: name.trim(),
      status: "draft",
      sort_order: routes.length,
      scheduled_date: null,
      schedule_weekdays: weekdays,
      approx_start_time: startTime || null,
      approx_end_time: endTime || null,
    });
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setName("");
    setWeekdays([]);
    setStartTime("08:00");
    setEndTime("");
    await load();
  }

  function startRename(route: CleaningRoute) {
    setEditingId(route.id);
    setDraftName(route.name);
    setError(null);
  }

  function cancelRename() {
    setEditingId(null);
    setDraftName("");
  }

  async function saveRename(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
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
      .eq("id", editingId);
    setRenaming(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setRoutes((prev) =>
      prev.map((r) => (r.id === editingId ? { ...r, name: next } : r)),
    );
    cancelRename();
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <h2 className="text-lg font-semibold text-foreground">{t("routesTitle")}</h2>

      <form
        onSubmit={onCreate}
        className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
      >
        <input
          required
          placeholder={t("routeNamePlaceholder")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
        />
        <WeekdayPicker value={weekdays} onChange={setWeekdays} />
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">
              {t("approxStart")}
            </span>
            <input
              type="time"
              required
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-muted">
              {t("approxEnd")}
            </span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
            />
          </label>
        </div>
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-medium text-white"
        >
          <Plus className="h-4 w-4" />
          {t("createRoute")}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {routes.map((route) => (
            <li
              key={route.id}
              className="rounded-2xl border border-border bg-surface"
            >
              {editingId === route.id ? (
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
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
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
                    href={`/admin/routes/${route.id}`}
                    className="flex min-h-14 min-w-0 flex-1 items-center gap-3 px-4 active:bg-background"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground">
                        {route.name}
                      </p>
                      <p className="text-xs text-muted">
                        {routeStatusLabel(locale, route.status)} ·{" "}
                        {formatWeekdays(route.schedule_weekdays, locale)} ·{" "}
                        {formatApproxTimeRange(
                          route.approx_start_time,
                          route.approx_end_time,
                          locale,
                        )}
                      </p>
                    </div>
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => startRename(route)}
                    aria-label={`Renombrar ${route.name}`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-background hover:text-foreground"
                  >
                    <Pencil className="h-4 w-4" />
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
