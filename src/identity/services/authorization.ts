import type { NextRequest } from "next/server";
import { hasPermission } from "@/core/permissions/engine";
import type { Permission } from "@/core/permissions/types";
import { getUserPermissionKeys } from "@/identity/repository/user-repository";
import { requireRequestSession } from "./request-session";
import type { NexgenSession } from "./session";

export type AuthorizationErrorCode = "unauthorized" | "forbidden";

export class AuthorizationError extends Error {
  readonly code: AuthorizationErrorCode;
  readonly status: 401 | 403;
  readonly permission?: Permission;

  constructor(
    code: AuthorizationErrorCode,
    status: 401 | 403,
    permission?: Permission
  ) {
    super(permission ? `${code}:${permission}` : code);
    this.name = "AuthorizationError";
    this.code = code;
    this.status = status;
    this.permission = permission;
  }
}

export type AuthorizedRequest = {
  session: NexgenSession;
  permissions: Permission[];
};

/**
 * Server-side request authorization boundary.
 *
 * Role -> permission grants are resolved from the database. API routes ask
 * for a permission key and do not inspect role names directly.
 */
export async function requireRequestPermission(
  request: NextRequest,
  permission: Permission
): Promise<AuthorizedRequest> {
  let session: NexgenSession;

  try {
    session = requireRequestSession(request);
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      throw new AuthorizationError("unauthorized", 401);
    }
    throw error;
  }

  const permissions = await getUserPermissionKeys(session.userId);
  if (!hasPermission(permissions, permission)) {
    throw new AuthorizationError("forbidden", 403, permission);
  }

  return { session, permissions };
}

export function isAuthorizationError(error: unknown): error is AuthorizationError {
  return error instanceof AuthorizationError;
}
