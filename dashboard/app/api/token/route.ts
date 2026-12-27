import { cookies } from "next/headers";
import { accessToken } from "@/lib/session";

export async function POST() {
  const token = await accessToken((await cookies()).get("_ba")?.value);
  return new Response(token, {
    status: token ? 200 : 401,
    headers: { "Cache-Control": "private, no-store" },
  });
}
