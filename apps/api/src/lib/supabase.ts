import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "./env";

/** Anon-key client: email OTP sign-in and access-token verification. */
export function createSupabaseAuthClient(): SupabaseClient | null {
  if (!env.supabase) return null;
  return createClient(env.supabase.url, env.supabase.anonKey ?? env.supabase.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Service-role client: storage uploads only. Never expose to the browser. */
export function createSupabaseAdminClient(): SupabaseClient | null {
  if (!env.supabase) return null;
  return createClient(env.supabase.url, env.supabase.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Returns the email tied to a Supabase access token, or null when invalid. */
export function createSupabaseTokenVerifier(
  client: SupabaseClient,
): (accessToken: string) => Promise<string | null> {
  return async (accessToken) => {
    const { data, error } = await client.auth.getUser(accessToken);
    if (error || !data.user) return null;
    return data.user.email ?? null;
  };
}
