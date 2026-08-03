"use client";

import SignOutButton from "@/components/auth/SignOutButton";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LocaleToggle from "@/components/i18n/LocaleToggle";
import { useLocale } from "@/components/i18n/LocaleProvider";
import Link from "next/link";
import { LayoutDashboard, Truck, Users, Route, Timer } from "lucide-react";

export default function AdminLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useLocale();

  const links = [
    { href: "/admin", label: t("navPanel"), icon: LayoutDashboard },
    { href: "/admin/vehicles", label: t("navVehicles"), icon: Truck },
    { href: "/admin/drivers", label: t("navDrivers"), icon: Users },
    { href: "/admin/routes", label: t("navRoutes"), icon: Route },
    { href: "/admin/sessions", label: t("navSessions"), icon: Timer },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <header className="gravi-header safe-top z-20">
        <div className="flex items-center gap-2 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wide text-brand">
              {t("adminBadge")}
            </p>
            <h1 className="truncate text-base font-semibold text-foreground">
              {t("adminTitle")}
            </h1>
          </div>
          <LocaleToggle />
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
