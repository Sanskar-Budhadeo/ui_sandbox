/**
 * Lightweight client-side query + page-load timing.
 *
 * Wrap any async data call with `timedQuery('page.step', () => promise)` to record
 * how long it took, how many rows came back, and whether it failed. Call
 * `startPageLoad('Doctor Dashboard')` when a dashboard mounts and `endPageLoad()`
 * once its data has settled to get an end-to-end "page ready" number.
 *
 * Samples live in memory (capped) and are mirrored into sessionStorage so a
 * reload does not destroy the evidence. The admin Performance panel reads them.
 */

export type QueryPhase = 'auth' | 'bootstrap' | 'metrics' | 'list' | 'chart' | 'other';

export interface QuerySample {
  name: string;
  page: string | null;
  phase: QueryPhase;
  durationMs: number;
  rows: number | null;
  error: string | null;
  errorCode: string | null;
  at: number;
}

export interface PageLoadSample {
  page: string;
  durationMs: number;
  queries: number;
  errors: number;
  slowestStep: string | null;
  slowestMs: number;
  at: number;
}

const MAX_SAMPLES = 400;
const MAX_PAGE_LOADS = 120;
const SLOW_MS = 800;
const STORAGE_KEY = 'medikno:perf:v1';

const samples: QuerySample[] = [];
const pageLoads: PageLoadSample[] = [];
const listeners = new Set<() => void>();

/** Page currently loading — used to tag samples without threading props around. */
let activePage: { page: string; startedAt: number; startIndex: number } | null = null;

const persist = () => {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ samples: samples.slice(0, 150), pageLoads: pageLoads.slice(0, 60) })
    );
  } catch {
    // Storage full / unavailable (private mode). Timing is best-effort.
  }
};

const emit = () => {
  listeners.forEach((fn) => fn());
  persist();
};

const restore = () => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as { samples?: QuerySample[]; pageLoads?: PageLoadSample[] };
    if (Array.isArray(parsed.samples)) samples.push(...parsed.samples);
    if (Array.isArray(parsed.pageLoads)) pageLoads.push(...parsed.pageLoads);
  } catch {
    // Ignore malformed cache.
  }
};

if (typeof window !== 'undefined') restore();

export const recordQuerySample = (sample: QuerySample) => {
  samples.unshift(sample);
  if (samples.length > MAX_SAMPLES) samples.length = MAX_SAMPLES;
  if (import.meta.env.DEV && sample.durationMs >= SLOW_MS) {
    // eslint-disable-next-line no-console
    console.warn(
      `[perf] slow query "${sample.name}" took ${Math.round(sample.durationMs)}ms` +
        (sample.rows != null ? ` (${sample.rows} rows)` : '')
    );
  }
  if (import.meta.env.DEV && sample.error) {
    // eslint-disable-next-line no-console
    console.warn(`[perf] query "${sample.name}" failed: ${sample.error}`);
  }
  emit();
};

export const getQuerySamples = (): QuerySample[] => [...samples];
export const getPageLoads = (): PageLoadSample[] => [...pageLoads];

export const clearQuerySamples = () => {
  samples.length = 0;
  pageLoads.length = 0;
  emit();
};

export const subscribePerfSamples = (fn: () => void) => {
  listeners.add(fn);
  fn();
  return () => listeners.delete(fn);
};

/** Back-compat alias for the previous subscription API. */
export const subscribeQuerySamples = (fn: (all: QuerySample[]) => void) => {
  const wrapped = () => fn(getQuerySamples());
  listeners.add(wrapped);
  wrapped();
  return () => listeners.delete(wrapped);
};

export const startPageLoad = (page: string) => {
  activePage = { page, startedAt: performance.now(), startIndex: 0 };
};

export const endPageLoad = () => {
  if (!activePage) return;
  const { page, startedAt } = activePage;
  activePage = null;
  const durationMs = performance.now() - startedAt;
  const since = samples.filter((s) => s.page === page && s.at >= Date.now() - durationMs - 50);
  const slowest = since.reduce<QuerySample | null>(
    (acc, s) => (!acc || s.durationMs > acc.durationMs ? s : acc),
    null
  );
  pageLoads.unshift({
    page,
    durationMs,
    queries: since.length,
    errors: since.filter((s) => s.error).length,
    slowestStep: slowest?.name ?? null,
    slowestMs: slowest?.durationMs ?? 0,
    at: Date.now(),
  });
  if (pageLoads.length > MAX_PAGE_LOADS) pageLoads.length = MAX_PAGE_LOADS;
  emit();
};

export const getActivePage = () => activePage?.page ?? null;

const rowCount = (result: unknown): number | null => {
  if (Array.isArray(result)) return result.length;
  if (result && typeof result === 'object') {
    const data = (result as { data?: unknown }).data;
    if (Array.isArray(data)) return data.length;
    const count = (result as { count?: unknown }).count;
    if (typeof count === 'number') return count;
  }
  return null;
};

const errorOf = (result: unknown): { message: string; code: string | null } | null => {
  if (!result || typeof result !== 'object') return null;
  const err = (result as { error?: unknown }).error;
  if (!err || typeof err !== 'object') return null;
  const message = (err as { message?: string }).message;
  if (!message) return null;
  return { message, code: (err as { code?: string }).code ?? null };
};

const describeError = (error: unknown): { message: string; code: string | null } => {
  if (error && typeof error === 'object') {
    const message = (error as { message?: string }).message;
    const code = (error as { code?: string }).code ?? null;
    if (message) return { message, code };
  }
  return { message: String(error), code: null };
};

export async function timedQuery<T>(
  name: string,
  run: () => Promise<T>,
  phase: QueryPhase = 'other'
): Promise<T> {
  const started = performance.now();
  const page = activePage?.page ?? null;
  try {
    const result = await run();
    // Supabase resolves (not rejects) on query errors — surface those too.
    const embedded = errorOf(result);
    recordQuerySample({
      name,
      page,
      phase,
      durationMs: performance.now() - started,
      rows: rowCount(result),
      error: embedded?.message ?? null,
      errorCode: embedded?.code ?? null,
      at: Date.now(),
    });
    return result;
  } catch (error) {
    const described = describeError(error);
    recordQuerySample({
      name,
      page,
      phase,
      durationMs: performance.now() - started,
      rows: null,
      error: described.message,
      errorCode: described.code,
      at: Date.now(),
    });
    throw error;
  }
}

export interface QueryStat {
  name: string;
  page: string | null;
  phase: QueryPhase;
  calls: number;
  totalMs: number;
  meanMs: number;
  maxMs: number;
  p95Ms: number;
  rows: number | null;
  errors: number;
  lastError: string | null;
}

const percentile = (values: number[], p: number) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[Math.max(0, index)];
};

export const aggregateQuerySamples = (all: QuerySample[]): QueryStat[] => {
  const buckets = new Map<string, QuerySample[]>();
  all.forEach((s) => {
    const list = buckets.get(s.name) ?? [];
    list.push(s);
    buckets.set(s.name, list);
  });
  return [...buckets.entries()]
    .map(([name, list]) => {
      const durations = list.map((s) => s.durationMs);
      const total = durations.reduce((a, b) => a + b, 0);
      const failed = list.filter((s) => s.error);
      const rows = list.find((s) => s.rows != null)?.rows ?? null;
      return {
        name,
        page: list.find((s) => s.page)?.page ?? null,
        phase: list[0].phase,
        calls: list.length,
        totalMs: total,
        meanMs: total / list.length,
        maxMs: Math.max(...durations),
        p95Ms: percentile(durations, 95),
        rows,
        errors: failed.length,
        lastError: failed[0]?.error ?? null,
      };
    })
    .sort((a, b) => b.totalMs - a.totalMs);
};

export interface PageStat {
  page: string;
  loads: number;
  meanMs: number;
  p95Ms: number;
  maxMs: number;
  queries: number;
  errors: number;
  slowestStep: string | null;
  slowestMs: number;
}

export const aggregatePageLoads = (all: PageLoadSample[]): PageStat[] => {
  const buckets = new Map<string, PageLoadSample[]>();
  all.forEach((s) => {
    const list = buckets.get(s.page) ?? [];
    list.push(s);
    buckets.set(s.page, list);
  });
  return [...buckets.entries()]
    .map(([page, list]) => {
      const durations = list.map((s) => s.durationMs);
      const worst = list.reduce((acc, s) => (s.slowestMs > acc.slowestMs ? s : acc), list[0]);
      return {
        page,
        loads: list.length,
        meanMs: durations.reduce((a, b) => a + b, 0) / list.length,
        p95Ms: percentile(durations, 95),
        maxMs: Math.max(...durations),
        queries: Math.round(list.reduce((a, s) => a + s.queries, 0) / list.length),
        errors: list.reduce((a, s) => a + s.errors, 0),
        slowestStep: worst.slowestStep,
        slowestMs: worst.slowestMs,
      };
    })
    .sort((a, b) => b.meanMs - a.meanMs);
};

export interface ErrorStat {
  name: string;
  page: string | null;
  message: string;
  code: string | null;
  count: number;
  lastSeen: number;
}

export const aggregateErrors = (all: QuerySample[]): ErrorStat[] => {
  const buckets = new Map<string, ErrorStat>();
  all
    .filter((s) => s.error)
    .forEach((s) => {
      const key = `${s.name}::${s.error}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.count += 1;
        existing.lastSeen = Math.max(existing.lastSeen, s.at);
        return;
      }
      buckets.set(key, {
        name: s.name,
        page: s.page,
        message: s.error as string,
        code: s.errorCode,
        count: 1,
        lastSeen: s.at,
      });
    });
  return [...buckets.values()].sort((a, b) => b.lastSeen - a.lastSeen);
};

/** Most recent load of a page, oldest query first — a poor man's waterfall. */
export const getWaterfall = (page: string, limit = 25): QuerySample[] => {
  const load = pageLoads.find((p) => p.page === page);
  if (!load) return [];
  const windowStart = load.at - load.durationMs - 100;
  return samples
    .filter((s) => s.page === page && s.at >= windowStart && s.at <= load.at + 100)
    .slice(0, limit)
    .reverse();
};

export const exportPerfSnapshot = () =>
  JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
      pageLoads,
      samples,
    },
    null,
    2
  );

export const exportPerfCsv = () => {
  const header = 'page,query,phase,duration_ms,rows,error,error_code,at';
  const rows = samples.map((s) =>
    [
      s.page ?? '',
      s.name,
      s.phase,
      Math.round(s.durationMs),
      s.rows ?? '',
      (s.error ?? '').replace(/[",\n]/g, ' '),
      s.errorCode ?? '',
      new Date(s.at).toISOString(),
    ].join(',')
  );
  return [header, ...rows].join('\n');
};
