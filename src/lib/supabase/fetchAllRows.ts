/**
 * The server returns at most 1,000 rows per request, so `.limit(50000)` silently
 * truncates reports. These helpers page through every row instead, and split
 * long id lists so requests never exceed URL length limits.
 */
const PAGE = 1000;

type Res = { data: any[] | null; error: any };

/** Page a (reusable) query builder until all rows are read. */
export async function fetchAllRows(query: any, max = 200_000): Promise<Res> {
  const rows: any[] = [];
  for (let from = 0; from < max; from += PAGE) {
    const { data, error } = await query.range(from, from + PAGE - 1);
    if (error) return { data: rows.length ? rows : null, error };
    rows.push(...(data || []));
    if (!data || data.length < PAGE) break;
  }
  return { data: rows, error: null };
}

/** Run `build(idsChunk)` for chunks of ids (each fully paged) and merge rows. */
export async function fetchAllRowsIn(build: (ids: any[]) => any, ids: any[], chunk = 150): Promise<Res> {
  const unique = [...new Set((ids || []).filter((v) => v != null))];
  const parts: any[][] = [];
  for (let i = 0; i < unique.length; i += chunk) parts.push(unique.slice(i, i + chunk));
  const out: any[] = [];
  for (let i = 0; i < parts.length; i += 4) {
    const results = await Promise.all(parts.slice(i, i + 4).map((p) => fetchAllRows(build(p))));
    for (const r of results) {
      if (r.error) return { data: out, error: r.error };
      out.push(...(r.data || []));
    }
  }
  return { data: out, error: null };
}
