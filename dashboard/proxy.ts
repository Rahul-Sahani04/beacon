import { NextRequest, NextResponse } from "next/server";
import { validSession } from "@/lib/session";

export async function proxy(req: NextRequest) {
  if (await validSession(req.cookies.get("_ba")?.value)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = {
  matcher: ["/"],
};
