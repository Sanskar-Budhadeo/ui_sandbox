import { Brain, Check, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface AiSearchBadgeProps {
  hasEmbedding: boolean;
  tableName: string;
  recordId: string;
  onEmbeddingGenerated?: () => void;
  size?: 'sm' | 'md';
}

export function AiSearchBadge({ hasEmbedding, tableName, recordId, onEmbeddingGenerated, size = 'sm' }: AiSearchBadgeProps) {
  const [generating, setGenerating] = useState(false);

  const handleGenerate = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (hasEmbedding || generating) return;
    setGenerating(true);
    try {
      const { data, error } = await supabase.functions.invoke('generate-embeddings', {
        body: { table_name: tableName, record_id: recordId },
      });
      if (error) throw error;
      if (data?.success) {
        toast.success('AI embedding generated');
        onEmbeddingGenerated?.();
      }
    } catch (err: any) {
      toast.error('Failed to generate embedding');
      console.error(err);
    } finally {
      setGenerating(false);
    }
  };

  const iconSize = size === 'sm' ? 'h-3 w-3' : 'h-3.5 w-3.5';
  const badgeSize = size === 'sm' ? 'h-5 w-5' : 'h-6 w-6';

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            onClick={handleGenerate}
            disabled={hasEmbedding || generating}
            className={cn(
              'inline-flex items-center justify-center rounded-full transition-all',
              badgeSize,
              hasEmbedding
                ? 'bg-scoring-excellent/15 text-scoring-excellent cursor-default'
                : 'bg-destructive/15 text-destructive hover:bg-destructive/25 cursor-pointer'
            )}
          >
            {generating ? (
              <Loader2 className={cn(iconSize, 'animate-spin')} />
            ) : hasEmbedding ? (
              <Check className={iconSize} />
            ) : (
              <Brain className={iconSize} />
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs">
          {generating
            ? 'Generating AI embedding...'
            : hasEmbedding
              ? 'AI search ready'
              : 'Click to generate AI embedding'}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
