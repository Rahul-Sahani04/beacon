"use client";

export default function ErrorPage() {
  return (
    <main role="alert" className="m-auto p-6 text-center">
      <h1 className="text-lg font-semibold">Analytics unavailable</h1>
      <p className="my-3 text-sm">Check your connection and try again.</p>
      <button className="pill pill-active" onClick={() => window.location.reload()}>
        Reload
      </button>
    </main>
  );
}
