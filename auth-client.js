import { SUPABASE_PUBLIC_KEY, SUPABASE_URL } from './supabase-config.js';

let clientPromise;

export function isSupabaseConfigured() {
  return /^https:\/\/[^/]+$/.test(SUPABASE_URL) && SUPABASE_PUBLIC_KEY.length > 0;
}

export async function getSupabaseClient() {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!clientPromise) {
    clientPromise = import('https://esm.sh/@supabase/supabase-js@2.120.1')
      .then(({ createClient }) => createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      }))
      .catch(error => {
        clientPromise = undefined;
        throw error;
      });
  }

  return clientPromise;
}
