import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { Plus, MessageSquare, Calendar, CheckCircle, AlertCircle } from 'lucide-react';
import { format } from 'date-fns';

interface ObservationsPanelProps {
  clinicId: string;
  selectedQuotation?: any;
}

export function ObservationsPanel({ clinicId, selectedQuotation }: ObservationsPanelProps) {
  const queryClient = useQueryClient();
  const [newContent, setNewContent] = useState('');
  const [newType, setNewType] = useState('note');
  const [followUpDate, setFollowUpDate] = useState('');
  const [adding, setAdding] = useState(false);

  const { data: observations = [], isLoading } = useQuery({
    queryKey: ['counsellor-observations', clinicId, selectedQuotation?.id],
    enabled: !!clinicId,
    queryFn: async () => {
      let query = (supabase as any)
        .from('counsellor_observations')
        .select('*, counsellor:profiles!counsellor_observations_counsellor_id_fkey(full_name)')
        .eq('clinic_id', clinicId)
        .order('created_at', { ascending: false });

      if (selectedQuotation?.id) {
        query = query.eq('quotation_id', selectedQuotation.id);
      }

      const { data, error } = await query.limit(50);
      if (error) throw error;
      return data || [];
    },
  });

  const addObservation = async () => {
    if (!newContent.trim()) return;
    setAdding(true);
    try {
      const user = (await supabase.auth.getUser()).data.user;
      const { error } = await (supabase as any).from('counsellor_observations').insert({
        clinic_id: clinicId,
        quotation_id: selectedQuotation?.id || null,
        patient_id: selectedQuotation?.patient_id || null,
        enquiry_id: selectedQuotation?.enquiry_id || null,
        counsellor_id: user!.id,
        observation_type: newType,
        content: newContent.trim(),
        follow_up_date: followUpDate || null,
      });
      if (error) throw error;
      toast.success('Observation added');
      setNewContent('');
      setFollowUpDate('');
      queryClient.invalidateQueries({ queryKey: ['counsellor-observations'] });
    } catch (err: any) {
      toast.error(err.message || 'Failed to add');
    } finally {
      setAdding(false);
    }
  };

  const toggleResolved = useMutation({
    mutationFn: async ({ id, resolved }: { id: string; resolved: boolean }) => {
      const { error } = await (supabase as any).from('counsellor_observations').update({ is_resolved: resolved }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['counsellor-observations'] }),
  });

  const typeBadge = (type: string) => {
    const map: Record<string, { color: string; icon: any }> = {
      note: { color: 'bg-blue-50 text-blue-700', icon: MessageSquare },
      follow_up: { color: 'bg-amber-50 text-amber-700', icon: Calendar },
      objection: { color: 'bg-red-50 text-red-700', icon: AlertCircle },
      feedback: { color: 'bg-green-50 text-green-700', icon: CheckCircle },
      recommendation: { color: 'bg-purple-50 text-purple-700', icon: MessageSquare },
    };
    const t = map[type] || map.note;
    return <Badge className={t.color}>{type.replace('_', ' ')}</Badge>;
  };

  return (
    <div className="space-y-4">
      {/* Add new observation */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Plus className="w-4 h-4" />
            Add Observation
            {selectedQuotation && <Badge variant="outline" className="text-xs">For {selectedQuotation.quotation_number}</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-3">
            <Select value={newType} onValueChange={setNewType}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="note">Note</SelectItem>
                <SelectItem value="follow_up">Follow-up</SelectItem>
                <SelectItem value="objection">Objection</SelectItem>
                <SelectItem value="feedback">Feedback</SelectItem>
                <SelectItem value="recommendation">Recommendation</SelectItem>
              </SelectContent>
            </Select>
            {newType === 'follow_up' && (
              <Input type="date" value={followUpDate} onChange={e => setFollowUpDate(e.target.value)} className="w-40" />
            )}
          </div>
          <Textarea value={newContent} onChange={e => setNewContent(e.target.value)} rows={2} placeholder="Write observation..." />
          <Button size="sm" onClick={addObservation} disabled={adding || !newContent.trim()}>
            {adding ? 'Adding...' : 'Add Observation'}
          </Button>
        </CardContent>
      </Card>

      {/* Observations list */}
      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Loading...</div>
      ) : observations.length === 0 ? (
        <Card><CardContent className="py-8 text-center text-muted-foreground text-sm">No observations yet</CardContent></Card>
      ) : (
        <div className="space-y-2">
          {observations.map((obs: any) => (
            <Card key={obs.id} className={obs.is_resolved ? 'opacity-60' : ''}>
              <CardContent className="p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      {typeBadge(obs.observation_type)}
                      <span>{obs.counsellor?.full_name}</span>
                      <span>·</span>
                      <span>{format(new Date(obs.created_at), 'dd MMM yyyy HH:mm')}</span>
                      {obs.follow_up_date && (
                        <Badge variant="outline" className="text-xs"><Calendar className="w-3 h-3 mr-1" />Follow-up: {format(new Date(obs.follow_up_date), 'dd MMM')}</Badge>
                      )}
                    </div>
                    <p className="text-sm">{obs.content}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0"
                    onClick={() => toggleResolved.mutate({ id: obs.id, resolved: !obs.is_resolved })}
                  >
                    {obs.is_resolved ? 'Reopen' : 'Resolve'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
