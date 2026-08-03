"use client";

import { FormEvent, useCallback, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useDeferredLoad } from "@/lib/useDeferredLoad";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { Vehicle } from "@/types/route";

export default function VehiclesManager() {
  const { t } = useLocale();
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [name, setName] = useState("");
  const [plate, setPlate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data, error: qError } = await supabase
      .from("vehicles")
      .select("*")
      .order("created_at", { ascending: false });
    if (qError) setError(qError.message);
    else setVehicles((data as Vehicle[]) ?? []);
    setLoading(false);
  }, []);

  useDeferredLoad(load, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createClient();
    const { error: insertError } = await supabase.from("vehicles").insert({
      name: name.trim(),
      plate: plate.trim() || null,
      active: true,
    });
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setName("");
    setPlate("");
    await load();
  }

  async function toggleActive(vehicle: Vehicle) {
    const supabase = createClient();
    await supabase
      .from("vehicles")
      .update({ active: !vehicle.active })
      .eq("id", vehicle.id);
    await load();
  }

  async function remove(id: string) {
    if (!confirm(t("deleteVehicleConfirm"))) return;
    const supabase = createClient();
    const { error: delError } = await supabase
      .from("vehicles")
      .delete()
      .eq("id", id);
    if (delError) setError(delError.message);
    else await load();
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <h2 className="text-lg font-semibold text-foreground">
        {t("vehiclesTitle")}
      </h2>

      <form
        onSubmit={onCreate}
        className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
      >
        <input
          required
          placeholder={t("vehicleNamePlaceholder")}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
        />
        <input
          placeholder={t("plateOptional")}
          value={plate}
          onChange={(e) => setPlate(e.target.value)}
          className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
        />
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-medium text-white active:bg-brand-hover"
        >
          <Plus className="h-4 w-4" />
          {t("addVehicle")}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : vehicles.length === 0 ? (
        <p className="text-sm text-muted">{t("noVehicles")}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {vehicles.map((v) => (
            <li
              key={v.id}
              className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-3 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium text-foreground">{v.name}</p>
                <p className="text-xs text-muted">
                  {v.plate || t("noPlate")} ·{" "}
                  {v.active ? t("vehicleActive") : t("vehicleInactive")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleActive(v)}
                className="min-h-11 rounded-xl border border-border px-3 text-sm"
              >
                {v.active ? t("deactivate") : t("activate")}
              </button>
              <button
                type="button"
                aria-label="Eliminar"
                onClick={() => remove(v.id)}
                className="flex h-11 w-11 items-center justify-center rounded-xl text-red-600 active:bg-red-50"
              >
                <Trash2 className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
