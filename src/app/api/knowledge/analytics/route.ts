import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { resolveMembershipAccess } from "@/identity/services/access";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";
import { normalizeKnowledgeClientAnalyticsInput } from "@/knowledge/domain/knowledge-analytics";
import { recordKnowledgeActivityEvent } from "@/infrastructure/supabase/knowledge-analytics";
import { getPublishedLibraryResource } from "@/app/library/_data";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

export async function POST(request: NextRequest) {
  const observation = observeRequest({
    event: "knowledge.analytics_event",
    method: request.method,
    path: "/api/knowledge/analytics",
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let userId: string | undefined;

  function respond(response: NextResponse, status: number, metadata: Record<string, unknown> = {}) {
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
        NextResponse.json({ error: "invalid_origin" }, { status: 403, headers: responseHeaders }),
        new Error("MUTATION_ORIGIN_REJECTED"),
        403,
        { outcome: "invalid_origin" }
      );
    }

    const authorized = await requireRequestPermission(request, "knowledge.read");
    userId = authorized.session.userId;

    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, "knowledge-analytics")}:${userId}`,
      limit: 120,
      windowSeconds: 60
    });
    if (!limit.allowed) {
      return respond(
        NextResponse.json(
          { error: "rate_limited" },
          {
            status: 429,
            headers: {
              ...responseHeaders,
              "retry-after": String(limit.retryAfterSeconds)
            }
          }
        ),
        429,
        { userId, outcome: "rate_limited" }
      );
    }

    const access = await resolveMembershipAccess(authorized.session);
    if (access.state === "locked") {
      return respond(
        NextResponse.json({ error: "membership_required" }, { status: 403, headers: responseHeaders }),
        403,
        { userId, outcome: "membership_locked" }
      );
    }
    if (access.state === "unknown") {
      return fail(
        NextResponse.json({ error: "membership_unavailable" }, { status: 503, headers: responseHeaders }),
        new Error("TELEGRAM_MEMBERSHIP_STATE_UNKNOWN"),
        503,
        { userId, outcome: "membership_unknown" }
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = null;
    }

    let input;
    try {
      input = normalizeKnowledgeClientAnalyticsInput(body);
    } catch {
      return respond(
        NextResponse.json({ error: "invalid_analytics_event" }, { status: 400, headers: responseHeaders }),
        400,
        { userId, outcome: "invalid_input" }
      );
    }

    if (input.event === "resource_open") {
      const resource = await getPublishedLibraryResource(input.resourceId);
      if (!resource) {
        return respond(
          NextResponse.json({ error: "resource_not_found" }, { status: 404, headers: responseHeaders }),
          404,
          { userId, outcome: "resource_not_found" }
        );
      }
      await recordKnowledgeActivityEvent({
        eventType: "knowledge.resource.opened",
        userId,
        resourceId: resource.id
      });
      return respond(
        NextResponse.json({ recorded: true }, { status: 202, headers: responseHeaders }),
        202,
        { userId, event: input.event, resourceId: resource.id }
      );
    }

    await recordKnowledgeActivityEvent({
      eventType: "knowledge.search.performed",
      userId,
      queryPresent: input.queryPresent,
      page: input.page,
      type: input.type,
      category: input.category,
      tag: input.tag
    });
    return respond(
      NextResponse.json({ recorded: true }, { status: 202, headers: responseHeaders }),
      202,
      { userId, event: input.event, queryPresent: input.queryPresent, page: input.page }
    );
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(
        NextResponse.json({ error: error.code }, { status: error.status, headers: responseHeaders }),
        error.status,
        { userId, outcome: error.code }
      );
    }

    return fail(
      NextResponse.json({ error: "analytics_event_failed" }, { status: 500, headers: responseHeaders }),
      error,
      500,
      { userId }
    );
  }
}
