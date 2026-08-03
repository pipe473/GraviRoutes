"use client";

import { CheckCircle2 } from "lucide-react";
import { useLocale } from "@/components/i18n/LocaleProvider";

type Props = {
  routeName?: string | null;
  stopCount: number;
  hint: string;
};

export default function RouteCompleteCard({
  routeName,
  stopCount,
  hint,
}: Props) {
  const { t } = useLocale();

  return (
    <div
      className="flex flex-col items-center gap-3 rounded-2xl border border-brand/25 bg-brand-soft px-4 py-8 text-center"
      role="status"
      aria-live="polite"
    >
      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand text-white shadow-sm">
        <CheckCircle2 className="h-9 w-9" strokeWidth={2.25} aria-hidden />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-ink/80">
          {t("journeyDone")}
        </p>
        <h2 className="mt-1 text-xl font-semibold text-brand-ink">
          {t("routeCompleted")}
        </h2>
        {routeName ? (
          <p className="mt-1 text-sm font-medium text-foreground">{routeName}</p>
        ) : null}
        <p className="mt-2 text-sm text-muted">
          {stopCount === 1
            ? t("stopsDoneOne")
            : t("stopsDoneMany", { count: stopCount })}
        </p>
      </div>
      <p className="max-w-xs text-sm text-brand-ink/90">{hint}</p>
    </div>
  );
}
