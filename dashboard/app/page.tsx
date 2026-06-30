import { Suspense } from "react";
import { Dashboard } from "./_components/Dashboard";

export default function Home() {
  return (
    <Suspense>
      <Dashboard />
    </Suspense>
  );
}
