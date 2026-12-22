import { createClient } from '@supabase/supabase-js';

// Read credentials strictly from Vite / environment variables (never hardcoded)
const metaEnv = (typeof import.meta !== 'undefined' && import.meta.env) ? import.meta.env : (typeof process !== 'undefined' && process.env ? process.env : {});
const rawUrl = metaEnv.VITE_SUPABASE_URL || '';
// Ensure URL is in standard format (strip trailing /rest/v1 or trailing slashes if present)
const supabaseUrl = rawUrl ? rawUrl.trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '') : '';

const supabaseAnonKey =
  (metaEnv.VITE_SUPABASE_ANON_KEY ||
  metaEnv.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl !== 'https://your-project-id.supabase.co' &&
  !supabaseUrl.includes('your-project-id')
);

if (!isSupabaseConfigured && typeof window !== 'undefined') {
  console.info(
    '[AgriResQ] Supabase credentials not found in environment variables. Application is operating safely in local mock mode.'
  );
}

// Fallback dummy credentials prevent createClient from throwing during build/dev if credentials are unset
const clientUrl = isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co';
const clientKey = isSupabaseConfigured ? supabaseAnonKey : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.placeholder';

export const supabase = createClient(clientUrl, clientKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});

/**
 * Safe, non-destructive connection check.
 * Reads no private user data and makes zero database modifications.
 * Never logs or reveals the API key.
 */
export async function checkConnection() {
  if (!isSupabaseConfigured) {
    return {
      connected: false,
      reason: 'Supabase credentials are not configured in environment variables.',
      endpoint: null,
    };
  }

  try {
    const start = Date.now();
    // Non-destructive probe to auth endpoint
    const { error: authError } = await supabase.auth.getSession();
    const latencyMs = Date.now() - start;

    return {
      connected: !authError,
      latencyMs,
      endpoint: supabaseUrl,
      error: authError ? authError.message : null,
    };
  } catch (err) {
    return {
      connected: false,
      endpoint: supabaseUrl,
      error: err.message,
    };
  }
}
