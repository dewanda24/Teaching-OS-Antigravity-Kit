"use client";

import { createBrowserClient } from "@supabase/ssr";
import { getSupabasePublicEnv } from "./config";

/**
 * Browser Supabase client — HANYA memakai anon key (dilindungi RLS).
 * Jangan pernah menggunakan service role key di browser.
 */
export function createSupabaseBrowserClient() {
  const { url, anonKey } = getSupabasePublicEnv();
  return createBrowserClient(url, anonKey);
}
