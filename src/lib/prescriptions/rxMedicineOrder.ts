/** Move one item to a new position; out-of-range moves return the list unchanged. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** One saved instruction field may hold several presets: one per line or separated by "|". */
export function splitInstructionPresets(text?: string | null): string[] {
  if (!text) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of String(text).split(/\r?\n|\|/)) {
    const v = part.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, '').trim();
    const k = v.toLowerCase();
    if (v && !seen.has(k)) { seen.add(k); out.push(v); }
  }
  return out;
}

/**
 * Keep medicines of the same category together, categories in the order they first appear,
 * medicines in their existing order inside each category; uncategorised ones go last.
 */
export function groupByCategory<T>(list: T[], categoryOf: (item: T) => string | null | undefined): T[] {
  const order: string[] = [];
  const buckets = new Map<string, T[]>();
  const loose: T[] = [];
  for (const item of list) {
    const raw = (categoryOf(item) || '').trim();
    if (!raw) { loose.push(item); continue; }
    const key = raw.toLowerCase();
    if (!buckets.has(key)) { buckets.set(key, []); order.push(key); }
    buckets.get(key)!.push(item);
  }
  return [...order.flatMap((k) => buckets.get(k)!), ...loose];
}
