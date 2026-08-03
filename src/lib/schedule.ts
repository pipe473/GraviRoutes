import type { Locale } from "@/lib/i18n/dictionary";
import { translate } from "@/lib/i18n/dictionary";

/** ISO weekday: 1 = lunes … 7 = domingo */
export const WEEKDAY_VALUES = [1, 2, 3, 4, 5, 6, 7] as const;

export type IsoWeekday = (typeof WEEKDAY_VALUES)[number];

const WEEKDAY_KEYS = [
  { value: 1, short: "weekdayMonShort", label: "weekdayMon" },
  { value: 2, short: "weekdayTueShort", label: "weekdayTue" },
  { value: 3, short: "weekdayWedShort", label: "weekdayWed" },
  { value: 4, short: "weekdayThuShort", label: "weekdayThu" },
  { value: 5, short: "weekdayFriShort", label: "weekdayFri" },
  { value: 6, short: "weekdaySatShort", label: "weekdaySat" },
  { value: 7, short: "weekdaySunShort", label: "weekdaySun" },
] as const;

export function weekdayOptions(locale: Locale) {
  return WEEKDAY_KEYS.map((d) => ({
    value: d.value,
    short: translate(locale, d.short),
    label: translate(locale, d.label),
  }));
}

export function todayIsoWeekday(date: Date = new Date()): IsoWeekday {
  const js = date.getDay();
  return (js === 0 ? 7 : js) as IsoWeekday;
}

export function toggleWeekday(selected: number[], day: number): number[] {
  const set = new Set(selected);
  if (set.has(day)) set.delete(day);
  else set.add(day);
  return [...set].sort((a, b) => a - b);
}

export function formatWeekdays(
  days: number[] | null | undefined,
  locale: Locale = "es",
): string {
  if (!days?.length) return translate(locale, "noFixedDays");
  return WEEKDAY_KEYS.filter((d) => days.includes(d.value))
    .map((d) => translate(locale, d.short))
    .join("·");
}

export function formatWeekdaysLong(
  days: number[] | null | undefined,
  locale: Locale = "es",
): string {
  if (!days?.length) return translate(locale, "noWeeklyCalendar");
  return WEEKDAY_KEYS.filter((d) => days.includes(d.value))
    .map((d) => translate(locale, d.label))
    .join(", ");
}

export function toTimeInputValue(value: string | null | undefined): string {
  if (!value) return "";
  return value.slice(0, 5);
}

export function formatApproxTimeRange(
  start: string | null | undefined,
  end: string | null | undefined,
  locale: Locale = "es",
): string {
  const s = toTimeInputValue(start);
  const e = toTimeInputValue(end);
  if (!s && !e) return translate(locale, "noApproxTime");
  if (s && e) return `${s} – ${e}`;
  if (s) return `≈ ${s}`;
  return `${translate(locale, "untilApprox")} ${e}`;
}

export function isScheduledOn(
  days: number[] | null | undefined,
  date: Date = new Date(),
): boolean {
  if (!days?.length) return true;
  return days.includes(todayIsoWeekday(date));
}
