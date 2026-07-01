import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Service-role Supabase client for SERVER-ONLY background work (the durable corpus-embedding worker,
 * /api/ai/embed-corpus). It uses the SECRET key, so it BYPASSES Row-Level Security and can read/write
 * every tenant's rows — it must therefore NEVER be imported into client code or exposed to the browser.
 * Only import it from server route handlers / server actions.
 *
 * The key is read from the environment — never hardcode it:
 *   - SUPABASE_SECRET_KEY  (new-format `sb_secret_...` — preferred), or
 *   - SUPABASE_SERVICE_ROLE_KEY (legacy JWT service_role key) as a fallback.
 * NOTE: the publishable/anon key (`sb_publishable_...`) is NOT valid here — it respects RLS, so with
 * no user session it would see zero rows.
 */
export function createServiceClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY — required for the service-role client."
    );
  }
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
