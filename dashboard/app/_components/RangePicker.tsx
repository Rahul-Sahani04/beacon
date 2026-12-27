import { useRef, useState } from "react";
import { PRESETS, rangeError, type DateRange } from "@/lib/ranges";

export function RangePicker({
  range,
  today,
  onChange,
}: {
  range: DateRange & { label: string };
  today: string;
  onChange: (selection: DateRange | string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState<string>();

  return (
    <nav
      aria-label="Date range"
      className="flex gap-0.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1"
    >
      {[...PRESETS.map((p) => p.label), "Custom"].map((label) => (
        <button
          key={label}
          aria-pressed={label === range.label}
          className={`pill text-sm font-medium ${label === range.label ? "pill-active" : "hover:bg-slate-500/10"}`}
          onClick={() => {
            if (label !== "Custom") return onChange(label);
            setError(undefined);
            dialog.current?.querySelector("form")?.reset();
            dialog.current?.showModal();
          }}
        >
          {label}
        </button>
      ))}
      <dialog
        ref={dialog}
        aria-labelledby="range-heading"
        className="m-auto w-[min(90vw,24rem)] rounded-2xl bg-white dark:bg-slate-900 text-inherit p-6 shadow-xl backdrop:bg-slate-950/45"
      >
        <form
          key={range.startDate + range.endDate}
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            const dates = { startDate: String(form.get("from")), endDate: String(form.get("to")) };
            const issue = rangeError(dates, today);
            if (issue) return setError(issue);
            onChange(dates);
            dialog.current?.close();
          }}
        >
          <h2 className="text-lg font-semibold" id="range-heading">
            Custom date range
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Choose up to 366 days in UTC.</p>
          {(["from", "to"] as const).map((key) => (
            <label key={key} className="grid gap-1 text-sm font-medium">
              {key === "from" ? "Start date" : "End date"}
              <input
                className="rounded-lg border border-slate-400/60 p-2 w-full"
                type="date"
                name={key}
                required
                min="1970-01-01"
                max={today}
                defaultValue={key === "from" ? range.startDate : range.endDate}
              />
            </label>
          ))}
          {error && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <div className="flex gap-2 justify-end">
            <button type="button" className="pill" onClick={() => dialog.current?.close()}>
              Cancel
            </button>
            <button className="pill pill-active">Apply dates</button>
          </div>
        </form>
      </dialog>
    </nav>
  );
}
