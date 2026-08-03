"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Loader2, Search, X } from "lucide-react";
import {
  searchAddress,
  shortLabel,
  type NominatimResult,
} from "@/lib/nominatim";

type AddressSearchProps = {
  onSelect: (result: NominatimResult) => void;
  disabled?: boolean;
  placeholder?: string;
};

export default function AddressSearch({
  onSelect,
  disabled,
  placeholder = "Añadir parada (dirección)…",
}: AddressSearchProps) {
  const listId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NominatimResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const canSearch = query.trim().length >= 3;
  const visibleResults = canSearch ? results : [];

  useEffect(() => {
    if (!canSearch) return;

    const trimmed = query.trim();
    const timer = window.setTimeout(async () => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);
      setError(null);

      try {
        const data = await searchAddress(trimmed, {
          limit: 6,
          signal: controller.signal,
        });
        setResults(data);
        setOpen(true);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError("No se pudo buscar. Inténtalo de nuevo.");
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 400);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [query, canSearch]);

  function handlePick(result: NominatimResult) {
    onSelect(result);
    setQuery("");
    setResults([]);
    setOpen(false);
  }

  function handleQueryChange(value: string) {
    setQuery(value);
    if (value.trim().length < 3) {
      setResults([]);
      setError(null);
      setOpen(false);
      setLoading(false);
    }
  }

  return (
    <div className="relative">
      <label htmlFor="address-search" className="sr-only">
        Buscar dirección
      </label>
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-background px-3 py-2.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
        {loading ? (
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-muted" />
        ) : (
          <Search className="h-5 w-5 shrink-0 text-muted" aria-hidden />
        )}
        <input
          id="address-search"
          type="search"
          enterKeyHint="search"
          autoComplete="street-address"
          placeholder={placeholder}
          value={query}
          disabled={disabled}
          onChange={(e) => handleQueryChange(e.target.value)}
          onFocus={() => visibleResults.length > 0 && setOpen(true)}
          aria-controls={listId}
          aria-autocomplete="list"
          className="min-h-11 w-full bg-transparent text-base text-foreground outline-none placeholder:text-muted disabled:opacity-50"
        />
        {query && (
          <button
            type="button"
            aria-label="Limpiar búsqueda"
            onClick={() => handleQueryChange("")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted active:bg-surface-2"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {error && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}

      {open && visibleResults.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 z-30 mt-2 max-h-64 overflow-auto rounded-2xl border border-border bg-surface py-1 shadow-lg"
        >
          {visibleResults.map((result) => (
            <li key={result.place_id} role="option" aria-selected={false}>
              <button
                type="button"
                className="flex w-full flex-col gap-0.5 px-4 py-3 text-left active:bg-brand-soft"
                onClick={() => handlePick(result)}
              >
                <span className="text-sm font-medium text-foreground">
                  {shortLabel(result.display_name)}
                </span>
                <span className="line-clamp-2 text-xs text-muted">
                  {result.display_name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
