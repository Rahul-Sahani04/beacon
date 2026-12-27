import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { validSession } from "@/lib/session";
import { Dashboard } from "./_components/Dashboard";
import { ConvexClientProvider } from "./providers";

export default async function Home() {
  if (!(await validSession((await cookies()).get("_ba")?.value))) redirect("/login");
  if (!process.env.BEACON_SIGNING_KEY) {
    return (
      <p className="m-auto" role="alert">
        Run npm run setup from the Beacon root, then restart the dashboard.
      </p>
    );
  }
  const development = Boolean(
    process.env.BEACON_DEVELOPMENT_URL &&
    process.env.BEACON_DEVELOPMENT_URL === process.env.NEXT_PUBLIC_CONVEX_URL,
  );
  return (
    <ConvexClientProvider>
      <Dashboard development={development} />
    </ConvexClientProvider>
  );
}
