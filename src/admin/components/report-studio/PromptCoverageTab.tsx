import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CheckCircle2, Loader2, RefreshCw, ShieldAlert } from 'lucide-react';
import { usePromptCoverage, type CoverageRow, type CoverageStatus } from '@/admin/hooks/usePromptCoverage';

const STATUS_LABELS: Record<CoverageStatus, string> = {
  ok: 'OK',
  missing: 'Missing row',
  inactive: 'Inactive',
  empty: 'Empty content',
  missing_schema: 'No JSON schema',
  missing_template: 'No user template',
};

const STATUS_CLASSES: Record<CoverageStatus, string> = {
  ok: 'border-scoring-excellent/40 text-scoring-excellent',
  missing: 'border-scoring-poor/40 text-scoring-poor',
  inactive: 'border-scoring-poor/40 text-scoring-poor',
  empty: 'border-scoring-poor/40 text-scoring-poor',
  missing_schema: 'border-scoring-average/40 text-scoring-average',
  missing_template: 'border-scoring-average/40 text-scoring-average',
};

const SEVERITY: Record<CoverageStatus, number> = {
  missing: 0,
  inactive: 1,
  empty: 2,
  missing_schema: 3,
  missing_template: 4,
  ok: 5,
};

const prettify = (v: string) => v.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

type Props = {
  /** Jump to the Prompt tab for an existing key. */
  onSelectKey?: (row: CoverageRow) => void;
};

export default function PromptCoverageTab({ onSelectKey }: Props) {
  const { data, isLoading, isFetching, refetch, error } = usePromptCoverage();
  const [portalFilter, setPortalFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'problems'>('problems');

  const rows = data ?? [];

  const portals = useMemo(
    () => Array.from(new Set(rows.map((r) => r.portal))).sort(),
    [rows],
  );

  const problems = useMemo(() => rows.filter((r) => r.status !== 'ok'), [rows]);

  const visible = useMemo(() => {
    return rows
      .filter((r) => (portalFilter === 'all' ? true : r.portal === portalFilter))
      .filter((r) => (statusFilter === 'problems' ? r.status !== 'ok' : true))
      .sort(
        (a, b) =>
          SEVERITY[a.status] - SEVERITY[b.status] ||
          a.portal.localeCompare(b.portal) ||
          a.prompt_key.localeCompare(b.prompt_key),
      );
  }, [rows, portalFilter, statusFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 text-sm">
          {problems.length === 0 ? (
            <CheckCircle2 className="h-4 w-4 text-scoring-excellent" />
          ) : (
            <ShieldAlert className="h-4 w-4 text-scoring-poor" />
          )}
          <span className="font-medium">
            {rows.length} required prompt keys
          </span>
          <span className="text-muted-foreground">
            · {rows.length - problems.length} OK · {problems.length} need attention
          </span>
        </div>
        <Button size="sm" variant="outline" className="ml-auto" onClick={() => refetch()} disabled={isFetching}>
          {isFetching ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          <span className="ml-1">Re-check</span>
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={statusFilter === 'problems' ? 'default' : 'outline'}
          onClick={() => setStatusFilter('problems')}
        >
          Problems only
        </Button>
        <Button
          size="sm"
          variant={statusFilter === 'all' ? 'default' : 'outline'}
          onClick={() => setStatusFilter('all')}
        >
          All keys
        </Button>
        <span className="mx-1 h-8 w-px bg-border" />
        <Button
          size="sm"
          variant={portalFilter === 'all' ? 'default' : 'outline'}
          onClick={() => setPortalFilter('all')}
        >
          All portals
        </Button>
        {portals.map((p) => (
          <Button
            key={p}
            size="sm"
            variant={portalFilter === p ? 'default' : 'outline'}
            onClick={() => setPortalFilter(p)}
          >
            {prettify(p)}
          </Button>
        ))}
      </div>

      {error ? (
        <p className="text-sm text-scoring-poor">Could not load coverage: {(error as Error).message}</p>
      ) : isLoading ? (
        <div className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Checking prompt coverage…
        </div>
      ) : visible.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
            <CheckCircle2 className="h-6 w-6 text-scoring-excellent" />
            <p className="text-sm font-medium">All required prompts configured</p>
            <p className="text-xs text-muted-foreground">
              Every prompt key used by the AI functions has an active database row with the schema and
              template its caller requires.
            </p>
          </CardContent>
        </Card>
      ) : (
        <ScrollArea className="h-[55vh] rounded-md border">
          <div className="divide-y">
            {visible.map((r) => (
              <button
                key={`${r.prompt_key}:${r.category}`}
                type="button"
                onClick={() => r.status !== 'missing' && onSelectKey?.(r)}
                className="flex w-full flex-wrap items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-xs font-medium">{r.prompt_key}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span>{prettify(r.portal)}</span>
                    <span>·</span>
                    <span>{prettify(r.report_type)}</span>
                    <span>·</span>
                    <span className="font-mono">{r.edge_function}</span>
                    {r.version != null && <Badge variant="outline" className="text-[10px]">v{r.version}</Badge>}
                    {r.unregistered && (
                      <Badge variant="outline" className="text-[10px]">not in registry</Badge>
                    )}
                  </div>
                </div>
                <Badge variant="outline" className={`text-[11px] ${STATUS_CLASSES[r.status]}`}>
                  {STATUS_LABELS[r.status]}
                </Badge>
              </button>
            ))}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}
