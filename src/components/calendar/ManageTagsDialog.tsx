import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Plus, Trash2, Tag } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useClinic } from '@/hooks/useClinic';
import { toast } from 'sonner';

interface ManageTagsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const LOOKUP_TYPE = 'appointment_tags';

export const ManageTagsDialog: React.FC<ManageTagsDialogProps> = ({ open, onOpenChange }) => {
  const { clinic } = useClinic();
  const qc = useQueryClient();
  const [newTag, setNewTag] = useState('');

  const { data: tags = [], isLoading } = useQuery({
    queryKey: ['lookup-values', clinic?.id, LOOKUP_TYPE],
    enabled: !!clinic?.id && open,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lookup_values' as any)
        .select('*')
        .eq('clinic_id', clinic!.id)
        .eq('lookup_type', LOOKUP_TYPE)
        .order('display_order');
      if (error) throw error;
      return data as any[];
    },
  });

  const addMutation = useMutation({
    mutationFn: async (label: string) => {
      const code = label.toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, '');
      const { error } = await supabase.from('lookup_values' as any).insert({
        clinic_id: clinic!.id,
        lookup_type: LOOKUP_TYPE,
        value_code: code,
        value_label: label,
        is_active: true,
        display_order: tags.length,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewTag('');
      qc.invalidateQueries({ queryKey: ['lookup-values', clinic?.id, LOOKUP_TYPE] });
      toast.success('Tag added');
    },
    onError: (e: any) => toast.error(e.message || 'Failed to add tag'),
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('lookup_values' as any)
        .update({ is_active: false })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['lookup-values', clinic?.id, LOOKUP_TYPE] });
      toast.success('Tag removed');
    },
    onError: (e: any) => toast.error(e.message || 'Failed to remove tag'),
  });

  const handleAdd = () => {
    const trimmed = newTag.trim();
    if (!trimmed) return;
    addMutation.mutate(trimmed);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag className="w-4 h-4" />
            Manage Appointment Tags
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="New tag name…"
              value={newTag}
              onChange={(e) => setNewTag(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAdd();
              }}
            />
            <Button onClick={handleAdd} disabled={!newTag.trim() || addMutation.isPending}>
              <Plus className="w-4 h-4 mr-1" />
              Add
            </Button>
          </div>

          <div className="max-h-72 overflow-y-auto space-y-2">
            {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
            {!isLoading && tags.filter((t) => t.is_active).length === 0 && (
              <p className="text-sm text-muted-foreground">No tags yet. Add one above.</p>
            )}
            {tags
              .filter((t) => t.is_active)
              .map((tag) => (
                <div
                  key={tag.id}
                  className="flex items-center justify-between p-2 rounded-md bg-muted/40 hover:bg-muted transition-colors"
                >
                  <Badge variant="secondary" className="text-xs">
                    {tag.value_label}
                  </Badge>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive"
                    onClick={() => removeMutation.mutate(tag.id)}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ))}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
