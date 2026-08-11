import { requirePermission } from "@/core/permissions/engine";
import type { Permission } from "@/core/permissions/types";
import { getUserInternationalPreferences } from "@/identity/repository/profile-repository";
import {
  getUserIdentitySummary,
  getUserPermissionKeys
} from "@/identity/repository/user-repository";
import { requireActivePageAccess } from "@/identity/services/page-access";

export async function loadSubmissionPageContext(permission: Permission) {
  const { session } = await requireActivePageAccess();
  const [identity, preferences, permissions] = await Promise.all([
    getUserIdentitySummary(session.userId),
    getUserInternationalPreferences(session.userId),
    getUserPermissionKeys(session.userId)
  ]);

  requirePermission(permissions, permission);

  return {
    userId: session.userId,
    permissions,
    viewer: {
      telegramUsername: identity.telegramUsername,
      firstName: identity.firstName
    },
    locale: preferences.locale
  };
}
