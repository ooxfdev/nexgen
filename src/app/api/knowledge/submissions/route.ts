import { NextRequest, NextResponse } from "next/server";
import { attachRequestId, observeRequest } from "@/core/observability/request";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { resolveMembershipAccess } from "@/identity/services/access";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";
import { normalizeResourceSubmissionInput } from "@/knowledge/domain/resource-submission";
import { createResourceSubmission } from "@/infrastructure/supabase/resource-submissions";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

const allowedFields = [
  "type",
  "title",
  "description",
  "sourceUrl",
  "originalCreator",
  "coverUrl",
  "categoryId",
  "language",
  "tagIds"
];

export async function POST(request: NextRequest) {
  const observation = observeRequest({
    event: "knowledge.resource_submit",
    method: request.method,
    path: "/api/knowledge/submissions",
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let userId: string | undefined;

  const respond = (response: NextResponse, status: number, metadata: Record<string, unknown> = {}) => {
    observation.complete(status, metadata);
    attachRequestId(response.headers, observation.requestId);
    return response;
  };
  const fail = (
    response: NextResponse,
    error: unknown,
    status: number,
    metadata: Record<string, unknown> = {}
  ) => {
    observation.fail(error, status, metadata);
    attachRequestId(response.headers, observation.requestId);
    return response;
  };

  try {
    if (!isTrustedMutationOrigin(request.headers, request.nextUrl.origin)) {
      return fail(
        NextResponse.json({ error: "invalid_origin" }, { status: 403, headers: responseHeaders }),
        new Error("MUTATION_ORIGIN_REJECTED"),
        403,
        { outcome: "invalid_origin" }
      );
    }

    const authorized = await requireRequestPermission(request, "knowledge.submit");
    userId = authorized.session.userId;
    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, "resource-submit")}:${userId}`,
      limit: 12,
      windowSeconds: 60
    });
    if (!limit.allowed) {
      return respond(
        NextResponse.json(
          { error: "rate_limited" },
          {
            status: 429,
            headers: { ...responseHeaders, "retry-after": String(limit.retryAfterSeconds) }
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

    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return respond(
        NextResponse.json({ error: "invalid_submission" }, { status: 400, headers: responseHeaders }),
        400,
        { userId, outcome: "invalid_body" }
      );
    }
    const record = body as Record<string, unknown>;
    if (Object.keys(record).some((key) => !allowedFields.includes(key))) {
      return respond(
        NextResponse.json({ error: "invalid_submission" }, { status: 400, headers: responseHeaders }),
        400,
        { userId, outcome: "unexpected_field" }
      );
    }

    let input;
    try {
      input = normalizeResourceSubmissionInput(record);
    } catch {
      return respond(
        NextResponse.json({ error: "invalid_submission" }, { status: 400, headers: responseHeaders }),
        400,
        { userId, outcome: "invalid_submission" }
      );
    }

    const resourceId = await createResourceSubmission(userId, input);
    return respond(
      NextResponse.json({ submission: { id: resourceId, status: "pending_review" } }, { status: 201, headers: responseHeaders }),
      201,
      { userId, resourceId, outcome: "submitted" }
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
      NextResponse.json({ error: "resource_submission_failed" }, { status: 500, headers: responseHeaders }),
      error,
      500,
      { userId }
    );
  }
}
