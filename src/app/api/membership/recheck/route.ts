import { NextRequest, NextResponse } from "next/server";
import { getServerEnv } from "@/core/config/env";
import {
  attachRequestId,
  observeRequest
} from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { destinationForMembership } from "@/identity/services/authenticate-telegram";
import { resolveMembershipAccess } from "@/identity/services/access";
import { SESSION_COOKIE, verifySessionToken } from "@/identity/services/session";

export async function POST(request: NextRequest) {
  const observation = observeRequest({
    event: "telegram.membership_recheck",
    method: request.method,
    path: request.nextUrl.pathname,
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let userId: string | undefined;

  function respond(
    response: NextResponse,
    status: number,
    metadata: Record<string, unknown> = {}
  ) {
    observation.complete(status, metadata);
    attachRequestId(response.headers, observation.requestId);
    return response;
  }

  function fail(
    response: NextResponse,
    error: unknown,
    status: number,
    metadata: Record<string, unknown> = {}
  ) {
    observation.fail(error, status, metadata);
    attachRequestId(response.headers, observation.requestId);
    return response;
  }

  try {
    if (!isTrustedMutationOrigin(request.headers, request.nextUrl.origin)) {
      return fail(
        NextResponse.json({ error: "invalid_origin" }, { status: 403 }),
        new Error("MUTATION_ORIGIN_REJECTED"),
        403,
        { outcome: "invalid_origin" }
      );
    }

    const env = getServerEnv();
    const token = request.cookies.get(SESSION_COOKIE)?.value;
    const session = token ? verifySessionToken(token, env.sessionSecret) : null;

    if (!session) {
      return respond(
        NextResponse.json({ error: "unauthorized" }, { status: 401 }),
        401,
        { outcome: "unauthorized" }
      );
    }

    userId = session.userId;
    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, "membership-recheck")}:${session.userId}`,
      limit: 6,
      windowSeconds: 60
    });

    if (!limit.allowed) {
      return respond(
        NextResponse.json(
          { error: "rate_limited" },
          { status: 429, headers: { "retry-after": String(limit.retryAfterSeconds) } }
        ),
        429,
        { userId, outcome: "rate_limited" }
      );
    }

    const result = await resolveMembershipAccess(session, { force: true });
    const payload = {
      membership: result.state,
      destination: destinationForMembership(result.state),
      lastVerifiedAt: result.lastVerifiedAt
    };

    if (result.state === "unknown") {
      return fail(
        NextResponse.json(payload, { status: 503 }),
        new Error("TELEGRAM_MEMBERSHIP_STATE_UNKNOWN"),
        503,
        { userId, membership: result.state }
      );
    }

    return respond(NextResponse.json(payload), 200, {
      userId,
      membership: result.state
    });
  } catch (error) {
    return fail(
      NextResponse.json({ error: "membership_recheck_failed" }, { status: 500 }),
      error,
      500,
      { userId }
    );
  }
}
