"use client";

import { FormEvent, useCallback, useState } from "react";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useDeferredLoad } from "@/lib/useDeferredLoad";
import type { CleaningRoute } from "@/types/route";

export default function RoutesManager() {
  const [routes, setRoutes] = useState<CleaningRoute[]>([]);
  const [name, setName] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data, error: qError } = await supabase
      .from("routes")
      .select("*")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
    if (qError) setError(qError.message);
    else setRoutes((data as CleaningRoute[]) ?? []);
    setLoading(false);
  }, []);

  useDeferredLoad(load, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createClient();
    const { error: insertError } = await supabase.from("routes").insert({
      name: name.trim(),
      status: "draft",
      sort_order: routes.length,
      scheduled_date: date || null,
    });
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setName("");
    await load();
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <h2 className="text-lg font-semibold text-foreground">Rutas</h2>

      <form
        onSubmit={onCreate}
        className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
      >
        <input
          required
          placeholder="Nombre de la ruta"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
        />
        <button
          type="submit"
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-medium text-white"
        >
          <Plus className="h-4 w-4" />
          Crear ruta
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading ? (
        <p className="text-sm text-muted">Cargando…</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {routes.map((route) => (
            <li key={route.id}>
              <Link
                href={`/admin/routes/${route.id}`}
                className="flex min-h-14 items-center gap-3 rounded-2xl border border-border bg-surface px-4 active:bg-background"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">{route.name}</p>
                  <p className="text-xs text-muted">
                    {route.status} · {route.scheduled_date ?? "Sin fecha"}
                  </p>
                </div>
                <ChevronRight className="h-5 w-5 text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
