import { NextRequest, NextResponse } from "next/server";
import {
  isAuthorizationError,
  requireRequestPermission
} from "@/identity/services/authorization";

export async function GET(request: NextRequest) {
  try {
    await requireRequestPermission(request, "admin.system");
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (isAuthorizationError(error)) {
      return NextResponse.json({ error: error.code }, { status: error.status });
    }

    return NextResponse.json({ error: "authorization_failed" }, { status: 500 });
  }
}
