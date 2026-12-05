import { Database } from 'lucide-react';
import { ENV_LABELS, shouldShowEnvBadge, supabaseEnvName, supabaseProjectRef } from '@/lib/env/supabaseEnvironment';

/**
 * Small badge telling the operator which Supabase project the current build is
 * pointed at. Hidden entirely on production builds using the prod project.
 */
export function EnvironmentBadge({ className = '' }: { className?: string }) {
  if (!shouldShowEnvBadge) return null;

  const tone =
    supabaseEnvName === 'staging'
      ? 'bg-amber-500/10 text-amber-600 border-amber-500/30'
      : supabaseEnvName === 'unknown'
        ? 'bg-destructive/10 text-destructive border-destructive/30'
        : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/30';

  return (
    <span
      title={supabaseProjectRef ? `Supabase project: ${supabaseProjectRef}` : 'Supabase project not configured'}
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-body-xs font-medium ${tone} ${className}`}
    >
      <Database className="h-3 w-3" />
      {ENV_LABELS[supabaseEnvName]}
    </span>
  );
}
