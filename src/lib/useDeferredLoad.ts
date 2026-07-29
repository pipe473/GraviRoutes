import { useEffect, type DependencyList } from "react";

/** Carga datos diferida para evitar setState síncrono en el cuerpo del effect. */
export function useDeferredLoad(
  load: () => void | Promise<void>,
  deps: DependencyList,
) {
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (!cancelled) void load();
    }, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- caller passes deps
  }, deps);
}
