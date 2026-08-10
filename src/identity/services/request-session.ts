import { NextRequest } from "next/server";
import { getServerEnv } from "@/core/config/env";
import { SESSION_COOKIE, verifySessionToken } from "./session";

export function requireRequestSession(request: NextRequest) {
  const env = getServerEnv();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? verifySessionToken(token, env.sessionSecret) : null;
  if (!session) throw new Error("UNAUTHORIZED");
  return session;
}
