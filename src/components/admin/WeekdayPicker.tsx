"use client";

import { weekdayOptions, toggleWeekday } from "@/lib/schedule";
import { useLocale } from "@/components/i18n/LocaleProvider";

type Props = {
  value: number[];
  onChange: (next: number[]) => void;
  disabled?: boolean;
};

export default function WeekdayPicker({ value, onChange, disabled }: Props) {
  const { locale, t } = useLocale();
  const options = weekdayOptions(locale);

  return (
    <div>
      <p className="mb-2 text-xs font-medium text-muted">{t("weekdaysHint")}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((d) => {
          const active = value.includes(d.value);
          return (
            <button
              key={d.value}
              type="button"
              disabled={disabled}
              title={d.label}
              aria-pressed={active}
              onClick={() => onChange(toggleWeekday(value, d.value))}
              className={`flex h-11 min-w-11 items-center justify-center rounded-xl text-sm font-semibold transition-colors ${
                active
                  ? "bg-brand text-white"
                  : "border border-border bg-background text-muted"
              } disabled:opacity-50`}
            >
              {d.short}
            </button>
          );
        })}
      </div>
    </div>
  );
}
