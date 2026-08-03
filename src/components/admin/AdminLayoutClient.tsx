"use client";

import { isDemoMode } from "@/lib/demo/mode";
import DemoAdminApp from "@/components/demo/DemoAdminApp";
import SignOutButton from "@/components/auth/SignOutButton";
import ThemeToggle from "@/components/theme/ThemeToggle";
import Link from "next/link";
import { LayoutDashboard, Truck, Users, Route, Timer } from "lucide-react";

const links = [
  { href: "/admin", label: "Panel", icon: LayoutDashboard },
  { href: "/admin/vehicles", label: "Vehículos", icon: Truck },
  { href: "/admin/drivers", label: "Conductores", icon: Users },
  { href: "/admin/routes", label: "Rutas", icon: Route },
  { href: "/admin/sessions", label: "Tiempos", icon: Timer },
];

export default function AdminLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  if (isDemoMode()) {
    return <DemoAdminApp />;
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="gravi-header safe-top z-20">
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-brand">
              Super usuario
            </p>
            <h1 className="truncate text-base font-semibold text-foreground">
              GraviRoutes Admin
            </h1>
          </div>
          <ThemeToggle />
          <SignOutButton />
        </div>
        <nav className="flex gap-1 overflow-x-auto px-2 pb-2">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-3 text-sm font-medium text-foreground/80 active:bg-surface-2"
            >
              <Icon className="h-4 w-4 text-brand" aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <main className="flex min-h-0 flex-1 flex-col">{children}</main>
    </div>
  );
}
