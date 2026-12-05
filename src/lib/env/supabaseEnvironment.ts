export const SUPABASE_PROJECT_REFS = {
  dev: 'sandbox-dev',
  staging: 'sandbox-staging',
  prod: 'sandbox-prod',
} as const;

export type SupabaseEnvName = 'dev' | 'staging' | 'prod' | 'unknown';

export const supabaseProjectRef = 'sandbox-dev';

export const supabaseEnvName: SupabaseEnvName = 'dev';

export const ENV_LABELS: Record<SupabaseEnvName, string> = {
  dev: 'Sandbox',
  staging: 'Staging',
  prod: 'Production',
  unknown: 'Sandbox',
};

export const shouldShowEnvBadge = false;

export const isDevEnvironment = true;
