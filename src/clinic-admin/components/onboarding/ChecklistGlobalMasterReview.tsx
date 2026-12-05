/**
 * Global-master banner for the onboarding checklist: explains that the data is
 * inherited from the platform masters, and lets the deployment manager mark it
 * as reviewed for this clinic (stored in `checklist_item_reviews`).
 */
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Globe, Loader2 } from 'lucide-react';
import { format } from 'date-fns';

interface Props {
  clinicId: string | null;
  itemId: string;
  itemLabel: string;
  onChanged: () => void;
}

export function ChecklistGlobalMasterReview({ clinicId, itemId, itemLabel, onChanged }: Props) {
  const queryClient = useQueryClient();

  const { data: review, isLoading, refetch } = useQuery({
    queryKey: ['checklistItemReview', clinicId, itemId],
    enabled: !!clinicId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('checklist_item_reviews')
        .select('id, reviewed_at')
        .eq('clinic_id', clinicId!)
        .eq('item_id', itemId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const markReviewed = async () => {
    if (!clinicId) return;
    const { data: auth } = await supabase.auth.getUser();
    const { error } = await supabase.from('checklist_item_reviews').upsert(
      {
        clinic_id: clinicId,
        item_id: itemId,
        reviewed_at: new Date().toISOString(),
        reviewed_by: auth.user?.id ?? null,
      },
      { onConflict: 'clinic_id,item_id' },
    );
    if (error) {
      toast.error(`Could not mark reviewed: ${error.message}`);
      return;
    }
    toast.success(`${itemLabel} marked as reviewed.`);
    void refetch();
    queryClient.invalidateQueries({ queryKey: ['checklistItemReviews', clinicId] });
    onChanged();
  };

  return (
    <div className="rounded-lg border border-border bg-muted/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium">Comes from global masters</span>
            {review ? (
              <Badge variant="secondary" className="gap-1">
                <CheckCircle2 className="h-3 w-3" /> Reviewed
              </Badge>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            Platform-wide records are already available to this clinic. You can still add
            clinic-specific entries below — they override the global ones.
            {review
              ? ` Reviewed on ${format(new Date(review.reviewed_at), 'dd MMM yyyy, HH:mm')}.`
              : ''}
          </p>
        </div>
        <Button size="sm" variant={review ? 'outline' : 'default'} onClick={markReviewed} disabled={!clinicId || isLoading}>
          {isLoading ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-1.5 h-4 w-4" />}
          {review ? 'Re-confirm review' : 'Mark as reviewed'}
        </Button>
      </div>
    </div>
  );
}
