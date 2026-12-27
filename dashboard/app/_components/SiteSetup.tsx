import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/convex";
import { trackingCode, websiteDomain } from "@/lib/tracking";

type Site = { siteId: string; displayName: string };
export type SiteStep = { kind: "add" } | { kind: "install"; site: Site; duplicate?: boolean };
const inputClass =
  "w-full rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2.5 text-base bg-transparent";

function Install({
  site,
  duplicate,
  development,
}: {
  site: Site;
  duplicate?: boolean;
  development: boolean;
}) {
  const setup = useQuery(api.stats.trackingSetup, { siteId: site.siteId });
  const [format, setFormat] = useState<"HTML" | "Next.js">("HTML");
  const [feedback, setFeedback] = useState("");
  const codeRef = useRef<HTMLTextAreaElement>(null);
  const [opened] = useState(() => Date.now());
  if (setup === undefined) return <p role="status">Getting tracking code…</p>;
  if (!setup) return <p role="alert">This website is no longer registered.</p>;
  const code = trackingCode(setup.origin, site.siteId, format);
  const collector = new URL(setup.origin);
  const local = collector.protocol === "http:";

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setFeedback("Copied to clipboard.");
    } catch {
      codeRef.current?.select();
      setFeedback("Code selected. Use your device’s Copy command.");
    }
  }

  return (
    <div className="grid gap-4 min-w-0">
      <p className="text-sm break-words">
        {duplicate && "Already registered. "}Tracking for <strong>{site.siteId}</strong>
      </p>
      <p className="text-sm break-all text-slate-600 dark:text-slate-300">
        {local ? "Local" : development ? "Development" : "Connected"} collector ·{" "}
        <code>{collector.host}</code>
      </p>
      <div role="group" aria-label="Installation format" className="flex gap-1">
        {(["HTML", "Next.js"] as const).map((label) => (
          <button
            key={label}
            type="button"
            aria-pressed={format === label}
            className={`pill text-sm ${format === label ? "pill-active" : "hover:bg-slate-500/10"}`}
            onClick={() => {
              setFormat(label);
              setFeedback("");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="text-sm">
        {format === "HTML" ? (
          <>
            Paste this once inside the <code>&lt;head&gt;</code> of every page.
          </>
        ) : (
          <>
            Add <code>import Script from "next/script"</code> to <code>app/layout.tsx</code>. Paste the
            snippet inside <code>&lt;body&gt;</code>.
          </>
        )}{" "}
        Replace any earlier Beacon snippet to avoid double counting.
      </p>
      <textarea
        aria-label="Tracking snippet"
        ref={codeRef}
        readOnly
        value={code}
        rows={4}
        className="w-full font-mono text-xs leading-5 p-3 rounded-xl bg-slate-100 dark:bg-slate-950 break-all resize-none"
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="flex gap-3 flex-wrap items-center">
        <button type="button" onClick={copy} className="pill pill-active text-sm font-medium">
          Copy code
        </button>
        <span className="text-sm" role="status">
          {feedback}
        </span>
      </div>
      {!local && development && (
        <p className="text-sm text-amber-700 dark:text-amber-300">
          This code sends events to development. For a live website, copy the code from your production
          dashboard.
        </p>
      )}
      {local && (
        <p role="alert" className="text-sm text-amber-700 dark:text-amber-300">
          This collector runs locally. Use a public HTTPS deployment for a live website.
        </p>
      )}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-700 text-sm">
        <h3 className="font-semibold">Check installation</h3>
        <p className="mt-1 text-slate-600 dark:text-slate-300">
          Publish your changes and visit the site. Keep this window open to see incoming events.
        </p>
        <p role="status" className="mt-3 font-medium">
          {setup.lastEventAt === null ? (
            "Waiting for the first event…"
          ) : (
            <>
              {setup.lastEventAt >= opened ? "New event received" : "Last event"} ·{" "}
              {new Date(setup.lastEventAt).toLocaleString()}
            </>
          )}
        </p>
      </div>
    </div>
  );
}

export function SiteSetup({
  initial,
  development,
  onSelect,
  onClose,
}: {
  initial: SiteStep;
  development: boolean;
  onSelect: (siteId: string) => void;
  onClose: () => void;
}) {
  const addSite = useMutation(api.stats.addSite);
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState(initial);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  async function register(form: FormData) {
    if (saving) return;
    setError("");
    let domain: string;
    try {
      domain = websiteDomain(String(form.get("domain")));
    } catch (err) {
      setError((err as Error).message);
      return;
    }
    setSaving(true);
    try {
      const site = await addSite({ domain, displayName: String(form.get("displayName")) });
      setStep({ kind: "install", site, duplicate: !site.created });
      onSelect(site.siteId);
    } catch (err) {
      setError(
        err instanceof ConvexError
          ? String(err.data)
          : "Couldn’t register this website. Check your connection and retry.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="site-heading"
      onCancel={(e) => {
        if (saving) e.preventDefault();
      }}
      onClose={onClose}
      className="m-auto w-[min(92vw,32rem)] max-h-[90dvh] rounded-2xl bg-white dark:bg-slate-900 text-inherit p-5 sm:p-7 shadow-xl backdrop:bg-slate-950/50"
    >
      <div className="flex items-center justify-between mb-4">
        <h2 id="site-heading" className="font-semibold text-xl">
          {step.kind === "add" ? "Add website" : "Tracking code"}
        </h2>
        <button
          type="button"
          aria-label="Close"
          disabled={saving}
          onClick={() => dialog.current?.close()}
          className="rounded-lg size-8 text-xl hover:bg-slate-500/10"
        >
          ×
        </button>
      </div>
      {step.kind === "install" && (
        <Install development={development} site={step.site} duplicate={step.duplicate} />
      )}
      {step.kind === "add" && (
        <form
          className="grid gap-5 text-sm"
          onSubmit={(e) => {
            e.preventDefault();
            void register(new FormData(e.currentTarget));
          }}
        >
          <label className="grid gap-2 font-medium">
            Website address
            <input
              className={inputClass}
              name="domain"
              autoFocus
              required
              placeholder="example.com"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              disabled={saving}
            />
            <span className="font-normal text-slate-600 dark:text-slate-400">
              Paste a URL or domain. Only the hostname is used, including any subdomain.
            </span>
          </label>
          <label className="grid gap-2 font-medium">
            Display name (optional)
            <input
              name="displayName"
              className={inputClass}
              placeholder="My website"
              maxLength={80}
              disabled={saving}
            />
          </label>
          {error && (
            <p role="alert" className="text-red-600 dark:text-red-400">
              {error}
            </p>
          )}
          <button disabled={saving} className="pill pill-active disabled:opacity-60">
            {saving ? "Saving…" : "Get tracking code"}
          </button>
        </form>
      )}
    </dialog>
  );
}
