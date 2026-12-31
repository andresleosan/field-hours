import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

// Public address and key of BuildTrack: every visitor's browser receives them, and what each account may see is decided by
// the database policies. Only production builds fall back to them, so development and tests never reach the real data.
// `||` and not `??`: Vercel defines both variables, but empty, and that left every BuildTrack page blank.
const production = import.meta.env.PROD
  ? { url: 'https://lukmmizugpnecispdzsn.supabase.co', key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1a21taXp1Z3BuZWNpc3BkenNuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjE3NDU4NDMsImV4cCI6MjA3NzMyMTg0M30.9EsH3hNhXSplK5ymxN1JT5ScV17fVaHD8486nMa2k6Q' }
  : undefined;
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || production?.url;
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || production?.key;

export const supabase = createClient<Database>(supabaseUrl, publishableKey, {
  auth: {
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    persistSession: true,
    autoRefreshToken: true,
  },
});
