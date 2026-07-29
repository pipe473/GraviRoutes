"use client";

import dynamic from "next/dynamic";
import type { Stop } from "@/types/route";
import type { MapVehicle } from "./RouteMap";

type Props = {
  stops?: Stop[];
  vehicles?: MapVehicle[];
  selectedStopId?: string | null;
  onSelectStop?: (id: string) => void;
  className?: string;
  fitKey?: string | number;
};

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-surface-2 text-sm text-muted">
      Cargando mapa…
    </div>
  ),
});

export default function RouteMapDynamic(props: Props) {
  return <RouteMap {...props} />;
}
