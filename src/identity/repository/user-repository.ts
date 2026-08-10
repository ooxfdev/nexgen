import { createAdminSupabaseClient } from "@/infrastructure/supabase/admin";
import { isPermission, type Permission } from "@/core/permissions/types";
import type { MembershipState } from "../domain/telegram";

export type TelegramIdentityInput = {
  telegramUserId: string;
  telegramUsername?: string;
  firstName: string;
  lastName?: string;
  avatar?: string;
};

export type MembershipRecord = {
  communityAccess: MembershipState;
  lastVerifiedAt: string | null;
};

export type UserIdentitySummary = {
  telegramUsername: string | null;
  firstName: string;
  avatarUrl: string | null;
};

export async function upsertTelegramIdentity(
  input: TelegramIdentityInput,
  membershipState: MembershipState
): Promise<{ userId: string }> {
  const supabase = createAdminSupabaseClient();
  const verifiedAt = membershipState === "unknown" ? null : new Date().toISOString();

  const { data, error } = await supabase.rpc("bootstrap_telegram_identity", {
    p_telegram_user_id: input.telegramUserId,
    p_telegram_username: input.telegramUsername ?? "",
    p_first_name: input.firstName,
    p_last_name: input.lastName ?? "",
    p_avatar_url: input.avatar ?? "",
    p_membership_state: membershipState,
    p_verified_at: verifiedAt
  });

  if (error || typeof data !== "string") {
    throw new Error(`IDENTITY_BOOTSTRAP_FAILED:${error?.message ?? "unknown"}`);
  }

  return { userId: data };
}

export async function getUserIdentitySummary(
  userId: string
): Promise<UserIdentitySummary> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("users")
    .select("telegram_username,first_name,avatar_url")
    .eq("id", userId)
    .single();

  if (error) {
    throw new Error(`USER_READ_FAILED:${error.message}`);
  }

  return {
    telegramUsername: (data.telegram_username as string | null) ?? null,
    firstName: String(data.first_name ?? ""),
    avatarUrl: (data.avatar_url as string | null) ?? null
  };
}

export async function getMembershipRecord(
  userId: string
): Promise<MembershipRecord | null> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("memberships")
    .select("community_access,last_verified_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw new Error(`MEMBERSHIP_READ_FAILED:${error.message}`);
  }

  if (!data) return null;
  return {
    communityAccess: data.community_access as MembershipState,
    lastVerifiedAt: data.last_verified_at as string | null
  };
}

export async function updateMembershipState(
  userId: string,
  membershipState: MembershipState
): Promise<void> {
  const supabase = createAdminSupabaseClient();
  const patch: {
    community_access: MembershipState;
    last_verified_at?: string;
  } = {
    community_access: membershipState
  };

  // An unknown state means Telegram could not provide an authoritative
  // answer. Keep the previous verified timestamp so the failure is visible.
  if (membershipState !== "unknown") {
    patch.last_verified_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from("memberships")
    .update(patch)
    .eq("user_id", userId);

  if (error) {
    throw new Error(`MEMBERSHIP_UPDATE_FAILED:${error.message}`);
  }
}

export async function getUserRoleKeys(userId: string): Promise<string[]> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase
    .from("user_roles")
    .select("roles(key)")
    .eq("user_id", userId);

  if (error) {
    throw new Error(`ROLE_READ_FAILED:${error.message}`);
  }

  const rows = (data ?? []) as unknown as Array<{ roles: { key?: string } | null }>;
  return rows
    .map((row) => row.roles?.key)
    .filter((key): key is string => Boolean(key));
}

export async function getUserPermissionKeys(userId: string): Promise<Permission[]> {
  const supabase = createAdminSupabaseClient();
  const { data: roleRows, error: roleError } = await supabase
    .from("user_roles")
    .select("role_id")
    .eq("user_id", userId);

  if (roleError) {
    throw new Error(`ROLE_READ_FAILED:${roleError.message}`);
  }

  const roleIds = ((roleRows ?? []) as Array<{ role_id: string }>).map(
    (row) => row.role_id
  );
  if (roleIds.length === 0) return [];

  const { data: permissionRows, error: permissionError } = await supabase
    .from("role_permissions")
    .select("permissions(key)")
    .in("role_id", roleIds);

  if (permissionError) {
    throw new Error(`PERMISSION_READ_FAILED:${permissionError.message}`);
  }

  const rows = (permissionRows ?? []) as unknown as Array<{
    permissions: { key?: string } | null;
  }>;

  return [
    ...new Set(
      rows
        .map((row) => row.permissions?.key)
        .filter((key): key is string => Boolean(key))
        .filter(isPermission)
    )
  ];
}
