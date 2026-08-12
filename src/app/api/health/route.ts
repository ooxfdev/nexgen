import { NextResponse } from "next/server";
import { getDeploymentFingerprint } from "@/core/config/deployment-fingerprint";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "nexgen-web",
      release: "R0",
      deployment: getDeploymentFingerprint(),
      timestamp: new Date().toISOString()
    },
    {
      headers: {
        "cache-control": "no-store"
      }
    }
  );
}
