"use client";

import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Trash2,
} from "lucide-react";
import type { Stop } from "@/types/route";
import { buildGoogleMapsStopUrl } from "@/lib/google-maps";

type StopListProps = {
  stops: Stop[];
  selectedStopId: string | null;
  onSelect: (id: string) => void;
  onToggleDone: (id: string) => void;
  onRemove: (id: string) => void;
  onMove: (id: string, direction: "up" | "down") => void;
};

export default function StopList({
  stops,
  selectedStopId,
  onSelect,
  onToggleDone,
  onRemove,
  onMove,
}: StopListProps) {
  if (stops.length === 0) {
    return (
      <p className="px-1 py-6 text-center text-sm text-muted">
        Aún no hay paradas. Busca una dirección para empezar la ruta.
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-2">
      {stops.map((stop, index) => {
        const selected = stop.id === selectedStopId;
        return (
          <li key={stop.id}>
            <article
              className={`rounded-2xl border px-3 py-3 transition-colors ${
                selected
                  ? "border-brand bg-brand-soft"
                  : "border-border bg-surface"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelect(stop.id)}
                className="flex w-full items-start gap-3 text-left"
              >
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-white ${
                    stop.done ? "bg-slate-400" : "bg-brand"
                  }`}
                >
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    className={`block text-sm font-medium ${
                      stop.done
                        ? "text-muted line-through"
                        : "text-foreground"
                    }`}
                  >
                    {stop.label}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-xs text-muted">
                    {stop.address}
                  </span>
                </span>
              </button>

              <div className="mt-3 flex items-center gap-1 border-t border-border pt-2">
                <IconButton
                  label={stop.done ? "Marcar pendiente" : "Marcar hecha"}
                  onClick={() => onToggleDone(stop.id)}
                >
                  <Check
                    className={`h-5 w-5 ${stop.done ? "text-brand" : "text-muted"}`}
                  />
                </IconButton>
                <IconButton
                  label="Subir"
                  disabled={index === 0}
                  onClick={() => onMove(stop.id, "up")}
                >
                  <ChevronUp className="h-5 w-5" />
                </IconButton>
                <IconButton
                  label="Bajar"
                  disabled={index === stops.length - 1}
                  onClick={() => onMove(stop.id, "down")}
                >
                  <ChevronDown className="h-5 w-5" />
                </IconButton>
                <a
                  href={buildGoogleMapsStopUrl(stop.lat, stop.lng)}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir ${stop.label} en Google Maps`}
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-muted active:bg-surface-2"
                >
                  <ExternalLink className="h-5 w-5" />
                </a>
                <IconButton
                  label="Eliminar parada"
                  onClick={() => onRemove(stop.id)}
                  className="ml-auto text-red-600 active:bg-red-50"
                >
                  <Trash2 className="h-5 w-5" />
                </IconButton>
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
  className = "text-muted active:bg-surface-2",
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
      className={`flex h-11 w-11 items-center justify-center rounded-xl disabled:opacity-30 ${className}`}
    >
      {children}
    </button>
  );
}
