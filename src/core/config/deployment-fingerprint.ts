export type DeploymentEnvironment = "development" | "staging" | "production" | "unknown";

export type DeploymentFingerprint = {
  environment: DeploymentEnvironment;
  supabaseProjectRef: string | null;
};

type PublicDeploymentEnv = Record<string, string | undefined>;

export function normalizeDeploymentEnvironment(value: string | undefined): DeploymentEnvironment {
  if (value === "development" || value === "staging" || value === "production") {
    return value;
  }
  return "unknown";
}

export function getSupabaseProjectRefFromUrl(value: string | undefined): string | null {
  if (!value) return null;

  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    const match = url.hostname.toLowerCase().match(/^([a-z0-9-]+)\.supabase\.co$/);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

export function getDeploymentFingerprint(
  env: PublicDeploymentEnv = process.env
): DeploymentFingerprint {
  return {
    environment: normalizeDeploymentEnvironment(env.APP_ENV),
    supabaseProjectRef: getSupabaseProjectRefFromUrl(env.NEXT_PUBLIC_SUPABASE_URL)
  };
}
