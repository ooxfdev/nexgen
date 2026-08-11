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
  isSubmissionUuid,
  normalizeResourceReviewInput
} from "@/knowledge/domain/resource-submission";
import { reviewResourceSubmission } from "@/infrastructure/supabase/resource-submissions";

const responseHeaders = {
  "cache-control": "private, no-store, max-age=0",
  vary: "cookie"
};

const reviewFields = [
  "decision",
  "note",
  "rightsStatus",
  "sourceUrl",
  "originalCreator",
  "rightsVerified"
] as const;

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ submissionId: string }> }
) {
  const { submissionId } = await params;
  const observation = observeRequest({
    event: "knowledge.resource_review",
    method: request.method,
    path: "/api/knowledge/reviews/[submissionId]",
    headers: request.headers,
    slowThresholdMs: 1_500
  });
  let reviewerUserId: string | undefined;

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
    if (!isSubmissionUuid(submissionId)) {
      return respond(
        NextResponse.json({ error: "not_found" }, { status: 404, headers: responseHeaders }),
        404,
        { outcome: "invalid_id" }
      );
    }
    if (!isTrustedMutationOrigin(request.headers, request.nextUrl.origin)) {
      return fail(
        NextResponse.json({ error: "invalid_origin" }, { status: 403, headers: responseHeaders }),
        new Error("MUTATION_ORIGIN_REJECTED"),
        403,
        { outcome: "invalid_origin" }
      );
    }

    const authorized = await requireRequestPermission(request, "knowledge.review");
    reviewerUserId = authorized.session.userId;
    const limit = rateLimit({
      key: `${requestFingerprint(request.headers, "resource-review")}:${reviewerUserId}`,
      limit: 30,
      windowSeconds: 60
    });
    if (!limit.allowed) {
      return respond(
        NextResponse.json(
          { error: "rate_limited" },
          { status: 429, headers: { ...responseHeaders, "retry-after": String(limit.retryAfterSeconds) } }
        ),
        429,
        { reviewerUserId, submissionId, outcome: "rate_limited" }
      );
    }

    const access = await resolveMembershipAccess(authorized.session);
    if (access.state === "locked") {
      return respond(
        NextResponse.json({ error: "membership_required" }, { status: 403, headers: responseHeaders }),
        403,
        { reviewerUserId, submissionId, outcome: "membership_locked" }
      );
    }
    if (access.state === "unknown") {
      return fail(
        NextResponse.json({ error: "membership_unavailable" }, { status: 503, headers: responseHeaders }),
        new Error("TELEGRAM_MEMBERSHIP_STATE_UNKNOWN"),
        503,
        { reviewerUserId, submissionId, outcome: "membership_unknown" }
      );
    }

    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return respond(
        NextResponse.json({ error: "invalid_review" }, { status: 400, headers: responseHeaders }),
        400,
        { reviewerUserId, submissionId, outcome: "invalid_body" }
      );
    }
    const record = body as Record<string, unknown>;
    if (Object.keys(record).some((key) => !reviewFields.includes(key as (typeof reviewFields)[number]))) {
      return respond(
        NextResponse.json({ error: "invalid_review" }, { status: 400, headers: responseHeaders }),
        400,
        { reviewerUserId, submissionId, outcome: "unexpected_field" }
      );
    }

    let input;
    try {
      input = normalizeResourceReviewInput(record);
    } catch {
      return respond(
        NextResponse.json({ error: "invalid_review" }, { status: 400, headers: responseHeaders }),
        400,
        { reviewerUserId, submissionId, outcome: "invalid_review" }
      );
    }

    const status = await reviewResourceSubmission(
      submissionId,
      reviewerUserId,
      input.decision,
      input.note,
      input.rights
    );
    return respond(
      NextResponse.json({ submission: { id: submissionId, status } }, { headers: responseHeaders }),
      200,
      { reviewerUserId, submissionId, decision: input.decision, status, outcome: "reviewed" }
    );
  } catch (error) {
    if (isAuthorizationError(error)) {
      return respond(
        NextResponse.json({ error: error.code }, { status: error.status, headers: responseHeaders }),
        error.status,
        { reviewerUserId, submissionId, outcome: error.code }
      );
    }
    const notPending = error instanceof Error && error.message.includes("resource_review_not_pending");
    if (notPending) {
      return respond(
        NextResponse.json({ error: "not_found" }, { status: 404, headers: responseHeaders }),
        404,
        { reviewerUserId, submissionId, outcome: "not_pending" }
      );
    }
    return fail(
      NextResponse.json({ error: "resource_review_failed" }, { status: 500, headers: responseHeaders }),
      error,
      500,
      { reviewerUserId, submissionId }
    );
  }
}
