import { login } from "./actions";

const BeaconIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.55a11 11 0 0 1 14.08 0"/>
    <path d="M1.42 9a16 16 0 0 1 21.16 0"/>
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
    <circle cx="12" cy="20" r="1" fill="currentColor"/>
  </svg>
);

export default function LoginPage() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="w-full max-w-sm px-4">
        <div className="flex items-center gap-2 justify-center mb-8">
          <span className="text-slate-700 dark:text-slate-300"><BeaconIcon /></span>
          <span className="text-base font-semibold text-slate-900 dark:text-white">Beacon</span>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 p-8">
          <h1 className="text-sm font-semibold text-slate-900 dark:text-white mb-0.5">Sign in</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Enter your access key to continue.</p>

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
                className="w-full border border-slate-200 dark:border-slate-700 rounded-md px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-400 dark:focus:ring-slate-500 focus:border-transparent"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-md px-4 py-2 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors"
            >
              Continue
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
