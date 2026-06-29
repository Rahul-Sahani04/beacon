"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function login(formData: FormData) {
  const token = formData.get("token") as string;
  if (!token || token !== process.env.DASHBOARD_TOKEN) {
    redirect("/login?error=1");
  }
  const jar = await cookies();
  jar.set("_ba", process.env.DASHBOARD_TOKEN!, {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
  redirect("/");
}

export async function logout() {
  const jar = await cookies();
  jar.delete("_ba");
  redirect("/login");
}
