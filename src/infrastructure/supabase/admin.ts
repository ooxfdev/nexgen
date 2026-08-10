import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/core/config/env";

export function createAdminSupabaseClient() {
  const env = getServerEnv();

  return createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });
}
