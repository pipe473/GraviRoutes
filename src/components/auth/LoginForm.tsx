"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import ThemeToggle from "@/components/theme/ThemeToggle";
import LocaleToggle from "@/components/i18n/LocaleToggle";
import { useLocale } from "@/components/i18n/LocaleProvider";

export default function LoginForm() {
  const { t } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isSupabaseConfigured()) {
    return (
      <div className="rounded-2xl border border-[var(--warning-border)] bg-[var(--warning-bg)] p-4 text-sm text-[var(--warning-fg)]">
        <p className="font-medium">{t("supabaseMissingTitle")}</p>
        <p className="mt-2">{t("supabaseMissingBody")}</p>
      </div>
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError || !data.user) {
      setError(authError?.message ?? "No se pudo iniciar sesión");
      setLoading(false);
      return;
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", data.user.id)
      .maybeSingle();

    const destination =
      next ?? (profile?.role === "admin" ? "/admin" : "/driver");
    router.replace(destination);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-foreground/80">
          {t("loginEmail")}
        </span>
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-12 rounded-2xl border border-border bg-surface-2 px-4 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-foreground/80">
          {t("loginPassword")}
        </span>
        <input
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="min-h-12 rounded-2xl border border-border bg-surface-2 px-4 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
      </label>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading}
        className="gravi-btn-primary min-h-12 rounded-2xl text-base font-medium disabled:opacity-60"
      >
        {loading ? t("loginEntering") : t("loginEnter")}
      </button>
    </form>
  );
}

export function LoginPageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center px-4">
      <div className="absolute right-3 top-3 safe-top flex items-center gap-2">
        <LocaleToggle />
        <ThemeToggle />
      </div>
      <div className="gravi-panel w-full max-w-sm rounded-3xl p-6 shadow-sm">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <Image
            src="/gravi-logo.jpg"
            alt="Solucions Gravi"
            width={179}
            height={45}
            className="h-10 w-auto object-contain"
            priority
          />
          <div>
            <h1 className="text-lg font-semibold text-foreground">
              GraviRoutes
            </h1>
            <LoginTagline />
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

function LoginTagline() {
  const { t } = useLocale();
  return <p className="text-xs text-muted">{t("loginTagline")}</p>;
}
