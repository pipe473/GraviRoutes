"use client";

import { LOCALES } from "@/lib/i18n/dictionary";
import { useLocale } from "@/components/i18n/LocaleProvider";

export default function LocaleToggle({
  className = "",
}: {
  className?: string;
}) {
  const { locale, setLocale, t } = useLocale();

  return (
    <div
      className={`inline-flex h-11 items-center rounded-xl border border-border bg-surface p-1 ${className}`}
      role="group"
      aria-label={t("localeToggle")}
    >
      {LOCALES.map((item) => (
        <button
          key={item.id}
          type="button"
          onClick={() => setLocale(item.id)}
          className={`min-h-9 min-w-9 rounded-lg px-2 text-xs font-semibold ${
            locale === item.id
              ? "bg-brand text-white"
              : "text-muted hover:text-foreground"
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
