'use client';

import { createBrowserClient } from '@supabase/ssr';

export const SUPABASE_DB_SCHEMA = 'bd_academia' as const;

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      db: { schema: SUPABASE_DB_SCHEMA },
    }
  );
}
