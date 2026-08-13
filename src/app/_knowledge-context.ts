import { requirePermission } from "@/core/permissions/engine";
import { getUserInternationalPreferences } from "@/identity/repository/profile-repository";
import {
  getUserIdentitySummary,
  getUserPermissionKeys
} from "@/identity/repository/user-repository";
import { requireActivePageAccess } from "@/identity/services/page-access";

export async function loadKnowledgePageContext() {
  const { session } = await requireActivePageAccess();
  const [identity, preferences, permissions] = await Promise.all([
    getUserIdentitySummary(session.userId),
    getUserInternationalPreferences(session.userId),
    getUserPermissionKeys(session.userId)
  ]);

  requirePermission(permissions, "knowledge.read");

  return {
    userId: session.userId,
    viewer: {
      telegramUsername: identity.telegramUsername,
      firstName: identity.firstName
    },
    locale: preferences.locale
  };
}
