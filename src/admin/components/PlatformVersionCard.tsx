import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { GitCommit, RefreshCw, Tag } from 'lucide-react';

type VersionRow = {
  id: string;
  environment: string;
  portal: string;
  version_name: string;
  version_number: string | null;
  git_branch: string | null;
  git_sha: string | null;
  project_ref: string | null;
  deployed_by: string | null;
  deployed_at: string;
};

const ENV_ORDER = ['dev', 'staging', 'prod'];

const ENV_LABEL: Record<string, string> = {
  dev: 'Development',
  staging: 'Staging',
  prod: 'Production',
};

const CURRENT_PROJECT_REF = import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined;

const formatWhen = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export const PlatformVersionCard = () => {
  const { data, isLoading, refetch, isRefetching } = useQuery({
    queryKey: ['platform-versions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('latest_platform_versions')
        .select('*')
        .eq('portal', 'all');

      if (error) throw error;

      const rows = (data ?? []) as VersionRow[];
      return rows.sort(
        (a, b) => ENV_ORDER.indexOf(a.environment) - ENV_ORDER.indexOf(b.environment),
      );
    },
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-emerald-500" />
              Deployed versions
            </CardTitle>
            <CardDescription>
              Which build each environment is serving. Every deploy stamps a one-word
              version name derived from the commit, so the same code carries the same
              name everywhere.
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isRefetching}
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isRefetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="text-center py-8 text-muted-foreground">Loading versions…</div>
        ) : !data || data.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-body-sm">
            No deployment recorded yet. The next deploy will stamp a version here.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {data.map((row) => {
              const isCurrent =
                !!CURRENT_PROJECT_REF && row.project_ref === CURRENT_PROJECT_REF;
              return (
                <div
                  key={row.id}
                  className={`rounded-2xl border p-4 space-y-2 ${
                    isCurrent ? 'border-primary/60 bg-accent/40' : 'border-border'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-body-xs uppercase tracking-[0.2em] text-muted-foreground">
                      {ENV_LABEL[row.environment] ?? row.environment}
                    </span>
                    {isCurrent && (
                      <Badge variant="secondary" className="text-body-xs">
                        You are here
                      </Badge>
                    )}
                  </div>

                  <div className="flex items-baseline gap-2">
                    <span className="text-heading-sm font-semibold capitalize">
                      {row.version_name}
                    </span>
                    {row.version_number && (
                      <span className="text-body-xs text-muted-foreground">
                        {row.version_number}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 text-body-xs text-muted-foreground">
                    <div className="flex items-center gap-1.5">
                      <GitCommit className="h-3.5 w-3.5" />
                      <span className="font-mono">{row.git_sha?.slice(0, 7) ?? '—'}</span>
                      {row.git_branch && <span>· {row.git_branch}</span>}
                    </div>
                    <div>Project: {row.project_ref ?? '—'}</div>
                    <div>
                      {formatWhen(row.deployed_at)}
                      {row.deployed_by ? ` · ${row.deployed_by}` : ''}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
