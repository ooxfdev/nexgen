import { NextResponse } from "next/server";
import { getServerEnv } from "@/core/config/env";
import { SESSION_COOKIE } from "@/identity/services/session";

export const dynamic = "force-dynamic";

export async function POST() {
  const env = getServerEnv();
  const response = NextResponse.redirect(new URL("/auth/telegram", env.appUrl), 303);
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: env.appEnv !== "development",
    path: "/",
    maxAge: 0
  });
  return response;
}
