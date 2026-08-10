export const PERMISSIONS = [
  "community.post",
  "community.comment",
  "community.moderate",
  "knowledge.read",
  "knowledge.submit",
  "knowledge.review",
  "trading.plan.create",
  "trading.journal.create",
  "trading.journal.export",
  "prop.view",
  "prop.manage",
  "broker.rebate.view",
  "admin.users",
  "admin.system"
] as const;

export type Permission = (typeof PERMISSIONS)[number];
export type Role = "member" | "contributor" | "moderator" | "admin";

const permissionSet = new Set<string>(PERMISSIONS);

export function isPermission(value: string): value is Permission {
  return permissionSet.has(value);
}
