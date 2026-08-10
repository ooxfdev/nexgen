import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/core/config/env";
import { log } from "@/core/observability/logger";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { destinationForMembership } from "@/identity/services/authenticate-telegram";
import { resolveMembershipAccess } from "@/identity/services/access";
import { SESSION_COOKIE, verifySessionToken } from "@/identity/services/session";

export async function POST(request: NextRequest) {
  const env = getServerEnv();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? verifySessionToken(token, env.sessionSecret) : null;

  if (!session) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const limit = rateLimit({
    key: `${requestFingerprint(request.headers, "membership-recheck")}:${session.userId}`,
    limit: 6,
    windowSeconds: 60
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: "rate_limited" },
      { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const result = await resolveMembershipAccess(session, { force: true });
    const payload = {
      membership: result.state,
      destination: destinationForMembership(result.state),
      lastVerifiedAt: result.lastVerifiedAt
    };

    if (result.state === "unknown") {
      return NextResponse.json(payload, { status: 503 });
    }

    return NextResponse.json(payload);
  } catch (error) {
    log("error", "telegram.membership_recheck.failed", {
      userId: session.userId,
      reason: error instanceof Error ? error.message : "unknown"
    });
    return NextResponse.json({ error: "membership_recheck_failed" }, { status: 500 });
  }
}
