"use client";

import { FormEvent, useCallback, useState } from "react";
import { Check, Pencil, Plus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useDeferredLoad } from "@/lib/useDeferredLoad";
import { useLocale } from "@/components/i18n/LocaleProvider";
import type { Profile } from "@/types/route";

export default function DriversManager() {
  const { t } = useLocale();
  const [drivers, setDrivers] = useState<Profile[]>([]);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/admin/drivers");
      const body = (await res.json()) as {
        drivers?: Profile[];
        error?: string;
      };
      if (!res.ok) {
        setError(body.error ?? "No se pudieron cargar los conductores");
        setDrivers([]);
      } else {
        setDrivers(body.drivers ?? []);
      }
    } catch {
      setError("Error de red al cargar conductores");
      setDrivers([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useDeferredLoad(load, [load]);

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/drivers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          displayName: displayName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const body = (await res.json()) as { error?: string; ok?: boolean };
      if (!res.ok) {
        setError(body.error ?? "No se pudo crear el conductor");
        return;
      }
      setDisplayName("");
      setEmail("");
      setPassword("");
      setInfo(t("driverCreated"));
      await load();
    } catch {
      setError(t("loadRouteError"));
    } finally {
      setSaving(false);
    }
  }

  async function saveRename(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    const next = draftName.trim();
    if (!next) {
      setError("El nombre no puede estar vacío");
      return;
    }
    setError(null);
    const supabase = createClient();
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ display_name: next })
      .eq("id", editingId);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    setDrivers((prev) =>
      prev.map((d) =>
        d.id === editingId ? { ...d, display_name: next } : d,
      ),
    );
    setEditingId(null);
    setDraftName("");
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4">
      <div>
        <h2 className="text-lg font-semibold text-foreground">
          {t("driversTitle")}
        </h2>
        <p className="mt-1 text-sm text-muted">{t("driversHint")}</p>
      </div>

      <form
        onSubmit={onCreate}
        className="flex flex-col gap-2 rounded-2xl border border-border bg-surface p-4"
      >
        <input
          required
          placeholder={t("displayName")}
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
        />
        <input
          required
          type="email"
          placeholder={t("emailLogin")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
        />
        <input
          required
          type="password"
          minLength={6}
          placeholder={t("tempPassword")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="min-h-12 rounded-xl border border-border bg-background px-3 text-base outline-none focus:border-brand"
        />
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-medium text-white disabled:opacity-60"
        >
          <Plus className="h-4 w-4" />
          {saving ? t("creating") : t("addDriver")}
        </button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}
      {info && <p className="text-sm text-brand-ink">{info}</p>}

      {loading ? (
        <p className="text-sm text-muted">{t("loading")}</p>
      ) : drivers.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-4 py-6 text-sm text-muted">
          {t("noDriversYet")}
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
                  <div className="min-w-0 flex-1 py-1">
                    <p className="font-medium text-foreground">
                      {d.display_name || t("noName")}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {d.email || "Sin email"}
                    </p>
                  </div>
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
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
