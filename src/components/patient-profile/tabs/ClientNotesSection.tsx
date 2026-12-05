import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from '@/components/ui/dropdown-menu';
import { MoreVertical, Plus, StickyNote } from 'lucide-react';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

interface Props {
  patientId: string;
  clinicId?: string | null;
  branchId?: string | null;
}

export const ClientNotesSection: React.FC<Props> = ({ patientId, clinicId, branchId }) => {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [composer, setComposer] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['patient-client-notes', patientId, clinicId],
    queryFn: async () => {
      if (!clinicId) return [];
      const { data, error } = await supabase
        .from('patient_notes')
        .select('id, body, created_at, updated_at, created_by')
        .eq('patient_id', patientId).eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  // Hide duplicate copies saved by double taps: same text + author within 2 minutes.
  const dedupedNotes = React.useMemo(() => {
    const out: any[] = [];
    for (const n of notes as any[]) {
      const dup = out.find((o) => o.body?.trim() === n.body?.trim() && o.created_by === n.created_by
        && Math.abs(new Date(o.created_at).getTime() - new Date(n.created_at).getTime()) < 120000);
      if (!dup) out.push(n);
    }
    return out;
  }, [notes]);
  const savingRef = React.useRef(false);

  const invalidate = () => qc.invalidateQueries({ queryKey: ['patient-client-notes', patientId, clinicId] });

  const addMut = useMutation({
    mutationFn: async (body: string) => {
      if (!clinicId) throw new Error('Clinic context missing');
      if (savingRef.current) return;
      savingRef.current = true;
      try {
      const { error } = await supabase.from('patient_notes').insert({
        patient_id: patientId,
        clinic_id: clinicId,
        branch_id: branchId || null,
        body: body.trim(),
        created_by: user?.id || null,
      });
      if (error) throw error;
      } finally { savingRef.current = false; }
    },
    onSuccess: () => { setComposer(''); invalidate(); toast.success('Note added'); },
    onError: (e: any) => toast.error(e.message),
  });

  const updateMut = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: string }) => {
      if (!clinicId) throw new Error("Clinic context missing");
      const { error } = await supabase.from('patient_notes').update({ body: body.trim() }).eq('id', id).eq('clinic_id', clinicId).eq('patient_id', patientId);
      if (error) throw error;
    },
    onSuccess: () => { setEditingId(null); invalidate(); toast.success('Note updated'); },
    onError: (e: any) => toast.error(e.message),
  });

  const delMut = useMutation({
    mutationFn: async (id: string) => {
      if (!clinicId) throw new Error("Clinic context missing");
      const { error } = await supabase.from('patient_notes').delete().eq('id', id).eq('clinic_id', clinicId).eq('patient_id', patientId);
      if (error) throw error;
    },
    onSuccess: () => { invalidate(); toast.success('Note deleted'); },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <StickyNote className="h-4 w-4 text-primary" />
        <h4 className="text-base font-semibold text-foreground">Client Notes</h4>
        <span className="text-xs text-muted-foreground">({dedupedNotes.length})</span>
      </div>

      <Card>
        <CardContent className="p-3 space-y-2">
          <Textarea
            placeholder="Write a note about this client (preferences, allergies, special requests…)"
            value={composer}
            onChange={(e) => setComposer(e.target.value)}
            rows={2}
            maxLength={2000}
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              disabled={!composer.trim() || addMut.isPending}
              onClick={() => addMut.mutate(composer)}
              className="gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" /> Add Note
            </Button>
          </div>
        </CardContent>
      </Card>

      {isLoading && <p className="text-xs text-muted-foreground">Loading notes…</p>}
      {!isLoading && dedupedNotes.length === 0 && (
        <p className="text-xs text-muted-foreground">No client notes yet.</p>
      )}

      {dedupedNotes.map((n: any) => (
        <Card key={n.id}>
          <CardContent className="p-3">
            {editingId === n.id ? (
              <div className="space-y-2">
                <Textarea value={editingBody} onChange={(e) => setEditingBody(e.target.value)} rows={2} />
                <div className="flex gap-2 justify-end">
                  <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Cancel</Button>
                  <Button
                    size="sm"
                    disabled={!editingBody.trim() || updateMut.isPending}
                    onClick={() => updateMut.mutate({ id: n.id, body: editingBody })}
                  >
                    Save
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-sm whitespace-pre-wrap break-words">{n.body}</p>
                  <p className="text-[11px] text-muted-foreground mt-1.5">
                    {format(new Date(n.created_at), 'dd MMM yyyy, h:mm a')}
                    {n.updated_at !== n.created_at && ' · edited'}
                  </p>
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button aria-label="More options" variant="ghost" size="icon" className="h-7 w-7">
                      <MoreVertical className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => { setEditingId(n.id); setEditingBody(n.body); }}>
                      Edit
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => { if (confirm('Delete this note?')) delMut.mutate(n.id); }}
                    >
                      Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};
