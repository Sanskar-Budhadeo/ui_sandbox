import { useMemo, useState } from 'react';
import { Search, Star, Clock } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface CatalogueEntry {
  value: string;
  label: string;
  group: string;
  icon?: any;
}

interface ReportCatalogueProps {
  entries: CatalogueEntry[];
  favourites: string[];
  recents: string[];
  onOpen: (value: string) => void;
  onToggleFavourite: (value: string) => void;
}

/**
 * One searchable catalogue of every clinic report: search, category chips,
 * favourites and recently run. Replaces hunting through ~50 sidebar links.
 */
export function ReportCatalogue({
  entries,
  favourites,
  recents,
  onOpen,
  onToggleFavourite,
}: ReportCatalogueProps) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string>('All');

  const groups = useMemo(
    () => ['All', ...Array.from(new Set(entries.map((e) => e.group)))],
    [entries],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter(
      (e) =>
        (group === 'All' || e.group === group) &&
        (!q || e.label.toLowerCase().includes(q) || e.group.toLowerCase().includes(q)),
    );
  }, [entries, group, query]);

  const byValue = useMemo(() => new Map(entries.map((e) => [e.value, e])), [entries]);
  const favouriteEntries = favourites.map((v) => byValue.get(v)).filter(Boolean) as CatalogueEntry[];
  const recentEntries = recents.map((v) => byValue.get(v)).filter(Boolean) as CatalogueEntry[];

  const Card = ({ entry }: { entry: CatalogueEntry }) => {
    const Icon = entry.icon;
    const isFav = favourites.includes(entry.value);
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(entry.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') onOpen(entry.value);
        }}
        className="group relative flex items-start gap-3 rounded-xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/40"
      >
        {Icon ? (
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-muted">
            <Icon className="h-4 w-4 text-muted-foreground" />
          </span>
        ) : null}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{entry.label}</span>
          <span className="block text-xs text-muted-foreground">{entry.group}</span>
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={isFav ? `Remove ${entry.label} from favourites` : `Add ${entry.label} to favourites`}
          className="h-7 w-7 shrink-0"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavourite(entry.value);
          }}
        >
          <Star className={cn('h-4 w-4', isFav ? 'fill-primary text-primary' : 'text-muted-foreground')} />
        </Button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search all reports…"
          className="h-10 pl-9"
          aria-label="Search reports"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {groups.map((g) => (
          <Badge
            key={g}
            variant={group === g ? 'default' : 'outline'}
            className="cursor-pointer"
            onClick={() => setGroup(g)}
          >
            {g}
          </Badge>
        ))}
      </div>

      {favouriteEntries.length > 0 && !query && group === 'All' && (
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Star className="h-4 w-4 fill-primary text-primary" /> Favourites
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {favouriteEntries.map((e) => (
              <Card key={`fav-${e.value}`} entry={e} />
            ))}
          </div>
        </section>
      )}

      {recentEntries.length > 0 && !query && group === 'All' && (
        <section className="space-y-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <Clock className="h-4 w-4 text-muted-foreground" /> Recently run
          </h3>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {recentEntries.map((e) => (
              <Card key={`recent-${e.value}`} entry={e} />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-2">
        <h3 className="text-sm font-semibold">
          {group === 'All' ? 'All reports' : group} <span className="text-muted-foreground">({filtered.length})</span>
        </h3>
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">No report matches “{query}”.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((e) => (
              <Card key={e.value} entry={e} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default ReportCatalogue;
