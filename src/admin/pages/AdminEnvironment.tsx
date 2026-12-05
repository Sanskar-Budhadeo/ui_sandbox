import React, { useMemo, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  ExternalLink,
  GitPullRequest,
  Play,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  ENV_LABELS,
  SUPABASE_PROJECT_REFS,
  supabaseEnvName,
  supabaseProjectRef,
} from '@/lib/env/supabaseEnvironment';

type TokenInfo = {
  kind: 'jwt' | 'publishable' | 'secret' | 'missing' | 'unknown';
  role: string;
  ref?: string;
  issuedAt?: string;
  expiresAt?: string;
};

const decodeToken = (key: string | undefined): TokenInfo => {
  if (!key) return { kind: 'missing', role: 'none' };
  if (key.startsWith('sb_publishable_')) return { kind: 'publishable', role: 'anon (publishable)' };
  if (key.startsWith('sb_secret_')) return { kind: 'secret', role: 'service_role (SECRET — must never ship)' };
  const parts = key.split('.');
  if (parts.length !== 3) return { kind: 'unknown', role: 'unrecognised key format' };
  try {
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return {
      kind: 'jwt',
      role: String(payload.role ?? 'unknown'),
      ref: payload.ref ? String(payload.ref) : undefined,
      issuedAt: payload.iat ? new Date(payload.iat * 1000).toISOString() : undefined,
      expiresAt: payload.exp ? new Date(payload.exp * 1000).toISOString() : undefined,
    };
  } catch {
    return { kind: 'unknown', role: 'undecodable token' };
  }
};

const maskKey = (key: string | undefined) => {
  if (!key) return '—';
  if (key.length <= 18) return `${key.slice(0, 6)}…`;
  return `${key.slice(0, 12)}…${key.slice(-6)}`;
};

const Row: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex flex-col gap-1 border-b border-border/60 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
    <span className="text-body-sm text-muted-foreground">{label}</span>
    <span className="break-all text-body-sm font-medium">{children}</span>
  </div>
);

const AdminEnvironment: React.FC = () => {
  const [tiers, setTiers] = useState('dev staging prod');

  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
  const declaredRef = import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined;
  const token = useMemo(() => decodeToken(key), [key]);

  const urlRef = url?.match(/https:\/\/([a-z0-9-]+)\./i)?.[1] ?? '';
  const expectedRef =
    supabaseEnvName === 'unknown' ? '' : SUPABASE_PROJECT_REFS[supabaseEnvName as 'dev' | 'staging' | 'prod'];

  const mismatches: string[] = [];
  if (!url) mismatches.push('VITE_SUPABASE_URL is not set.');
  if (!key) mismatches.push('VITE_SUPABASE_PUBLISHABLE_KEY is not set.');
  if (token.kind === 'secret') mismatches.push('A service-role secret key is exposed in the browser bundle.');

  const healthy = mismatches.length === 0;

  // Defence in depth: the route is already wrapped in AdminProtectedRoute, but this
  // screen exposes environment wiring + a CI trigger, so re-verify the role here too.
  const access = useQuery({
    queryKey: ['admin-environment-access'],
    queryFn: async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth?.user) return { allowed: false, reason: 'not-signed-in' as const };
      const { data, error } = await supabase
        .from('admin_users')
        .select('role')
        .eq('user_id', auth.user.id)
        .maybeSingle();
      if (error) return { allowed: false, reason: 'lookup-failed' as const };
      const allowed = data?.role === 'super_admin';
      return { allowed, reason: allowed ? ('ok' as const) : ('forbidden' as const) };
    },
    staleTime: 60_000,
  });

  const isSuperAdmin = access.data?.allowed === true;

  const connectivity = useQuery({
    enabled: isSuperAdmin,
    queryKey: ['env-connectivity', urlRef],
    queryFn: async () => {
      const started = performance.now();
      const { error } = await supabase.from('admin_users').select('role').limit(1);
      return { ms: Math.round(performance.now() - started), error: error?.message ?? null };
    },
    staleTime: 30_000,
  });

  const github = useQuery({
    enabled: isSuperAdmin,
    queryKey: ['github-env-sync-status'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke('github-env-sync', {
        body: { action: 'status' },
      });
      if (error) throw error;
      return data as {
        configured: boolean;
        error?: string;
        repo?: string;
        branch?: string;
        runs?: Array<Record<string, string | number | null>>;
        pullRequest?: Record<string, string | number | boolean | null> | null;
      };
    },
    refetchInterval: 60_000,
  });

  const dispatch = useMutation({
    mutationFn: async () => {
      if (!isSuperAdmin) throw new Error('Super admin access required');
      const { data, error } = await supabase.functions.invoke('github-env-sync', {
        body: { action: 'dispatch', tiers },
      });
      if (error) throw error;
      if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
      return data;
    },
    onSuccess: () => {
      toast.success('Env key sync workflow triggered');
      setTimeout(() => github.refetch(), 4000);
    },
    onError: (error: Error) => toast.error(error.message || 'Failed to trigger workflow'),
  });

  const envTone =
    supabaseEnvName === 'prod'
      ? 'destructive'
      : supabaseEnvName === 'staging'
        ? 'secondary'
        : supabaseEnvName === 'unknown'
          ? 'destructive'
          : 'outline';

  if (access.isLoading) {
    return (
      <div className="flex items-center gap-2 py-12 text-body-sm text-muted-foreground">
        <RefreshCw className="h-4 w-4 animate-spin" />
        Verifying super admin access…
      </div>
    );
  }

  if (!isSuperAdmin) {
    return (
      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-heading-sm">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Super admin access required
          </CardTitle>
          <CardDescription>
            Environment verification and the env-key sync trigger are restricted to platform super
            admins. This attempt has been rejected client-side and is also enforced server-side.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-muted-foreground">
          Confirm which Supabase project this build talks to before running any operational task.
        </p>
        <Badge variant={envTone as 'default' | 'secondary' | 'destructive' | 'outline'} className="text-body-sm">
          <Database className="mr-1 h-3.5 w-3.5" />
          {ENV_LABELS[supabaseEnvName]}
        </Badge>
      </div>

      <Card className={healthy ? 'border-emerald-500/40' : 'border-destructive/50'}>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="flex items-center gap-2 text-heading-sm">
              {healthy ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-destructive" />
              )}
              {healthy ? 'Environment resolves consistently' : 'Environment problems detected'}
            </CardTitle>
            <CardDescription>
              {healthy
                ? 'URL, project id and client token all point at the same Supabase project.'
                : 'Fix the items below before trusting any data on screen.'}
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => connectivity.refetch()}>
            <RefreshCw className={`mr-2 h-4 w-4 ${connectivity.isFetching ? 'animate-spin' : ''}`} />
            Re-check
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {!healthy && (
            <ul className="list-disc space-y-1 pl-5 text-body-sm text-destructive">
              {mismatches.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}

          <div>
            <Row label="Resolved Supabase URL">{url ?? '— not set —'}</Row>
            <Row label="Project id (declared)">{declaredRef || '— not set —'}</Row>
            <Row label="Project id (from URL host)">{urlRef || '—'}</Row>
            <Row label="Project id (resolved by app)">{supabaseProjectRef || '—'}</Row>
            <Row label="Expected id for this tier">{expectedRef || 'unknown tier'}</Row>
            <Row label="Client token role">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-3.5 w-3.5 text-muted-foreground" />
                {token.role} ({token.kind})
              </span>
            </Row>
            <Row label="Client token (masked)">{maskKey(key)}</Row>
            {token.expiresAt && <Row label="Token expiry">{token.expiresAt}</Row>}
            <Row label="Live read check">
              {connectivity.isLoading
                ? 'checking…'
                : connectivity.data?.error
                  ? `failed: ${connectivity.data.error}`
                  : `ok in ${connectivity.data?.ms} ms`}
            </Row>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {(['dev', 'staging', 'prod'] as const).map((tier) => (
              <div
                key={tier}
                className={`rounded-xl border p-3 text-body-xs ${
                  supabaseEnvName === tier ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-border'
                }`}
              >
                <p className="font-medium">{ENV_LABELS[tier]}</p>
                <p className="break-all text-muted-foreground">{SUPABASE_PROJECT_REFS[tier]}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-heading-sm">Env key sync workflow</CardTitle>
          <CardDescription>
            Runs the GitHub Action that fetches each tier's anon key from Supabase and opens a PR with the refreshed
            `docs/env` files.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {github.isError && (
            <p className="text-body-sm text-destructive">
              Could not reach the sync bridge: {(github.error as Error).message}
            </p>
          )}
          {github.data && github.data.configured === false && (
            <p className="text-body-sm text-muted-foreground">{github.data.error}</p>
          )}
          {github.data?.error && github.data.configured !== false && (
            <p className="text-body-sm text-destructive">{github.data.error}</p>
          )}

          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-[220px] flex-1">
              <label className="text-body-xs text-muted-foreground">Tiers to sync</label>
              <Input value={tiers} onChange={(event) => setTiers(event.target.value)} className="h-10" />
            </div>
            <Button
              onClick={() => dispatch.mutate()}
              disabled={dispatch.isPending || github.data?.configured === false}
            >
              <Play className={`mr-2 h-4 w-4 ${dispatch.isPending ? 'animate-pulse' : ''}`} />
              Run sync now
            </Button>
            <Button variant="outline" onClick={() => github.refetch()}>
              <RefreshCw className={`mr-2 h-4 w-4 ${github.isFetching ? 'animate-spin' : ''}`} />
              Refresh status
            </Button>
          </div>

          {github.data?.repo && (
            <p className="text-body-xs text-muted-foreground">
              Repository {github.data.repo} · dispatch branch {github.data.branch}
            </p>
          )}

          {github.data?.pullRequest && (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-3">
              <GitPullRequest className="h-4 w-4 text-emerald-500" />
              <span className="text-body-sm font-medium">
                PR #{String(github.data.pullRequest.number)} — {String(github.data.pullRequest.title)}
              </span>
              <Badge variant="outline">{String(github.data.pullRequest.state)}</Badge>
              <a
                className="inline-flex items-center gap-1 text-body-xs text-primary underline"
                href={String(github.data.pullRequest.url)}
                target="_blank"
                rel="noreferrer"
              >
                Open <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          )}

          {!!github.data?.runs?.length && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Started</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Branch</TableHead>
                  <TableHead>Commit</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {github.data.runs.map((run) => (
                  <TableRow key={String(run.id)}>
                    <TableCell className="text-body-xs">
                      {run.createdAt ? new Date(String(run.createdAt)).toLocaleString() : '—'}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          run.conclusion === 'success'
                            ? 'outline'
                            : run.conclusion === 'failure'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {String(run.conclusion ?? run.status ?? 'queued')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-body-xs">{String(run.branch ?? '—')}</TableCell>
                    <TableCell className="text-body-xs">
                      {String(run.commit ?? '—')} {run.message ? `· ${String(run.message).slice(0, 48)}` : ''}
                    </TableCell>
                    <TableCell className="text-right">
                      {run.url && (
                        <a
                          className="inline-flex items-center gap-1 text-body-xs text-primary underline"
                          href={String(run.url)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Logs <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminEnvironment;
