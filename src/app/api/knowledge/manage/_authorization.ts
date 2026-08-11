import type { NextRequest } from "next/server";
import { rateLimit, requestFingerprint } from "@/core/security/rate-limit";
import { isTrustedMutationOrigin } from "@/core/security/request-origin";
import { resolveMembershipAccess } from "@/identity/services/access";
import { requireRequestPermission } from "@/identity/services/authorization";

export class CatalogAdminRequestError extends Error {
  constructor(
    readonly code: "invalid_origin" | "rate_limited" | "membership_required" | "membership_unavailable",
    readonly status: 403 | 429 | 503,
    readonly retryAfterSeconds?: number
  ) {
    super(code);
    this.name = "CatalogAdminRequestError";
  }
}

export async function requireCatalogAdminMutation(
  request: NextRequest,
  scope: string,
  limit = 40
): Promise<{ userId: string }> {
  if (!isTrustedMutationOrigin(request.headers, request.nextUrl.origin)) {
    throw new CatalogAdminRequestError("invalid_origin", 403);
  }

  const authorized = await requireRequestPermission(request, "admin.system");
  const userId = authorized.session.userId;
  const rate = rateLimit({
    key: `${requestFingerprint(request.headers, scope)}:${userId}`,
    limit,
    windowSeconds: 60
  });
  if (!rate.allowed) {
    throw new CatalogAdminRequestError("rate_limited", 429, rate.retryAfterSeconds);
  }

  const access = await resolveMembershipAccess(authorized.session);
  if (access.state === "locked") {
    throw new CatalogAdminRequestError("membership_required", 403);
  }
  if (access.state === "unknown") {
    throw new CatalogAdminRequestError("membership_unavailable", 503);
  }

  return { userId };
}
