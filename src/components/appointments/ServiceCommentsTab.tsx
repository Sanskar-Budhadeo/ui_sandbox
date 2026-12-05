/**
 * ServiceCommentsTab — post-service comments stream separate from booking notes.
 * Mount inside an appointment detail dialog as its own tab.
 */
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, MessageSquare, Send } from 'lucide-react';
import { toast } from 'sonner';
import { formatDistanceToNow } from 'date-fns';

interface Props {
  appointmentId: string;
  clinicId: string;
  branchId?: string | null;
}

export const ServiceCommentsTab: React.FC<Props> = ({ appointmentId, clinicId, branchId }) => {
  const qc = useQueryClient();
  const [draft, setDraft] = useState('');

  const { data: comments = [], isLoading } = useQuery({
    queryKey: ['service-comments', appointmentId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('service_comments' as any)
        .select('id, comment, created_at, author_id')
        .eq('appointment_id', appointmentId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return (data || []) as any[];
    },
    enabled: !!appointmentId,
  });

  const add = useMutation({
    mutationFn: async (text: string) => {
      const user = (await supabase.auth.getUser()).data.user;
      const { error } = await supabase.from('service_comments' as any).insert({
        appointment_id: appointmentId,
        clinic_id: clinicId,
        branch_id: branchId || null,
        author_id: user?.id || null,
        comment: text,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setDraft('');
      qc.invalidateQueries({ queryKey: ['service-comments', appointmentId] });
      toast.success('Comment added');
    },
    onError: (e: any) => toast.error(e?.message || 'Failed to add comment'),
  });

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    add.mutate(trimmed);
  };

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Textarea
          placeholder="Add a service comment (visible to clinic staff only)…"
          value={draft}
          onChange={e => setDraft(e.target.value)}
          rows={3}
          className="resize-none"
        />
        <div className="flex justify-end">
          <Button size="sm" onClick={handleSubmit} disabled={add.isPending || !draft.trim()}>
            {add.isPending ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Send className="h-3.5 w-3.5 mr-1.5" />}
            Post comment
          </Button>
        </div>
      </div>

      <div className="border-t pt-3">
        {isLoading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : comments.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground text-sm">
            <MessageSquare className="h-6 w-6 mb-2 opacity-50" />
            No service comments yet.
          </div>
        ) : (
          <ul className="space-y-2">
            {comments.map((c: any) => (
              <li key={c.id} className="rounded-md border border-border bg-muted/20 p-3 text-sm">
                <div className="text-foreground whitespace-pre-wrap">{c.comment}</div>
                <div className="text-[11px] text-muted-foreground mt-1.5">
                  {formatDistanceToNow(new Date(c.created_at), { addSuffix: true })}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

export default ServiceCommentsTab;
