"use server";
import { createSession, sessionLifetime, validLogin } from "@/lib/session";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export async function login(formData: FormData) {
  const token = formData.get("token");
  if (!validLogin(token)) {
    redirect("/login?error=1");
  }
  const jar = await cookies();
  jar.set("_ba", await createSession(), {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: sessionLifetime,
    path: "/",
  });
  redirect("/");
}

export async function logout() {
  const jar = await cookies();
  jar.delete("_ba");
  redirect("/login");
}
