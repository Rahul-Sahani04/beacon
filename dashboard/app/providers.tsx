"use client";

import { useMemo } from "react";
import {
  Authenticated,
  AuthLoading,
  ConvexProviderWithAuth,
  ConvexReactClient,
  Unauthenticated,
} from "convex/react";

async function fetchAccessToken() {
  try {
    const res = await fetch("/api/token", { method: "POST", cache: "no-store" });
    if (res.status === 401) window.location.replace("/login");
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

// Only mounted from the server-verified operator page. Wait for Convex to
// confirm the JWT before mounting any subscriptions.
function useOperator() {
  return { isLoading: false, isAuthenticated: true, fetchAccessToken };
}

export function ConvexClientProvider({ children }: { children: React.ReactNode }) {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const client = useMemo(() => (url ? new ConvexReactClient(url) : null), [url]);
  if (!client)
    return (
      <p role="alert" className="m-auto">
        Run npm run setup in the project root and restart.
      </p>
    );

  return (
    <ConvexProviderWithAuth client={client} useAuth={useOperator}>
      <AuthLoading>
        <p className="m-auto" role="status">
          Connecting to Beacon…
        </p>
      </AuthLoading>
      <Unauthenticated>
        <div className="m-auto max-w-sm p-6 text-center" role="alert">
          <h1 className="font-semibold">Couldn’t connect to your analytics</h1>
          <p className="my-3 text-sm">
            Check your connection and the dashboard signing key configuration.
          </p>
          <a className="underline" href="/">
            Retry
          </a>{" "}
          ·{" "}
          <a className="underline" href="/login">
            Sign in again
          </a>
        </div>
      </Unauthenticated>
      <Authenticated>{children}</Authenticated>
    </ConvexProviderWithAuth>
  );
}
