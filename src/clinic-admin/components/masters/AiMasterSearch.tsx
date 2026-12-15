import { useState, useEffect } from 'react';
import { Search, Brain, X, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAiSearch } from '@/clinic-admin/hooks/useAiSearch';
import { cn } from '@/lib/utils';

interface AiMasterSearchProps {
  tableName: string;
  onResultsChange: (matchedIds: string[] | null) => void;
  placeholder?: string;
}

export function AiMasterSearch({ tableName, onResultsChange, placeholder }: AiMasterSearchProps) {
  const [query, setQuery] = useState('');
  const [isAiMode, setIsAiMode] = useState(false);
  const { search, results, loading, error, clearResults } = useAiSearch(tableName);

  // Debounced AI search
  useEffect(() => {
    if (!isAiMode || !query.trim()) {
      onResultsChange(null);
      return;
    }

    const timer = setTimeout(() => {
      search(query);
    }, 600);

    return () => clearTimeout(timer);
  }, [query, isAiMode]);

  // Forward results to parent
  useEffect(() => {
    if (results) {
      onResultsChange(results.map((r) => r.id));
    }
  }, [results]);

  const handleClear = () => {
    setQuery('');
    clearResults();
    onResultsChange(null);
  };

  const toggleMode = () => {
    setIsAiMode(!isAiMode);
    handleClear();
  };

  return (
    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
      <div className="relative flex-1 min-w-[230px] max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-600 pointer-events-none" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder || (isAiMode ? 'AI semantic search...' : 'Search...')}
          className={cn(
            'pl-9 pr-8 h-9 bg-white border-stone-200 text-slate-900 placeholder:text-stone-500',
            isAiMode && 'border-emerald-500/70 focus-visible:ring-emerald-600/30',
          )}
        />
        {query && (
          <button type="button" onClick={handleClear} aria-label="Clear search" className="absolute right-2.5 top-1/2 -translate-y-1/2">
            <X className="h-3.5 w-3.5 text-stone-500 hover:text-slate-900" />
          </button>
        )}
        {loading && (
          <Loader2 className="absolute right-8 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-emerald-600" />
        )}
      </div>

      <Button
        type="button"
        variant={isAiMode ? 'default' : 'outline'}
        size="sm"
        onClick={toggleMode}
        className={cn(
          'gap-1.5 h-9 shrink-0 transition-colors',
          isAiMode
            ? 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
            : 'border-stone-200 bg-white text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 hover:border-emerald-300',
        )}
      >
        <Brain className="h-3.5 w-3.5" />
        AI
      </Button>

      {isAiMode && results && (
        <Badge variant="secondary" className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200">
          {results.length} matches
        </Badge>
      )}

      {error && (
        <span className="text-xs text-destructive">{error}</span>
      )}
    </div>
  );
}
