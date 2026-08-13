import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { resolveMembershipAccess } from "@/identity/services/access";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";
import {
  isCanonicalAnalyticsUuid,
  normalizeBrokenLinkReviewInput
} from "@/knowledge/domain/knowledge-analytics";
import {
  createResourceBrokenLinkReport,
  reviewResourceBrokenLinkReports
} from "@/infrastructure/supabase/knowledge-analytics";
import { getPublishedLibraryResource } from "@/app/library/_data";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

type RouteContext = { params: Promise<{ resourceId: string }> };

export async function POST(request: NextRequest, context: RouteContext) {
  return handleBrokenLinkMutation(request, context, "report");
}

export async function PUT(request: NextRequest, context: RouteContext) {
  return handleBrokenLinkMutation(request, context, "review");
}

async function handleBrokenLinkMutation(
  request: NextRequest,
  context: RouteContext,
  action: "report" | "review"
) {
  const observation = observeRequest({
    event: "knowledge.broken_link_report",
    method: request.method,
    path: "/api/knowledge/resources/:resourceId/broken-link-report",
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let userId: string | undefined;
  let resourceId: string | undefined;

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
        { action, outcome: "invalid_origin" }
      );
    }

    const authorized = await requireRequestPermission(
      request,
      action === "review" ? "knowledge.review" : "knowledge.read"
    );
    userId = authorized.session.userId;
    ({ resourceId } = await context.params);

    if (!isCanonicalAnalyticsUuid(resourceId)) {
      return respond(
        NextResponse.json({ error: "resource_not_found" }, { status: 404, headers: responseHeaders }),
        404,
        { userId, action, outcome: "not_found" }
      );
    }

    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, `broken-link-${action}`)}:${userId}`,
      limit: action === "review" ? 30 : 8,
      windowSeconds: action === "review" ? 60 : 300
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
        { userId, resourceId, action, outcome: "rate_limited" }
      );
    }

    const access = await resolveMembershipAccess(authorized.session);
    if (access.state === "locked") {
      return respond(
        NextResponse.json({ error: "membership_required" }, { status: 403, headers: responseHeaders }),
        403,
        { userId, resourceId, action, outcome: "membership_locked" }
      );
    }
    if (access.state === "unknown") {
      return fail(
        NextResponse.json({ error: "membership_unavailable" }, { status: 503, headers: responseHeaders }),
        new Error("TELEGRAM_MEMBERSHIP_STATE_UNKNOWN"),
        503,
        { userId, resourceId, action, outcome: "membership_unknown" }
      );
    }

    if (action === "review") {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        body = null;
      }

      let input;
      try {
        input = normalizeBrokenLinkReviewInput(body);
      } catch {
        return respond(
          NextResponse.json({ error: "invalid_review" }, { status: 400, headers: responseHeaders }),
          400,
          { userId, resourceId, action, outcome: "invalid_review" }
        );
      }

      const reviewed = await reviewResourceBrokenLinkReports({
        resourceId,
        reviewerUserId: userId,
        decision: input.decision,
        note: input.note
      });
      return respond(
        NextResponse.json({ resourceId, status: input.decision, reviewed }, { headers: responseHeaders }),
        200,
        { userId, resourceId, action, decision: input.decision, reviewed }
      );
    }

    const resource = await getPublishedLibraryResource(resourceId);
    if (!resource || !resource.sourceUrl) {
      return respond(
        NextResponse.json({ error: "resource_not_reportable" }, { status: 404, headers: responseHeaders }),
        404,
        { userId, resourceId, action, outcome: "not_reportable" }
      );
    }

    const result = await createResourceBrokenLinkReport(userId, resource.id);
    return respond(
      NextResponse.json(
        { resourceId: resource.id, reported: true, created: result.created },
        { status: result.created ? 201 : 200, headers: responseHeaders }
      ),
      result.created ? 201 : 200,
      { userId, resourceId: resource.id, action, created: result.created }
    );
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(
        NextResponse.json({ error: error.code }, { status: error.status, headers: responseHeaders }),
        error.status,
        { userId, resourceId, action, outcome: error.code }
      );
    }

    if (error instanceof Error && error.message.includes("resource_broken_link_review_not_found")) {
      return respond(
        NextResponse.json({ error: "report_not_found" }, { status: 404, headers: responseHeaders }),
        404,
        { userId, resourceId, action, outcome: "report_not_found" }
      );
    }

    return fail(
      NextResponse.json({ error: "broken_link_report_failed" }, { status: 500, headers: responseHeaders }),
      error,
      500,
      { userId, resourceId, action }
    );
  }
}
