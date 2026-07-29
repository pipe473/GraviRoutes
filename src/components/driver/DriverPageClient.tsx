"use client";

import { isDemoMode } from "@/lib/demo/mode";
import DemoDriverApp from "@/components/demo/DemoDriverApp";
import DriverShell from "@/components/driver/DriverShell";

export default function DriverPageClient() {
  if (isDemoMode()) {
    return <DemoDriverApp />;
  }
  return <DriverShell />;
}
