import { login } from "./actions";

export default function LoginPage() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-slate-50">
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-8 w-full max-w-sm">
        <h1 className="text-xl font-semibold text-slate-900 mb-1">Beacon Analytics</h1>
        <p className="text-sm text-slate-500 mb-6">Enter your access key to continue.</p>
        <form action={login} className="space-y-4">
          <div>
            <label htmlFor="token" className="block text-sm font-medium text-slate-700 mb-1">
              Access key
            </label>
            <input
              id="token"
              name="token"
              type="password"
              required
              autoFocus
              className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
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
