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
    <div className="flex items-center gap-2">
      <div className="relative flex-1 max-w-sm">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder || (isAiMode ? 'AI semantic search...' : 'Search...')}
          className={cn('pl-9 pr-8 h-9', isAiMode && 'border-amber-400/50 focus-visible:ring-amber-400/30')}
        />
        {query && (
          <button onClick={handleClear} className="absolute right-2.5 top-1/2 -translate-y-1/2">
            <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
          </button>
        )}
        {loading && (
          <Loader2 className="absolute right-8 top-1/2 -translate-y-1/2 h-3.5 w-3.5 animate-spin text-amber-500" />
        )}
      </div>

      <Button
        variant={isAiMode ? 'default' : 'outline'}
        size="sm"
        onClick={toggleMode}
        className={cn('gap-1.5 h-9', isAiMode && 'bg-amber-500 hover:bg-amber-600 text-white')}
      >
        <Brain className="h-3.5 w-3.5" />
        AI
      </Button>

      {isAiMode && results && (
        <Badge variant="secondary" className="text-xs">
          {results.length} matches
        </Badge>
      )}

      {error && (
        <span className="text-xs text-destructive">{error}</span>
      )}
    </div>
  );
}
