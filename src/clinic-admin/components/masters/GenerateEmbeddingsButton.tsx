import { useState } from 'react';
import { Brain, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface GenerateEmbeddingsButtonProps {
  tableName: string;
  onComplete?: () => void;
  nullCount?: number;
}

export function GenerateEmbeddingsButton({ tableName, onComplete, nullCount }: GenerateEmbeddingsButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    setLoading(true);
    toast.info('Generating AI embeddings... This may take a moment.');
    try {
      const { data, error } = await supabase.functions.invoke('generate-embeddings', {
        body: { table_name: tableName, batch: true },
      });
      if (error) throw error;

      if (data?.processed === 0) {
        toast.success('All records already have AI embeddings!');
      } else {
        toast.success(`Generated embeddings for ${data?.processed} records${data?.failed ? ` (${data.failed} failed)` : ''}`);
      }
      onComplete?.();
    } catch (err: any) {
      console.error('Batch embedding error:', err);
      toast.error('Failed to generate embeddings');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleGenerate}
      disabled={loading}
      className="gap-1.5 h-8 border-stone-200 bg-white text-slate-700 hover:bg-stone-100"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Sparkles className="h-4 w-4 text-amber-500" />
      )}
      Generate AI Embeddings
      {nullCount != null && nullCount > 0 && (
        <span className="ml-1 rounded-full bg-destructive/15 text-destructive px-1.5 py-0.5 text-[10px] font-bold">
          {nullCount}
        </span>
      )}
    </Button>
  );
}
