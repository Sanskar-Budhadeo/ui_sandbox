import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './types';
import { createMockSupabaseClient } from './mockClient';

// Offline sandbox Supabase client — never makes network calls.
export const supabase = createMockSupabaseClient() as unknown as SupabaseClient<Database>;
