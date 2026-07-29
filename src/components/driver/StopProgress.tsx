"use client";

type Props = {
  total: number;
  /** Índice activo (0-based). Si todas hechas, pasa total. */
  activeIndex: number;
  allDone?: boolean;
};

/** Barra de puntos: hechas / actual / pendientes. */
export default function StopProgress({ total, activeIndex, allDone }: Props) {
  if (total <= 0) return null;

  return (
    <div
      className="flex items-center gap-1.5"
      aria-label={
        allDone
          ? `${total} paradas completadas`
          : `Parada ${activeIndex + 1} de ${total}`
      }
    >
      {Array.from({ length: total }, (_, i) => {
        const done = allDone || i < activeIndex;
        const current = !allDone && i === activeIndex;
        return (
          <span
            key={i}
            className={[
              "h-2 rounded-full transition-all",
              done ? "w-2 bg-brand" : "",
              current ? "w-5 bg-brand" : "",
              !done && !current ? "w-2 bg-border" : "",
            ].join(" ")}
          />
        );
      })}
    </div>
  );
}
