import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getServerEnv } from "@/core/config/env";
import { resolveMembershipAccess, type AccessResolution } from "./access";
import { SESSION_COOKIE, verifySessionToken, type NexgenSession } from "./session";

export type ActivePageAccess = {
  session: NexgenSession;
  access: AccessResolution;
};

export async function requireActivePageAccess(): Promise<ActivePageAccess> {
  const env = getServerEnv();
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = token ? verifySessionToken(token, env.sessionSecret) : null;

  if (!session) redirect("/auth/telegram");

  const access = await resolveMembershipAccess(session);
  if (access.state === "locked") redirect("/access/locked");
  if (access.state === "unknown") redirect("/access/unavailable");

  return { session, access };
}
