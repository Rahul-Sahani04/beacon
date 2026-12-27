import { login } from "./actions";

const BeaconIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12.55a11 11 0 0 1 14.08 0"/>
    <path d="M1.42 9a16 16 0 0 1 21.16 0"/>
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
    <circle cx="12" cy="20" r="1" fill="currentColor"/>
  </svg>
);

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!process.env.DASHBOARD_TOKEN) {
    return <main className="m-auto p-8 text-center">
      <h1 className="text-xl font-semibold">Set up Beacon</h1>
      <p className="mt-2">Run <code>npm run setup</code> in the project root, then restart with <code>npm run dev</code>.</p>
    </main>;
  }
  const { error } = await searchParams;
  const failed = error === "1";

  return (
    <div className="relative flex items-center justify-center min-h-screen overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="orb orb-a" />
        <div className="orb orb-b" />
      </div>
      <div className="animate-enter relative w-full max-w-sm px-4">
        <div className="flex items-center gap-2 justify-center mb-8">
          <span className="grid place-items-center size-8 rounded-full bg-[var(--accent-soft)] text-[var(--accent-ink)]"><BeaconIcon /></span>
          <span className="text-base font-semibold text-slate-900 dark:text-white">Beacon</span>
        </div>

        <div className="card-lift bg-white/85 dark:bg-slate-900/85 backdrop-blur rounded-2xl border border-slate-200 dark:border-slate-800 p-8">
          <h1 className="text-sm font-semibold text-slate-900 dark:text-white mb-0.5">Sign in</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Enter your access key to continue.</p>

          {failed && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded-md px-3 py-2 mb-4">
              Wrong access key. Try again.
            </p>
          )}

          <form action={login} className="space-y-4">
            <div>
              <label htmlFor="token" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Access key
              </label>
              <input
                id="token"
                name="token"
                type="password"
                required
                autoFocus
                autoComplete="current-password"
                aria-invalid={failed}
                className="w-full border border-slate-200 dark:border-slate-700 rounded-md px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-400 dark:focus:ring-slate-500 focus:border-transparent"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-full px-4 py-2.5 text-sm font-semibold hover:bg-slate-700 dark:hover:bg-slate-200 active:scale-[0.99] transition-all shadow-lg shadow-slate-900/10 dark:shadow-black/30"
            >
              Continue
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
