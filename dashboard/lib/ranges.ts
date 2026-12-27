export const PRESETS = [
  { label: "7D", days: 7 },
  { label: "30D", days: 30 },
  { label: "90D", days: 90 },
  { label: "6M", days: 180 },
] as const;

export type DateRange = { startDate: string; endDate: string };
const DAY = 86_400_000;

export function isoDate(time = Date.now()) {
  return new Date(time).toISOString().slice(0, 10);
}

export function rangeError({ startDate, endDate }: DateRange, today: string) {
  for (const day of [startDate, endDate]) {
    const value = Date.parse(day);
    if (!Number.isFinite(value) || isoDate(value) !== day || day < "1970-01-01") {
      return "Choose a valid start and end date.";
    }
  }
  if (startDate > endDate) return "Start date must be on or before the end date.";
  if (endDate > today) return "End date cannot be in the future.";
  if (Date.parse(endDate) - Date.parse(startDate) >= 366 * DAY) return "Select up to 366 days.";
}

export function previousRange({ startDate, endDate }: DateRange) {
  const start = Date.parse(startDate);
  return { startDate: isoDate(2 * start - Date.parse(endDate) - DAY), endDate: isoDate(start - DAY) };
}

export function selectedRange(params: URLSearchParams, today: string) {
  const custom = { startDate: params.get("from") ?? "", endDate: params.get("to") ?? "" };
  if (!rangeError(custom, today)) return { ...custom, label: "Custom" };
  const preset = PRESETS.find((p) => p.label === params.get("range")) ?? PRESETS[1];
  return {
    label: preset.label,
    endDate: today,
    startDate: isoDate(Date.parse(today) - (preset.days - 1) * DAY),
  };
}

export function dateLabel(day: string) {
  return new Date(day).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
