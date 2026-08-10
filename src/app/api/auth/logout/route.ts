import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/core/config/env";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { SESSION_COOKIE } from "@/identity/services/session";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!isTrustedMutationOrigin(request.headers, request.nextUrl.origin)) {
    return NextResponse.json({ error: "invalid_origin" }, { status: 403 });
  }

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
