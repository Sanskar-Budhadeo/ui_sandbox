import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { RefreshCw, Trash2, Gauge, Database, Download, AlertTriangle, Timer } from 'lucide-react';
import {
  aggregateErrors,
  aggregatePageLoads,
  aggregateQuerySamples,
  clearQuerySamples,
  exportPerfCsv,
  exportPerfSnapshot,
  getPageLoads,
  getQuerySamples,
  getWaterfall,
  subscribePerfSamples,
  type PageLoadSample,
  type QuerySample,
} from '@/lib/perf/queryTimer';

const ms = (value: number) => `${Math.round(value)} ms`;

const severity = (meanMs: number) =>
  meanMs >= 1000 ? 'destructive' : meanMs >= 400 ? 'secondary' : 'outline';

const download = (contents: string, filename: string, type: string) => {
  const blob = new Blob([contents], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

const AdminPerformance: React.FC = () => {
  const [samples, setSamples] = useState<QuerySample[]>([]);
  const [loads, setLoads] = useState<PageLoadSample[]>([]);
  const [selectedPage, setSelectedPage] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribePerfSamples(() => {
      setSamples(getQuerySamples());
      setLoads(getPageLoads());
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const clientStats = useMemo(() => aggregateQuerySamples(samples), [samples]);
  const pageStats = useMemo(() => aggregatePageLoads(loads), [loads]);
  const errorStats = useMemo(() => aggregateErrors(samples), [samples]);
  const activePage = selectedPage ?? pageStats[0]?.page ?? null;
  const waterfall = useMemo(
    () => (activePage ? getWaterfall(activePage) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePage, samples]
  );
  const waterfallMax = Math.max(1, ...waterfall.map((s) => s.durationMs));

  const serverQuery = useQuery({
    queryKey: ['admin-slow-queries'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('admin_slow_queries', { p_limit: 25 });
      if (error) throw error;
      return (data || []) as Array<{
        query: string;
        calls: number;
        mean_ms: number;
        total_ms: number;
        max_ms: number;
      }>;
    },
    staleTime: 30_000,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body-sm text-muted-foreground">
          Page load timings, per-query cost, query errors and the slowest database statements.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              download(exportPerfSnapshot(), `medikno-perf-${Date.now()}.json`, 'application/json')
            }
          >
            <Download className="h-4 w-4 mr-2" />
            JSON
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => download(exportPerfCsv(), `medikno-perf-${Date.now()}.csv`, 'text/csv')}
          >
            <Download className="h-4 w-4 mr-2" />
            CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => serverQuery.refetch()} disabled={serverQuery.isFetching}>
            <RefreshCw className={`h-4 w-4 mr-2 ${serverQuery.isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="ghost" size="sm" onClick={clearQuerySamples}>
            <Trash2 className="h-4 w-4 mr-2" />
            Clear
          </Button>
        </div>
      </div>

      {/* Page loads */}
      <Card className="card-minimal">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-heading-sm">
            <Timer className="h-4 w-4 text-primary" />
            Dashboard load times (this session)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Page</TableHead>
                  <TableHead className="text-right">Loads</TableHead>
                  <TableHead className="text-right">Mean ready</TableHead>
                  <TableHead className="text-right">p95</TableHead>
                  <TableHead className="text-right">Queries</TableHead>
                  <TableHead>Slowest step</TableHead>
                  <TableHead className="text-right">Errors</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pageStats.map((stat) => (
                  <TableRow
                    key={stat.page}
                    className={`cursor-pointer ${stat.page === activePage ? 'bg-muted/60' : ''}`}
                    onClick={() => setSelectedPage(stat.page)}
                  >
                    <TableCell className="font-medium">{stat.page}</TableCell>
                    <TableCell className="text-right">{stat.loads}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={severity(stat.meanMs)}>{ms(stat.meanMs)}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{ms(stat.p95Ms)}</TableCell>
                    <TableCell className="text-right">{stat.queries}</TableCell>
                    <TableCell className="text-body-xs text-muted-foreground">
                      {stat.slowestStep ? `${stat.slowestStep} (${ms(stat.slowestMs)})` : '—'}
                    </TableCell>
                    <TableCell className="text-right">{stat.errors}</TableCell>
                  </TableRow>
                ))}
                {pageStats.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                      Open an instrumented dashboard to record a load.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Waterfall */}
      {waterfall.length > 0 && (
        <Card className="card-minimal">
          <CardHeader>
            <CardTitle className="text-heading-sm">Last load of “{activePage}”</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {waterfall.map((sample, index) => (
              <div key={`${sample.name}-${index}`} className="flex items-center gap-3">
                <span className="w-56 shrink-0 truncate text-body-xs text-muted-foreground">
                  {sample.name}
                </span>
                <div className="h-2 flex-1 rounded-full bg-muted">
                  <div
                    className={`h-2 rounded-full ${sample.error ? 'bg-destructive' : 'bg-primary'}`}
                    style={{ width: `${Math.max(2, (sample.durationMs / waterfallMax) * 100)}%` }}
                  />
                </div>
                <span className="w-20 shrink-0 text-right text-body-xs">{ms(sample.durationMs)}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Query errors */}
      <Card className="card-minimal">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-heading-sm">
            <AlertTriangle className="h-4 w-4 text-primary" />
            Query errors
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Query</TableHead>
                  <TableHead>Page</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead className="text-right">Count</TableHead>
                  <TableHead className="text-right">Last seen</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {errorStats.map((stat, index) => (
                  <TableRow key={`${stat.name}-${index}`}>
                    <TableCell className="font-medium">{stat.name}</TableCell>
                    <TableCell className="text-body-xs text-muted-foreground">{stat.page ?? '—'}</TableCell>
                    <TableCell className="max-w-[420px] text-body-xs text-destructive">{stat.message}</TableCell>
                    <TableCell className="text-body-xs">{stat.code ?? '—'}</TableCell>
                    <TableCell className="text-right">{stat.count}</TableCell>
                    <TableCell className="text-right text-body-xs text-muted-foreground">
                      {new Date(stat.lastSeen).toLocaleTimeString()}
                    </TableCell>
                  </TableRow>
                ))}
                {errorStats.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      No query errors recorded.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Client query timings */}
      <Card className="card-minimal">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-heading-sm">
            <Gauge className="h-4 w-4 text-primary" />
            Client query timings (this session)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Query</TableHead>
                  <TableHead>Page</TableHead>
                  <TableHead>Phase</TableHead>
                  <TableHead className="text-right">Calls</TableHead>
                  <TableHead className="text-right">Mean</TableHead>
                  <TableHead className="text-right">p95</TableHead>
                  <TableHead className="text-right">Max</TableHead>
                  <TableHead className="text-right">Rows</TableHead>
                  <TableHead className="text-right">Errors</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {clientStats.map((stat) => (
                  <TableRow key={stat.name}>
                    <TableCell className="font-medium">{stat.name}</TableCell>
                    <TableCell className="text-body-xs text-muted-foreground">{stat.page ?? '—'}</TableCell>
                    <TableCell className="text-body-xs">{stat.phase}</TableCell>
                    <TableCell className="text-right">{stat.calls}</TableCell>
                    <TableCell className="text-right">
                      <Badge variant={severity(stat.meanMs)}>{ms(stat.meanMs)}</Badge>
                    </TableCell>
                    <TableCell className="text-right">{ms(stat.p95Ms)}</TableCell>
                    <TableCell className="text-right">{ms(stat.maxMs)}</TableCell>
                    <TableCell className="text-right">{stat.rows ?? '—'}</TableCell>
                    <TableCell className="text-right">{stat.errors}</TableCell>
                  </TableRow>
                ))}
                {clientStats.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center text-muted-foreground">
                      Navigate the app to collect timings.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      {/* Server statements */}
      <Card className="card-minimal">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-heading-sm">
            <Database className="h-4 w-4 text-primary" />
            Slowest database statements
          </CardTitle>
        </CardHeader>
        <CardContent>
          {serverQuery.error ? (
            <p className="text-body-sm text-destructive">{(serverQuery.error as Error).message}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[320px]">Statement</TableHead>
                    <TableHead className="text-right">Calls</TableHead>
                    <TableHead className="text-right">Mean</TableHead>
                    <TableHead className="text-right">Max</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(serverQuery.data || []).map((row, index) => (
                    <TableRow key={index}>
                      <TableCell className="max-w-[560px]">
                        <code className="text-body-xs break-all text-muted-foreground">
                          {row.query.slice(0, 260)}
                        </code>
                      </TableCell>
                      <TableCell className="text-right">{row.calls}</TableCell>
                      <TableCell className="text-right">
                        <Badge variant={severity(Number(row.mean_ms))}>{ms(Number(row.mean_ms))}</Badge>
                      </TableCell>
                      <TableCell className="text-right">{ms(Number(row.max_ms))}</TableCell>
                      <TableCell className="text-right">{ms(Number(row.total_ms))}</TableCell>
                    </TableRow>
                  ))}
                  {!serverQuery.isLoading && (serverQuery.data || []).length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center text-muted-foreground">
                        No statement statistics available yet.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminPerformance;
