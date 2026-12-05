import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sparkles, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface AiGenerateButtonProps {
  masterType: string;
  context?: Record<string, string>;
  onGenerated: (data: Record<string, any>) => void;
  hint?: string;
  buttonLabel?: string;
  placeholder?: string;
}

export const AiGenerateButton = ({
  masterType,
  context,
  onGenerated,
  hint: initialHint = '',
  buttonLabel = 'Generate with AI',
  placeholder = 'Describe what you want to create...',
}: AiGenerateButtonProps) => {
  const [open, setOpen] = useState(false);
  const [hint, setHint] = useState(initialHint);
  const [loading, setLoading] = useState(false);

  const handleGenerate = async () => {
    if (!hint.trim()) {
      toast.error('Please enter a description');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('ai-generate-master-data', {
        body: { master_type: masterType, hint: hint.trim(), context },
      });

      if (error) throw error;

      if (data?.data) {
        onGenerated(data.data);
        toast.success('Fields generated successfully');
        setOpen(false);
        setHint('');
      } else if (data?.error) {
        throw new Error(data.error);
      }
    } catch (error: any) {
      console.error('AI generation error:', error);
      toast.error(error.message || 'Failed to generate data');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-2 border-dashed border-primary/50 text-primary hover:bg-primary/5"
        >
          <Sparkles className="h-4 w-4" />
          {buttonLabel}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="start">
        <div className="space-y-3">
          <div className="space-y-1">
            <p className="text-sm font-medium">AI Auto-Fill</p>
            <p className="text-xs text-muted-foreground">
              Describe the item and AI will fill all fields
            </p>
          </div>
          <Input
            placeholder={placeholder}
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleGenerate();
              }
            }}
            disabled={loading}
          />
          <Button
            onClick={handleGenerate}
            disabled={loading || !hint.trim()}
            className="w-full gap-2"
            size="sm"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Generate
              </>
            )}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
};
