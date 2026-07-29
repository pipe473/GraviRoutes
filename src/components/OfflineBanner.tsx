"use client";

import { useSyncExternalStore } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { useOnlineStatus } from "@/hooks/useOnlineStatus";
import {
  getOfflineQueueCount,
  subscribeOfflineQueue,
} from "@/lib/offline/queue";

type Props = {
  syncing?: boolean;
  onRetrySync?: () => void;
  /** Demo: no hay cola de sync remota */
  localOnly?: boolean;
};

export default function OfflineBanner({
  syncing,
  onRetrySync,
  localOnly,
}: Props) {
  const online = useOnlineStatus();
  const pending = useSyncExternalStore(
    subscribeOfflineQueue,
    getOfflineQueueCount,
    () => 0,
  );

  if (online && pending === 0 && !syncing) return null;

  if (!online) {
    return (
      <div className="flex items-start gap-2 border-b border-[var(--warning-border)] bg-[var(--warning-bg)] px-4 py-2 text-sm text-[var(--warning-fg)]">
        <CloudOff className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-medium">Sin conexión</p>
          <p className="text-xs text-[var(--warning-fg)]">
            {localOnly
              ? "Seguimos guardando en este dispositivo. Al recuperar red, el flujo sigue normal."
              : "Tus acciones se guardan aquí y se subirán al recuperar internet."}
            {pending > 0 ? ` (${pending} pendientes)` : ""}
          </p>
        </div>
      </div>
    );
  }

  if (pending > 0 || syncing) {
    return (
      <div className="flex items-center gap-2 border-b border-brand/30 bg-brand-soft px-4 py-2 text-sm text-brand-ink">
        <RefreshCw
          className={`h-4 w-4 shrink-0 ${syncing ? "animate-spin" : ""}`}
          aria-hidden
        />
        <p className="min-w-0 flex-1 text-xs">
          {syncing
            ? "Sincronizando cambios…"
            : `${pending} cambio${pending === 1 ? "" : "s"} pendiente${pending === 1 ? "" : "s"} de subir`}
        </p>
        {onRetrySync && !syncing && (
          <button
            type="button"
            onClick={onRetrySync}
            className="min-h-9 rounded-lg px-2 text-xs font-medium underline"
          >
            Reintentar
          </button>
        )}
      </div>
    );
  }

  return null;
}
