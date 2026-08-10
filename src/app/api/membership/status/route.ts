import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/core/config/env";
import { resolveMembershipAccess } from "@/identity/services/access";
import { SESSION_COOKIE, verifySessionToken } from "@/identity/services/session";

export async function GET(request: NextRequest) {
  const env = getServerEnv();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? verifySessionToken(token, env.sessionSecret) : null;

  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await resolveMembershipAccess(session);
  return NextResponse.json({
    membership: result.state,
    stale: result.stale,
    lastVerifiedAt: result.lastVerifiedAt
  });
}
