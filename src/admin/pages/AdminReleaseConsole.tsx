import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { supabaseEnvName } from '@/lib/env/supabaseEnvironment';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import {
  AlertTriangle,
  ArrowRight,
  Database,
  ExternalLink,
  GitPullRequest,
  Loader2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

type EnvName = 'dev' | 'staging' | 'prod';

const isDevEnvironment = supabaseEnvName === 'dev';

interface EnvCard {
  env: EnvName;
  label: string;
  branch: string;
  configured: boolean;
  commit_sha?: string;
  commit_message?: string;
  commit_date?: string;
  commit_author?: string;
  commit_error?: string;
  portal_versions?: Record<string, string>;
  commits_behind_previous?: number | null;
  previous_label?: string;
  db?: {
    structure_changes: number | null;
    latest_change: string | null;
    tables: number | null;
    functions: number | null;
  };
  db_error?: string;
}

interface ReleaseEvent {
  id: string;
  kind: string;
  source_env: string | null;
  target_env: string | null;
  status: string;
  actor_email: string | null;
  run_url: string | null;
  summary: string | null;
  created_at: string;
}

interface DiffItem {
  name: string;
  status: 'missing_in_target' | 'only_in_target' | 'different';
  source?: string;
  target?: string;
  applicable?: boolean;
}

interface DiffGroup {
  key: string;
  label: string;
  count: number;
  blocking_count: number;
  items: DiffItem[];
  truncated: boolean;
}

interface DiffResult {
  source_label: string;
  target_label: string;
  identical: boolean;
  total_differences: number;
  blocking_differences: number;
  groups: DiffGroup[];
}

async function callFunction<T>(name: string, body?: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, body ? { body } : undefined);
  if (error) {
    let detail = error.message;
    try {
      const ctx = (error as { context?: { text?: () => Promise<string> } }).context;
      if (ctx?.text) {
        const raw = await ctx.text();
        const parsed = JSON.parse(raw);
        detail = parsed?.error ?? raw;
      }
    } catch (_e) { /* keep original message */ }
    throw new Error(detail);
  }
  if ((data as { error?: string })?.error) throw new Error((data as { error: string }).error);
  return data as T;
}

const statusLabel: Record<DiffItem['status'], string> = {
  missing_in_target: 'Missing in target',
  only_in_target: 'Only in target',
  different: 'Different',
};

const statusTone: Record<DiffItem['status'], string> = {
  missing_in_target: 'bg-destructive/10 text-destructive border-destructive/30',
  only_in_target: 'bg-muted text-muted-foreground border-border',
  different: 'bg-accent text-accent-foreground border-border',
};

export default function AdminReleaseConsole() {
  const queryClient = useQueryClient();
  const [diffSource, setDiffSource] = useState<EnvName>('dev');
  const [diffTarget, setDiffTarget] = useState<EnvName>('staging');
  const [prodConfirm, setProdConfirm] = useState('');
  const [dbConfirm, setDbConfirm] = useState('');
  const [applyConfirm, setApplyConfirm] = useState('');
  const [appliedKeys, setAppliedKeys] = useState<Set<string>>(new Set());
  const [previewSql, setPreviewSql] = useState<Record<string, string>>({});

  const versions = useQuery({
    queryKey: ['release-versions'],
    queryFn: () =>
      callFunction<{ repo: string; environments: EnvCard[]; history: ReleaseEvent[] }>(
        'release-versions',
      ),
    enabled: isDevEnvironment,
    retry: false,
  });

  const diff = useMutation({
    onMutate: () => { setAppliedKeys(new Set()); setPreviewSql({}); },
    mutationFn: () =>
      callFunction<DiffResult>('schema-diff', { source: diffSource, target: diffTarget }),
    onError: (e: Error) => toast.error(e.message),
  });

  const applyFix = useMutation({
    mutationFn: (vars: { group: string; item: DiffItem; preview?: boolean }) =>
      callFunction<{ applied?: boolean; already_matching?: boolean; sql?: string }>('schema-diff', {
        action: 'apply',
        source: diffSource,
        target: diffTarget,
        group: vars.group,
        name: vars.item.name,
        status: vars.item.status,
        preview: vars.preview,
        confirm: diffTarget === 'prod' ? applyConfirm : undefined,
      }),
    onSuccess: (data, vars) => {
      const key = `${vars.group}|${vars.item.name}`;
      if (vars.preview) {
        setPreviewSql((m) => ({ ...m, [key]: data.sql ?? '' }));
        return;
      }
      setAppliedKeys((s) => new Set(s).add(key));
      toast.success(data.already_matching ? 'Already matching — nothing to change.' : `Applied: ${vars.item.name}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const promote = useMutation({
    mutationFn: (target: 'staging' | 'prod') =>
      callFunction<{ pr_url: string; pr_number: number; message?: string }>('release-promote', {
        target,
        confirm: target === 'prod' ? prodConfirm : undefined,
      }),
    onSuccess: (data) => {
      toast.success(data.message ?? `Promotion request #${data.pr_number} opened. Nothing merges automatically.`);
      setProdConfirm('');
      queryClient.invalidateQueries({ queryKey: ['release-versions'] });
      window.open(data.pr_url, '_blank', 'noopener');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const dbSync = useMutation({
    mutationFn: (vars: { target: 'staging' | 'prod'; mode: 'preview' | 'apply' }) =>
      callFunction<{ run_url?: string; actions_url?: string }>('release-db-sync', {
        ...vars,
        confirm: vars.target === 'prod' && vars.mode === 'apply' ? dbConfirm : undefined,
      }),
    onSuccess: (data) => {
      toast.success('Database structure job started. Follow its progress in the pipeline run.');
      setDbConfirm('');
      queryClient.invalidateQueries({ queryKey: ['release-versions'] });
      const url = data.run_url ?? data.actions_url;
      if (url) window.open(url, '_blank', 'noopener');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const environments = versions.data?.environments ?? [];
  const history = versions.data?.history ?? [];
  const diffData = diff.data;

  const accessDenied = useMemo(
    () => versions.isError && /restricted|Sign in/i.test((versions.error as Error)?.message ?? ''),
    [versions.isError, versions.error],
  );

  if (!isDevEnvironment) {
    return (
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-muted-foreground" />
            Not available here
          </CardTitle>
        </CardHeader>
        <CardContent className="text-body-sm text-muted-foreground">
          The Release Console only runs in the development environment.
        </CardContent>
      </Card>
    );
  }

  if (accessDenied) {
    return (
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Developer access only
          </CardTitle>
        </CardHeader>
        <CardContent className="text-body-sm text-muted-foreground">
          {(versions.error as Error)?.message}
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-heading-lg">Release Console</h1>
          <p className="text-body-sm text-muted-foreground">
            Promote development to staging, then staging to production — with checks, structure
            comparison and history.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => versions.refetch()}
          disabled={versions.isFetching}
        >
          {versions.isFetching
            ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            : <RefreshCw className="mr-2 h-4 w-4" />}
          Refresh
        </Button>
      </div>

      <Tabs defaultValue="versions">
        <TabsList>
          <TabsTrigger value="versions">Versions</TabsTrigger>
          <TabsTrigger value="compare">Compare structure</TabsTrigger>
          <TabsTrigger value="promote">Promote</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="versions" className="mt-4">
          {versions.isLoading && (
            <div className="flex items-center gap-2 text-body-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Reading each environment…
            </div>
          )}
          {versions.isError && !accessDenied && (
            <p className="text-body-sm text-destructive">{(versions.error as Error).message}</p>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            {environments.map((env) => (
              <Card key={env.env} className="card-minimal">
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-heading-sm">
                    {env.label}
                    <Badge variant={env.configured ? 'secondary' : 'outline'}>{env.branch}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-body-sm">
                  <div>
                    <p className="text-muted-foreground">Code</p>
                    <p className="font-mono">{env.commit_sha ?? '—'}</p>
                    <p className="text-body-xs text-muted-foreground truncate">
                      {env.commit_message ?? env.commit_error ?? ''}
                    </p>
                    <p className="text-body-xs text-muted-foreground">
                      {env.commit_date ? new Date(env.commit_date).toLocaleString() : ''}
                    </p>
                  </div>
                  {typeof env.commits_behind_previous === 'number' && (
                    <p className="text-body-xs">
                      {env.commits_behind_previous === 0
                        ? `Up to date with ${env.previous_label}`
                        : `${env.commits_behind_previous} change(s) behind ${env.previous_label}`}
                    </p>
                  )}
                  <div>
                    <p className="text-muted-foreground">Portal versions</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {env.portal_versions
                        ? Object.entries(env.portal_versions).map(([portal, version]) => (
                          <Badge key={portal} variant="outline" className="text-body-xs">
                            {portal} {version}
                          </Badge>
                        ))
                        : <span className="text-body-xs text-muted-foreground">—</span>}
                    </div>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Database</p>
                    {env.db
                      ? (
                        <p className="text-body-xs">
                          {env.db.structure_changes ?? '—'} structure changes · {env.db.tables ?? '—'}
                          {' '}tables · {env.db.functions ?? '—'} functions
                          <br />
                          latest: {env.db.latest_change ?? '—'}
                        </p>
                      )
                      : <p className="text-body-xs text-destructive">{env.db_error}</p>}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="compare" className="mt-4 space-y-4">
          <Card className="card-minimal">
            <CardContent className="flex flex-wrap items-end gap-3 pt-6">
              <div className="space-y-1">
                <p className="text-body-xs text-muted-foreground">Compare</p>
                <Select value={diffSource} onValueChange={(v) => setDiffSource(v as EnvName)}>
                  <SelectTrigger className="h-10 w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dev">Development</SelectItem>
                    <SelectItem value="staging">Staging</SelectItem>
                    <SelectItem value="prod">Production</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <ArrowRight className="mb-3 h-4 w-4 text-muted-foreground" />
              <div className="space-y-1">
                <p className="text-body-xs text-muted-foreground">With</p>
                <Select value={diffTarget} onValueChange={(v) => setDiffTarget(v as EnvName)}>
                  <SelectTrigger className="h-10 w-40"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dev">Development</SelectItem>
                    <SelectItem value="staging">Staging</SelectItem>
                    <SelectItem value="prod">Production</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={() => diff.mutate()} disabled={diff.isPending}>
                {diff.isPending
                  ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  : <Database className="mr-2 h-4 w-4" />}
                Compare
              </Button>
            </CardContent>
          </Card>

          {diffData && (
            <Card className="card-minimal">
              <CardHeader>
                <CardTitle className="text-heading-sm">
                  {diffData.identical
                    ? `${diffData.source_label} and ${diffData.target_label} are identical`
                    : `${diffData.total_differences} difference(s) between ${diffData.source_label} and ${diffData.target_label}`}
                </CardTitle>
                {!diffData.identical && (
                  <p className="text-body-xs text-muted-foreground">
                    {diffData.blocking_differences} of these would block a production promotion.
                    {' '}Use "Apply to target" on a row to make {diffData.target_label} match {diffData.source_label} for that one item.
                  </p>
                )}
                {!diffData.identical && diffTarget === 'prod' && (
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    <span className="text-body-xs text-muted-foreground">Type APPLY TO PRODUCTION to unlock the Apply buttons:</span>
                    <Input className="h-9 w-56" value={applyConfirm} onChange={(e) => setApplyConfirm(e.target.value)} />
                  </div>
                )}
              </CardHeader>
              <CardContent>
                <Accordion type="multiple">
                  {diffData.groups.filter((g) => g.count > 0).map((group) => (
                    <AccordionItem key={group.key} value={group.key}>
                      <AccordionTrigger>
                        <span className="flex items-center gap-2">
                          {group.label}
                          <Badge variant="outline">{group.count}</Badge>
                        </span>
                      </AccordionTrigger>
                      <AccordionContent>
                        <ScrollArea className="max-h-[420px]">
                          <div className="space-y-3 pr-3">
                            {group.items.map((item) => (
                              <div key={item.name} className="rounded-lg border border-border p-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-body-xs">{item.name}</span>
                                  <Badge variant="outline" className={statusTone[item.status]}>
                                    {statusLabel[item.status]}
                                  </Badge>
                                  <span className="ml-auto flex gap-2">
                                    {appliedKeys.has(`${group.key}|${item.name}`) ? (
                                      <Badge variant="outline" className="border-primary/40 text-primary">
                                        <ShieldCheck className="mr-1 h-3 w-3" /> Applied
                                      </Badge>
                                    ) : item.applicable ? (
                                      <>
                                        <Button
                                          size="sm"
                                          variant="ghost"
                                          disabled={applyFix.isPending}
                                          onClick={() => applyFix.mutate({ group: group.key, item, preview: true })}
                                        >
                                          Show SQL
                                        </Button>
                                        <Button
                                          size="sm"
                                          disabled={
                                            applyFix.isPending ||
                                            (diffTarget === 'prod' && applyConfirm.trim().toUpperCase() !== 'APPLY TO PRODUCTION')
                                          }
                                          onClick={() => applyFix.mutate({ group: group.key, item })}
                                        >
                                          {applyFix.isPending && applyFix.variables?.item.name === item.name && !applyFix.variables?.preview
                                            ? <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                                            : null}
                                          {item.status === 'only_in_target' ? 'Remove from target' : 'Apply to target'}
                                        </Button>
                                      </>
                                    ) : (
                                      <span className="text-body-xs text-muted-foreground">Use full sync</span>
                                    )}
                                  </span>
                                </div>
                                {previewSql[`${group.key}|${item.name}`] && (
                                  <pre className="mt-2 overflow-x-auto rounded border border-border bg-muted p-2 text-body-xs whitespace-pre-wrap">
                                    {previewSql[`${group.key}|${item.name}`]}
                                  </pre>
                                )}
                                {(item.source || item.target) && (
                                  <div className="mt-2 grid gap-2 md:grid-cols-2">
                                    <pre className="overflow-x-auto rounded bg-muted p-2 text-body-xs whitespace-pre-wrap">
                                      {item.source ?? '— not present —'}
                                    </pre>
                                    <pre className="overflow-x-auto rounded bg-muted p-2 text-body-xs whitespace-pre-wrap">
                                      {item.target ?? '— not present —'}
                                    </pre>
                                  </div>
                                )}
                              </div>
                            ))}
                            {group.truncated && (
                              <p className="text-body-xs text-muted-foreground">
                                Showing the first 400 items.
                              </p>
                            )}
                          </div>
                        </ScrollArea>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="promote" className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Development → Staging</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-body-sm">
              <p className="text-muted-foreground">
                Opens a promotion request and waits. Every check must pass; nothing merges on its own.
              </p>
              <Button
                className="w-full"
                onClick={() => promote.mutate('staging')}
                disabled={promote.isPending}
              >
                <GitPullRequest className="mr-2 h-4 w-4" /> Open staging promotion
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => dbSync.mutate({ target: 'staging', mode: 'preview' })}
                disabled={dbSync.isPending}
              >
                Preview staging database changes
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => dbSync.mutate({ target: 'staging', mode: 'apply' })}
                disabled={dbSync.isPending}
              >
                <Database className="mr-2 h-4 w-4" /> Sync staging database structure
              </Button>
            </CardContent>
          </Card>

          <Card className="card-minimal">
            <CardHeader>
              <CardTitle className="text-heading-sm">Staging → Production</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-body-sm">
              <p className="text-muted-foreground">
                Allowed only once staging carries every development change and the production
                database has no missing structure.
              </p>
              <Input
                className="h-10"
                placeholder='Type "PROMOTE TO PRODUCTION"'
                value={prodConfirm}
                onChange={(e) => setProdConfirm(e.target.value)}
              />
              <Button
                className="w-full"
                onClick={() => promote.mutate('prod')}
                disabled={promote.isPending || prodConfirm.trim().toUpperCase() !== 'PROMOTE TO PRODUCTION'}
              >
                <GitPullRequest className="mr-2 h-4 w-4" /> Open production promotion
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => dbSync.mutate({ target: 'prod', mode: 'preview' })}
                disabled={dbSync.isPending}
              >
                Preview production database changes
              </Button>
              <Input
                className="h-10"
                placeholder='Type "SYNC PRODUCTION DATABASE"'
                value={dbConfirm}
                onChange={(e) => setDbConfirm(e.target.value)}
              />
              <Button
                variant="outline"
                className="w-full"
                onClick={() => dbSync.mutate({ target: 'prod', mode: 'apply' })}
                disabled={dbSync.isPending || dbConfirm.trim().toUpperCase() !== 'SYNC PRODUCTION DATABASE'}
              >
                <Database className="mr-2 h-4 w-4" /> Sync production database structure
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <Card className="card-minimal">
            <CardContent className="pt-6">
              {history.length === 0
                ? <p className="text-body-sm text-muted-foreground">No releases recorded yet.</p>
                : (
                  <div className="space-y-3">
                    {history.map((event) => (
                      <div
                        key={event.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                      >
                        <div>
                          <p className="text-body-sm">
                            {event.summary ?? `${event.kind} ${event.source_env} → ${event.target_env}`}
                          </p>
                          <p className="text-body-xs text-muted-foreground">
                            {new Date(event.created_at).toLocaleString()} · {event.actor_email ?? '—'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline">{event.status}</Badge>
                          {event.run_url && (
                            <a
                              href={event.run_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-body-xs text-primary inline-flex items-center gap-1"
                            >
                              Open <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
