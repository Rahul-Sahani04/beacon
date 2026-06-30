import { login } from "./actions";

const BeaconIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.55a11 11 0 0 1 14.08 0"/>
    <path d="M1.42 9a16 16 0 0 1 21.16 0"/>
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0"/>
    <circle cx="12" cy="20" r="1" fill="currentColor"/>
  </svg>
);

export default function LoginPage() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-sm p-8 w-full max-w-sm">
        <div className="flex items-center gap-2.5 mb-1">
          <span className="text-indigo-500"><BeaconIcon /></span>
          <h1 className="text-xl font-semibold text-slate-900 dark:text-white">Beacon Analytics</h1>
        </div>
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">Enter your access key to continue.</p>
        <form action={login} className="space-y-4">
          <div>
            <label htmlFor="token" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Access key
            </label>
            <input
              id="token"
              name="token"
              type="password"
              required
              autoFocus
              className="w-full border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-2 text-sm bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-indigo-600 text-white rounded-lg px-4 py-2 text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            Sign in
          </button>
        </form>
      </div>
    </div>
  );
}
