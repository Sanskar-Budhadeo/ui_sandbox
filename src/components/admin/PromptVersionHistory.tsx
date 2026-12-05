import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { formatDistanceToNow } from 'date-fns';
import { Loader2 } from 'lucide-react';

interface PromptVersionHistoryProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  promptId: string;
  promptTitle: string;
}

export const PromptVersionHistory = ({ open, onOpenChange, promptId, promptTitle }: PromptVersionHistoryProps) => {
  const { data: versions, isLoading } = useQuery({
    queryKey: ['prompt-versions', promptId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('ai_prompt_versions')
        .select('*, changed_by:profiles(full_name)')
        .eq('prompt_id', promptId)
        .order('version_number', { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: open,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle>Version History: {promptTitle}</DialogTitle>
        </DialogHeader>

        <ScrollArea className="h-[60vh] pr-4">
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : (
            <div className="space-y-4">
              {versions?.map((version) => (
                <div key={version.id} className="border rounded-lg p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">v{version.version_number}</Badge>
                      <span className="text-sm text-muted-foreground">
                        {formatDistanceToNow(new Date(version.created_at), { addSuffix: true })}
                      </span>
                    </div>
                  </div>

                  {version.change_notes && (
                    <div className="text-sm">
                      <span className="font-medium">Changes: </span>
                      <span className="text-muted-foreground">{version.change_notes}</span>
                    </div>
                  )}

                  <div className="bg-muted p-3 rounded text-sm font-mono overflow-x-auto">
                    <div className="text-xs text-muted-foreground mb-2">Prompt Content:</div>
                    <div className="whitespace-pre-wrap">{version.prompt_content}</div>
                  </div>

                  {version.schema_definition && (
                    <details className="text-sm">
                      <summary className="cursor-pointer font-medium">Schema Definition</summary>
                      <pre className="bg-muted p-3 rounded mt-2 overflow-x-auto">
                        {JSON.stringify(version.schema_definition, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              ))}
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
};
