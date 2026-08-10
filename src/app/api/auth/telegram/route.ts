import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  // The legacy Telegram Login Widget callback proves Telegram identity but has
  // no browser state binding. Keep the route only as a compatibility bridge
  // and force all browser authentication through OIDC state + PKCE + nonce.
  return NextResponse.redirect(
    new URL("/api/auth/telegram/oidc/start", request.nextUrl.origin),
    307
  );
}
