import { createAdminSupabaseClient } from "./admin";

export async function createSignedStorageUrl(input: {
  bucket: string;
  path: string;
  expiresInSeconds: number;
}): Promise<string> {
  const supabase = createAdminSupabaseClient();
  const { data, error } = await supabase.storage
    .from(input.bucket)
    .createSignedUrl(input.path, input.expiresInSeconds);

  if (error || !data?.signedUrl) {
    throw new Error(`STORAGE_SIGNED_URL_FAILED:${error?.message ?? "missing_url"}`);
  }

  return data.signedUrl;
}
